import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { BILLING_MONTHS, currentPlan, planById, priceOf, type Months, type PlanId, type Subscription } from "./plans";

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

/**
 * Yearly Razorpay plan at the founding price (fallback path when the Nimbus API isn't configured — the API counts
 * founding spots and switches to regular prices; this path can't). Same key format as the API, so plans are shared.
 */
export async function razorpayPlanId(plan: PlanId): Promise<string> {
  const p = priceOf(plan, true);
  const id = currentPlan(plan);
  const key = `nimbus-${id}-yearly-founding-${p.total}`;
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
      period: "yearly",
      interval: 1,
      item: { name: `Nimbus ${planById(plan).name} · yearly (founding)`, amount: p.total * 100, currency: "INR", description: `₹${p.base} + 18% GST (₹${p.gst})` },
      notes: { key, plan: id, founding: "1" },
    },
  });
  planCache.set(key, created.id);
  return created.id;
}

export const createSubscription = async (plan: PlanId, _months: Months, userId: string) =>
  rz<RzSubscription>("/subscriptions", {
    method: "POST",
    body: {
      plan_id: await razorpayPlanId(plan),
      total_count: 10, // years
      customer_notify: 1,
      notes: { userId, plan: currentPlan(plan), months: String(BILLING_MONTHS), founding: "1" },
    },
  });

export const fetchSubscription = (id: string) => rz<RzSubscription>(`/subscriptions/${id}`);

export const cancelSubscription = (id: string, atCycleEnd: boolean) =>
  rz<RzSubscription>(`/subscriptions/${id}/cancel`, { method: "POST", body: { cancel_at_cycle_end: atCycleEnd ? 1 : 0 } });

export const changeSubscriptionPlan = async (id: string, plan: PlanId) =>
  rz<RzSubscription>(`/subscriptions/${id}`, {
    method: "PATCH",
    body: { plan_id: await razorpayPlanId(plan), schedule_change_at: "cycle_end", customer_notify: 1 },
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
  if (stored.pendingPlan && remote.plan_id === (await razorpayPlanId(stored.pendingPlan))) {
    next.plan = stored.pendingPlan;
    delete next.pendingPlan;
  }
  if (JSON.stringify(next) !== JSON.stringify(stored)) await storeSubscription(userId, next);
  return next;
}
