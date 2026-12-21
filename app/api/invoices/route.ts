import { forwardApi } from "@/lib/backendSubscription.server";

/** The signed-in user's GST invoices. */
export const GET = () => forwardApi("/v1/subscription/invoices");
