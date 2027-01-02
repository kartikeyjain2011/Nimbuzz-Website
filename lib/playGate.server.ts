import "server-only";
import { redirect } from "next/navigation";
import { getMember } from "./member.server";
import { playRedirect } from "./planGate";
import { getApiGame } from "./gameCatalog.server";
import { requiredPlan, tier } from "./plans";

/**
 * Server-side check for the queue/stream routes, so the plan (and pre-launch approval) can't be bypassed via URL.
 * `trial`: a ₹99 trial pass opens Standard-tier games for its one session, even before launch.
 */
export async function requirePlayAccess(slug: string, title: string, opts: { trial?: boolean } = {}) {
  const needs = (await getApiGame(slug))?.plan ?? requiredPlan(slug);
  // a trial pass changes with every use: never from memory
  const member = await getMember((m) => !opts.trial && !playRedirect(m.meta, needs, title, m.admin));

  if (opts.trial) {
    const status = member?.meta?.trial?.status;
    // "used" is allowed on the stream page so a player who was just timed out sees the "trial over" screen
    if (!status || status === "expired") redirect("/trial");
    if (tier(needs) > tier("trial")) redirect(`/trial?game=${encodeURIComponent(title)}&notIncluded=1`);
    return;
  }

  const to = playRedirect(member?.meta, needs, title, member?.admin);
  if (to) redirect(to);
}
