import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { cancelSubscription, getStoredSubscription, storeSubscription } from "@/lib/razorpay.server";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

/** Stops renewals. Access continues until the end of the paid cycle. */
export async function POST() {
  if (backendSubscriptions) return forward("/cancel", { method: "POST" });
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const stored = await getStoredSubscription(userId);
  if (!stored) return NextResponse.json({ error: "No subscription to cancel" }, { status: 400 });

  try {
    const remote = await cancelSubscription(stored.subscriptionId, true);
    const subscription = { ...stored, cancelAtEnd: true, pendingPlan: undefined, status: remote.status, currentEnd: remote.current_end ?? stored.currentEnd };
    await storeSubscription(userId, subscription);
    return NextResponse.json({ subscription });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
