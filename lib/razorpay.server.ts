import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { cyclePrice, planById, type Months, type PlanId, type Subscription } from "./plans";

const API = "https://api.razorpay.com/v1";

const credentials = () => {
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("Razorpay keys are not configured");
  return { id, secret };
};

export class RazorpayError extends Error {}

async function rz<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { id, secret } = credentials();
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new RazorpayError(json?.error?.description ?? `Razorpay request failed (${res.status})`);
  return json as T;
}

export type RzSubscription = { id: string; plan_id: string; status: string; current_end?: number | null; notes?: Record<string, string> };

const planCache = new Map<string, string>();

/** Razorpay plan for a Nimbus plan + billing cycle, created on first use. */
export async function razorpayPlanId(plan: PlanId, months: Months): Promise<string> {
  const key = `nimbus-${plan}-${months}m-${cyclePrice(plan, months)}`;
  const cached = planCache.get(key);
  if (cached) return cached;

  const existing = await rz<{ items: { id: string; notes?: Record<string, string> }[] }>("/plans?count=100");
  const found = existing.items.find((p) => p.notes?.key === key);
  if (found) {
    planCache.set(key, found.id);
    return found.id;
  }

  const created = await rz<{ id: string }>("/plans", {
    method: "POST",
    body: {
      period: "monthly",
      interval: months,
      item: { name: `Nimbus ${planById(plan).name} · ${months} month${months > 1 ? "s" : ""}`, amount: cyclePrice(plan, months) * 100, currency: "INR" },
      notes: { key, plan, months: String(months) },
    },
  });
  planCache.set(key, created.id);
  return created.id;
}

export const createSubscription = async (plan: PlanId, months: Months, userId: string) =>
  rz<RzSubscription>("/subscriptions", {
    method: "POST",
    body: {
      plan_id: await razorpayPlanId(plan, months),
      total_count: Math.ceil(120 / months),
      customer_notify: 1,
      notes: { userId, plan, months: String(months) },
    },
  });

export const fetchSubscription = (id: string) => rz<RzSubscription>(`/subscriptions/${id}`);

export const cancelSubscription = (id: string, atCycleEnd: boolean) =>
  rz<RzSubscription>(`/subscriptions/${id}/cancel`, { method: "POST", body: { cancel_at_cycle_end: atCycleEnd ? 1 : 0 } });

export const changeSubscriptionPlan = async (id: string, plan: PlanId, months: Months) =>
  rz<RzSubscription>(`/subscriptions/${id}`, {
    method: "PATCH",
    body: { plan_id: await razorpayPlanId(plan, months), schedule_change_at: "cycle_end", customer_notify: 1 },
  });

export function verifySubscriptionSignature(paymentId: string, subscriptionId: string, signature: string) {
  const expected = createHmac("sha256", credentials().secret).update(`${paymentId}|${subscriptionId}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- Clerk storage (publicMetadata is readable by the client, writable only here) ---------- */

export async function getStoredSubscription(userId: string): Promise<Subscription | null> {
  const user = await (await clerkClient()).users.getUser(userId);
  return (user.publicMetadata.subscription as Subscription | undefined) ?? null;
}

export async function storeSubscription(userId: string, subscription: Subscription | null) {
  await (await clerkClient()).users.updateUserMetadata(userId, { publicMetadata: { subscription } });
}

/** Pull the latest status from Razorpay into Clerk. */
export async function syncSubscription(userId: string): Promise<Subscription | null> {
  const stored = await getStoredSubscription(userId);
  if (!stored) return null;
  const remote = await fetchSubscription(stored.subscriptionId);
  const next: Subscription = { ...stored, status: remote.status, currentEnd: remote.current_end ?? stored.currentEnd };
  if (stored.pendingPlan && remote.plan_id === (await razorpayPlanId(stored.pendingPlan, stored.months))) {
    next.plan = stored.pendingPlan;
    delete next.pendingPlan;
  }
  if (JSON.stringify(next) !== JSON.stringify(stored)) await storeSubscription(userId, next);
  return next;
}
