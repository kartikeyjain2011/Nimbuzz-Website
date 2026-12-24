import { forwardApi } from "@/lib/backendSubscription.server";

/** The signed-in user's ₹99 trial pass (if any) and whether it can start a session. */
export const GET = () => forwardApi("/v1/trial");
