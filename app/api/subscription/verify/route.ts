import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isMonths, isPlanId, type Subscription } from "@/lib/plans";
import { cancelSubscription, fetchSubscription, getStoredSubscription, storeSubscription, verifySubscriptionSignature } from "@/lib/razorpay.server";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

/** Called by Checkout's success handler. Verifies the signature, then saves the plan on the Clerk user. */
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_subscription_id: subscriptionId, razorpay_signature: signature } = body ?? {};
  if (backendSubscriptions) {
    return forward("/verify", {
      method: "POST",
      body: { razorpay_payment_id: paymentId, razorpay_signature: signature, ...(orderId ? { razorpay_order_id: orderId } : { razorpay_subscription_id: subscriptionId }) },
    });
  }
  if (!paymentId || !subscriptionId || !signature || !verifySubscriptionSignature(paymentId, subscriptionId, signature)) {
    return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
  }

  try {
    const remote = await fetchSubscription(subscriptionId);
    const plan = remote.notes?.plan;
    const months = Number(remote.notes?.months);
    if (remote.notes?.userId !== userId || !isPlanId(plan) || !isMonths(months)) {
      return NextResponse.json({ error: "Subscription does not belong to this account" }, { status: 403 });
    }

    const previous = await getStoredSubscription(userId);
    if (previous && previous.subscriptionId !== subscriptionId) {
      await cancelSubscription(previous.subscriptionId, false).catch(() => {});
    }

    const subscription: Subscription = { subscriptionId, plan, months, status: remote.status, currentEnd: remote.current_end ?? undefined };
    await storeSubscription(userId, subscription);
    return NextResponse.json({ subscription });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
