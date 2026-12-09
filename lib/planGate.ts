import { activePlan, type Subscription } from "./plans";

/** Dashboard pages an unpaid user can still open (to buy a plan or manage their account). */
const openWithoutPlan = ["/dashboard/subscription", "/dashboard/settings"];

export const needsPlan = (pathname: string) => pathname.startsWith("/dashboard") && !openWithoutPlan.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const choosePlanHref = "/plans";

/** Pre-launch: with NEXT_PUBLIC_WAITLIST_GATE=true, a paid plan isn't enough — an admin must approve the waitlist spot. */
export const waitlistGate = process.env.NEXT_PUBLIC_WAITLIST_GATE === "true";

type Meta = { subscription?: Subscription; waitlist?: { status?: string } } | undefined;

/** Where an unpaid / unapproved user should go instead of `pathname`, or null if they may stay. */
export function gateRedirect(pathname: string, meta: Meta): string | null {
  if (!needsPlan(pathname)) return null;
  if (!activePlan(meta?.subscription)) return choosePlanHref;
  if (waitlistGate && meta?.waitlist?.status !== "approved") return "/waitlist";
  return null;
}
