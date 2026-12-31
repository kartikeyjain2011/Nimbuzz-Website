import { activePlan, type Subscription } from "./plans";

/** Dashboard pages an unpaid user can still open (to buy a plan or manage their account). */
const openWithoutPlan = ["/dashboard/subscription", "/dashboard/settings"];

export const needsPlan = (pathname: string) => pathname.startsWith("/dashboard") && !openWithoutPlan.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const choosePlanHref = "/plans";

/**
 * Pre-launch: with NEXT_PUBLIC_WAITLIST_GATE=true, paying reserves a waitlist spot instead of opening the dashboard.
 * Nobody gets the dashboard (or play) until an admin approves their spot.
 */
export const waitlistGate = process.env.NEXT_PUBLIC_WAITLIST_GATE === "true";

export type GateMeta = { subscription?: Subscription; waitlist?: { status?: string } } | undefined;

/** Paid but still waiting for approval → their place is the waitlist page. */
export const waitingForApproval = (meta: GateMeta) => waitlistGate && meta?.waitlist?.status !== "approved";

/** They have paid and are let in (or belong to us): their place is the dashboard, not the pages that sell it. */
export const mayEnter = (meta: GateMeta, admin = false) => admin || (!!activePlan(meta?.subscription) && !waitingForApproval(meta));

/** Where a signed-in user lands after paying (or when they already have a plan). */
export const homeFor = (meta: GateMeta) => (waitingForApproval(meta) ? "/waitlist" : "/dashboard");

/** Where a user should go instead of `pathname`, or null if they may stay. Admins may see everything. */
export function gateRedirect(pathname: string, meta: GateMeta, admin = false): string | null {
  if (admin || !pathname.startsWith("/dashboard")) return null;
  const paid = !!activePlan(meta?.subscription);
  if (paid && waitingForApproval(meta)) return "/waitlist"; // the whole dashboard is closed until approval
  if (!needsPlan(pathname)) return null;
  return paid ? null : choosePlanHref;
}
