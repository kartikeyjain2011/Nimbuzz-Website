import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { activePlan, isPlanId, tier } from "@/lib/plans";
import { changeSubscriptionPlan, getStoredSubscription, storeSubscription } from "@/lib/razorpay.server";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

/** Downgrade: switches the plan at the end of the current billing cycle. */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const { plan } = await req.json().catch(() => ({}));
  if (backendSubscriptions) return forward("/downgrade", { method: "POST", body: { plan } });
  const stored = await getStoredSubscription(userId);
  const current = activePlan(stored);
  if (!stored || !current) return NextResponse.json({ error: "No active subscription" }, { status: 400 });
  if (!isPlanId(plan) || tier(plan) >= tier(current)) return NextResponse.json({ error: "Pick a lower plan to downgrade" }, { status: 400 });

  try {
    const remote = await changeSubscriptionPlan(stored.subscriptionId, plan, stored.months);
    const subscription = { ...stored, pendingPlan: plan, cancelAtEnd: false, status: remote.status, currentEnd: remote.current_end ?? stored.currentEnd };
    await storeSubscription(userId, subscription);
    return NextResponse.json({ subscription });
  } catch (err) {
    return NextResponse.json(
      { error: `${(err as Error).message}. Plan changes need a card mandate — cancel and resubscribe to the lower plan instead.` },
      { status: 502 },
    );
  }
}
