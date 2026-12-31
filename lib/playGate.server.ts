import "server-only";
import { redirect } from "next/navigation";
import { getMember, type Member } from "./member.server";
import { waitingForApproval } from "./planGate";
import { getApiGame } from "./gameCatalog.server";
import { canPlay, requiredPlan, tier, type Subscription } from "./plans";

/**
 * Server-side check for the queue/stream routes, so the plan (and pre-launch approval) can't be bypassed via URL.
 * `trial`: a ₹99 trial pass opens Standard-tier games for its one session, even before launch.
 */
export async function requirePlayAccess(slug: string, title: string, opts: { trial?: boolean } = {}) {
  const needs = (await getApiGame(slug))?.plan ?? requiredPlan(slug);
  const plays = ({ admin, meta }: Member) => admin || (canPlay(meta?.subscription as Subscription | undefined, slug, needs) && !waitingForApproval(meta));
  // a trial pass changes with every use: never from memory
  const member = await getMember((m) => !opts.trial && plays(m));
  const meta = member?.meta;

  if (opts.trial) {
    const status = meta?.trial?.status;
    // "used" is allowed on the stream page so a player who was just timed out sees the "trial over" screen
    if (!status || status === "expired") redirect("/trial");
    if (tier(needs) > tier("trial")) redirect(`/trial?game=${encodeURIComponent(title)}&notIncluded=1`);
    return;
  }

  if (member?.admin) return;
  const sub = meta?.subscription as Subscription | undefined;
  if (!canPlay(sub, slug, needs)) redirect(`/dashboard/subscription?plan=${needs}&game=${encodeURIComponent(title)}`);
  if (waitingForApproval(meta)) redirect("/waitlist");
}
