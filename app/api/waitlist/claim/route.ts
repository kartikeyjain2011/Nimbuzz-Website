import { forwardWaitlist } from "@/lib/backendSubscription.server";

/** Already on a paid plan: reserve a spot without paying again. */
export async function POST(req: Request) {
  const { turnstileToken } = await req.json().catch(() => ({}));
  return forwardWaitlist("/claim", { method: "POST", body: typeof turnstileToken === "string" ? { turnstileToken } : {} });
}
