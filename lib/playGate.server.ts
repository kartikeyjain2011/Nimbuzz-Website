import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { waitingForApproval, type GateMeta } from "./planGate";
import { canPlay, requiredPlan, tier, type Subscription } from "./plans";

type TrialMeta = { status?: "unused" | "active" | "used" | "expired" };

/**
 * Server-side check for the queue/stream routes, so the plan (and pre-launch approval) can't be bypassed via URL.
 * `trial`: a ₹99 trial pass opens Standard-tier games for its one session, even before launch.
 */
export async function requirePlayAccess(slug: string, title: string, opts: { trial?: boolean } = {}) {
  const user = await currentUser();
  const meta = user?.publicMetadata as (GateMeta & { trial?: TrialMeta }) | undefined;

  if (opts.trial) {
    const status = meta?.trial?.status;
    // "used" is allowed on the stream page so a player who was just timed out sees the "trial over" screen
    if (!status || status === "expired") redirect("/trial");
    if (tier(requiredPlan(slug)) > tier("trial")) redirect(`/trial?game=${encodeURIComponent(title)}&notIncluded=1`);
    return;
  }

  const sub = meta?.subscription as Subscription | undefined;
  if (!canPlay(sub, slug)) redirect(`/dashboard/subscription?plan=${requiredPlan(slug)}&game=${encodeURIComponent(title)}`);
  if (waitingForApproval(meta)) redirect("/waitlist");
}
