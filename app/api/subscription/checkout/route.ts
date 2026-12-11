import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isPlanId } from "@/lib/plans";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

/**
 * Starts a one-time plan purchase (or an upgrade, charged as the price difference).
 * Returns the Razorpay Order that Checkout opens — no mandate, nothing renews.
 */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const { plan, waitlist, turnstileToken } = await req.json().catch(() => ({}));
  if (!isPlanId(plan)) return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  // one-time orders, founding-spot counting and receipts all live in the Nimbus API
  if (!backendSubscriptions) return NextResponse.json({ error: "Checkout needs the Nimbus API (NEXT_PUBLIC_API_URL)" }, { status: 503 });
  return forward("/checkout", { method: "POST", body: { plan, waitlist: waitlist === true, ...(typeof turnstileToken === "string" && { turnstileToken }) } }, false);
}
