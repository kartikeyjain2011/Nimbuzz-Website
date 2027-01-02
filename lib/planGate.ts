import { activePlan, planById, tier, type PlanId, type Subscription } from "./plans";

/**
 * Who sees what. The dashboard is for people with a running plan who have been let in, and for our own team; nobody else sees any
 * of it. Without a plan people choose one on /plans, after paying they wait on /waitlist. Every page asks here where someone
 * belongs, so no two pages can send a person back and forth.
 */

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

/** Where someone who is signed in belongs. */
export const homeFor = (meta: GateMeta, admin = false) => (mayEnter(meta, admin) ? "/dashboard" : activePlan(meta?.subscription) ? "/waitlist" : "/plans");

const withPlan = (page: string, plan?: string | null, game?: string | null) => {
  const q = new URLSearchParams({ ...(plan && { plan }), ...(game && { game }) }).toString();
  return q ? `${page}?${q}` : page;
};
/** The page that sells the plans, with the one to choose there and the game they want it for. */
export const plansHref = (plan?: string | null, game?: string | null) => withPlan("/plans", plan, game);
/** The same for a visitor of the public website. Before the opening that is the waitlist. */
export const joinHref = (plan?: string | null, game?: string | null) => withPlan(waitlistGate ? "/waitlist" : "/plans", plan, game);
/** For members whose plan is too small for a game. */
export const upgradeHref = (plan?: string | null, game?: string | null) => withPlan("/dashboard/subscription", plan, game);
/** "See plans" after the API has refused a game: with a plan they take the bigger one, without one they buy one. */
export const seePlansHref = (no: { code?: string; requiredPlan?: string }, game: string) => (no.code === "UPGRADE_REQUIRED" ? upgradeHref : plansHref)(no.requiredPlan ?? "standard", game);

/** Why they are looking at the plans: the game they wanted needs one. */
export const planReason = (plan?: PlanId, game?: string) => (plan && game ? `${game.slice(0, 80)} streams on the ${planById(plan).name} plan or higher.` : undefined);

/**
 * Where someone goes instead of the page of the dashboard they asked for (its path, and what stands behind the "?"), or null if
 * they may see it. Admins may see everything.
 */
export function gateRedirect(asked: string, meta: GateMeta, admin = false): string | null {
  if (!asked.startsWith("/dashboard") || mayEnter(meta, admin)) return null;
  const { pathname, search, searchParams } = new URL(asked, "http://localhost");
  // Steam's answer comes back to this page only. It is taken outside the dashboard: a trial is played without a plan
  if (pathname === "/dashboard/settings/steam" && searchParams.has("openid.mode")) return `/account/steam${search}`;
  return activePlan(meta?.subscription) ? "/waitlist" : plansHref(searchParams.get("plan"), searchParams.get("game"));
}

/** Where someone goes instead of /waitlist: members to the dashboard, and whoever was on the list with a plan that has run out buys a new one. */
export function waitlistRedirect(meta: GateMeta, admin = false, plan?: string | null): string | null {
  if (mayEnter(meta, admin)) return "/dashboard";
  const listed = ["reserved", "approved"].includes(meta?.waitlist?.status ?? "");
  return listed && meta?.subscription && !activePlan(meta.subscription) ? plansHref(plan) : null;
}

/** Where someone goes instead of playing this game, or null if they may play it. */
export function playRedirect(meta: GateMeta, needs: PlanId, game: string, admin = false): string | null {
  if (admin) return null;
  const plan = activePlan(meta?.subscription);
  if (!plan) return plansHref(needs, game);
  if (waitingForApproval(meta)) return "/waitlist";
  return tier(plan) >= tier(needs) ? null : upgradeHref(needs, game);
}
