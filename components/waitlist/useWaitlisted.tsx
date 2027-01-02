"use client";

import { useUser } from "@clerk/nextjs";
import { homeFor, type GateMeta } from "@/lib/planGate";

/** True once the signed-in user holds a waitlist spot (reserved or approved) — mirrored onto Clerk by the API. */
export function useWaitlisted() {
  const { user } = useUser();
  const status = (user?.publicMetadata.waitlist as { status?: string } | undefined)?.status;
  return status === "reserved" || status === "approved";
}

/**
 * The one button of the public website for this visitor: the way to their dashboard, the plans again when theirs has run out, or
 * the offer to join. Null while they wait to be let in: there is nothing for them to do.
 */
export function useNextStep(): { href: string; label: string } | null {
  const { user } = useUser();
  const waitlisted = useWaitlisted();
  const home = user ? homeFor(user.publicMetadata as GateMeta) : null;
  if (home === "/dashboard") return { href: home, label: "Open dashboard" };
  if (!waitlisted) return { href: "/waitlist", label: "Join the Waitlist" };
  return home === "/plans" ? { href: home, label: "Choose a plan" } : null;
}

/** Renders its children only for people who haven't joined the waitlist yet. */
export function HideIfWaitlisted({ children }: { children: React.ReactNode }) {
  return useWaitlisted() ? null : <>{children}</>;
}
