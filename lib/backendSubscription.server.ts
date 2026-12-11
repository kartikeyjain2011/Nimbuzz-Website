import "server-only";
import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { Months, PlanId, Subscription } from "./plans";

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

/** When the Nimbus API is configured it owns subscriptions; these routes just forward with the user's Clerk token. */
export const backendSubscriptions = Boolean(API);

type Row = {
  razorpaySubscriptionId: string;
  plan: PlanId;
  months: number;
  status: string;
  currentEnd: string | null;
  pendingPlan: PlanId | null;
  cancelAtEnd: boolean;
};

const toSubscription = (r: Row | null): Subscription | null =>
  r && {
    subscriptionId: r.razorpaySubscriptionId,
    plan: r.plan,
    months: r.months as Months,
    status: r.status,
    currentEnd: r.currentEnd ? Math.floor(new Date(r.currentEnd).getTime() / 1000) : undefined,
    pendingPlan: r.pendingPlan ?? undefined,
    cancelAtEnd: r.cancelAtEnd,
  };

/**
 * Forward to /v1/subscription{path}. `wrap` = respond `{ subscription }` (status / verify / change / cancel);
 * otherwise pass the body through (checkout).
 */
export const forward = (path: string, init: { method?: string; body?: unknown } = {}, wrap = true) => call(`/v1/subscription${path}`, init, wrap);

/** Any authenticated API path (e.g. /v1/usage), passed through as-is. */
export const forwardApi = (path: string, init: { method?: string; body?: unknown } = {}) => call(path, init, false);

/** Waitlist endpoints (/v1/waitlist/*), passed through as-is. */
export const forwardWaitlist = (path: string, init: { method?: string; body?: unknown } = {}) => call(`/v1/waitlist${path}`, init, false);

async function call(path: string, init: { method?: string; body?: unknown }, wrap: boolean) {
  const { userId, getToken } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!API) return NextResponse.json({ error: "The Nimbus API isn't configured (NEXT_PUBLIC_API_URL)" }, { status: 503 });
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || h.get("cf-connecting-ip");
    const res = await fetch(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json", ...(ip && { "x-nimbus-client-ip": ip }) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const msg = json?.message;
      return NextResponse.json({ error: Array.isArray(msg) ? msg.join(", ") : (msg ?? `Nimbus API error (${res.status})`), code: json?.code }, { status: res.status });
    }
    return NextResponse.json(wrap ? { subscription: toSubscription(json), waitlist: json?.waitlist ?? null } : json);
  } catch (err) {
    return NextResponse.json({ error: `Couldn't reach the Nimbus API: ${(err as Error).message}` }, { status: 502 });
  }
}
