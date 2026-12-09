import { forwardWaitlist } from "@/lib/backendSubscription.server";

/** The signed-in user's waitlist reservation + total reserved. */
export const GET = () => forwardWaitlist("/me");
