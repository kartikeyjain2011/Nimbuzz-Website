import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { activePlan, isMonths, isPlanId, tier } from "@/lib/plans";
import { createSubscription, getStoredSubscription } from "@/lib/razorpay.server";

/** Starts a new subscription (first purchase or upgrade). Returns the id Razorpay Checkout needs. */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const { plan, months } = await req.json().catch(() => ({}));
  if (!isPlanId(plan) || !isMonths(months)) return NextResponse.json({ error: "Invalid plan" }, { status: 400 });

  const current = activePlan(await getStoredSubscription(userId));
  if (current && tier(plan) <= tier(current)) return NextResponse.json({ error: "Use downgrade for a lower or equal plan" }, { status: 400 });

  try {
    const sub = await createSubscription(plan, months, userId);
    const user = await currentUser();
    return NextResponse.json({
      subscriptionId: sub.id,
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      prefill: { name: user?.fullName ?? undefined, email: user?.primaryEmailAddress?.emailAddress },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
