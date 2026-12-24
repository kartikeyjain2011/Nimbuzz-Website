import { forwardApi } from "@/lib/backendSubscription.server";

/** Start a ₹99 trial purchase: returns the one-time Razorpay order for Checkout. */
export const POST = () => forwardApi("/v1/trial/checkout", { method: "POST" });
