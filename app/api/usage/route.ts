import { forwardApi } from "@/lib/backendSubscription.server";

/** This month's gaming hours (limit / used / remaining) and the live session. */
export const GET = () => forwardApi("/v1/usage");
