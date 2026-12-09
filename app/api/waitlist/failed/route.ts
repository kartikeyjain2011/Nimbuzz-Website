import { forwardWaitlist } from "@/lib/backendSubscription.server";

/** Checkout failed or was abandoned: the API records it and emails the user. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return forwardWaitlist("/failed", { method: "POST", body });
}
