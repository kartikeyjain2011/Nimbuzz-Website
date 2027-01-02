/** Current plans + retired ids that existing subscriptions may still carry. Keep in sync with the API's common/plans.ts. */
export type PlanId = "standard" | "performance" | "trial" | "basic" | "pro" | "premium" | "ultimate";

/** ₹99 trial pack (GST included): one session of TRIAL.minutes on Standard-tier games. Mirrors the API's TRIAL. */
export const TRIAL = { price: 99, minutes: 10, validDays: 30 } as const;
export type ActivePlanId = "standard" | "performance";

/** Billing is yearly only (older subscriptions may still be 1/3/6 months). */
export type Months = 1 | 3 | 6 | 12;
export const BILLING_MONTHS = 12 as const;
export const isMonths = (v: unknown): v is Months => v === 1 || v === 3 || v === 6 || v === 12;

export const GST_RATE = 0.18;
export const FOUNDING_LIMIT = 2000;

export const plans = [
  {
    id: "standard",
    name: "Standard",
    icon: "famicons_game-controller-outline",
    blurb: "Everything you need to stream your library in the cloud.",
    /** yearly, before GST */
    price: 3999,
    regularPrice: 4999,
    features: ["8GB GPU", "8 vCPU / 32GB RAM", "Standard queue", "100 gaming hours/month"],
    gpu: "8GB GPU · 8 vCPU · 32GB RAM",
  },
  {
    id: "performance",
    name: "Performance",
    icon: "famicons_hardware-chip-outline",
    blurb: "Max frame rates, ray tracing and priority access.",
    price: 7499,
    regularPrice: 9499,
    features: ["16GB GPU", "16 vCPU / 64GB RAM", "Priority queue", "100 gaming hours/month", "Up to 240 FPS", "DLSS and Ray Tracing"],
    gpu: "16GB GPU · 16 vCPU · 64GB RAM",
    recommended: true,
  },
] as const satisfies readonly { id: ActivePlanId; name: string; price: number; regularPrice: number; [k: string]: unknown }[];

export type Plan = (typeof plans)[number];

/** What a plan unlocks; retired plans map onto the current two (old Pro/Premium/Ultimate ≈ Performance). */
const RANK: Record<PlanId, number> = { basic: 0, standard: 0, trial: 0, pro: 1, premium: 1, ultimate: 1, performance: 1 };
export const tier = (id: PlanId) => RANK[id];
export const currentPlan = (id: PlanId): ActivePlanId => (RANK[id] >= 1 ? "performance" : "standard");
/** May this plan choose its own resolution, frame rate and bitrate? The API and the rig hold to the same rule. */
export const choosesPicture = (id: PlanId | null | undefined) => !!id && RANK[id] >= 1;
export const planById = (id: PlanId): Plan => plans.find((p) => p.id === currentPlan(id))!;
export const isPlanId = (v: unknown): v is ActivePlanId => v === "standard" || v === "performance";

/** Yearly price breakdown in rupees; `total` (with 18% GST) is what Razorpay charges. */
export function priceOf(id: PlanId, founding = true) {
  const p = planById(id);
  const base = founding ? p.price : p.regularPrice;
  const gst = Math.round(base * GST_RATE * 100) / 100;
  return { base, gst, total: Math.round(base + gst) };
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;

/** Minimum plan a game needs. Everything else streams on Standard. */
const gameTiers: Record<string, ActivePlanId> = {
  "the-last-of-us-part-i": "performance",
  "god-of-war-ragnarok": "performance",
  "cyberpunk-2077": "performance",
  "black-myth-wukong": "performance",
  "007-first-light": "performance",
};

export const requiredPlan = (slug: string): ActivePlanId => gameTiers[slug] ?? "standard";

export type Subscription = {
  subscriptionId: string;
  plan: PlanId;
  months: Months;
  status: string;
  currentEnd?: number;
  pendingPlan?: PlanId;
  cancelAtEnd?: boolean;
};

/** Never playable: not yet charged (created/authenticated) or renewal failed (halted). */
const unpaid = new Set(["created", "authenticated", "halted", "expired"]);

/** How far a visitor's clock is off. A plan ends by our time, and theirs can be hours wrong (components/ServerTime.tsx). */
let ahead = 0;
export const setServerTime = (now: number) => void (ahead = now - Date.now());
export const serverTime = () => Date.now() + ahead;

/**
 * The plan a user can play with right now — only while a paid cycle is running. Mirrors the backend's activePlan: a one-time plan
 * stays "active" for ever and simply ends on currentEnd.
 */
export const activePlan = (sub?: Subscription | null): PlanId | null => {
  if (!sub || unpaid.has(sub.status)) return null;
  if (sub.currentEnd) return sub.currentEnd * 1000 > serverTime() ? sub.plan : null;
  return sub.status === "active" ? sub.plan : null;
};

/** They had a plan, and it has run out. */
export const planEnded = (sub?: Subscription | null) => !!sub?.currentEnd && sub.currentEnd * 1000 <= serverTime();

/** What an admin account without a plan of its own plays with. Never stored or charged. */
export const ADMIN_SUBSCRIPTION: Subscription = { subscriptionId: "order_admin", plan: "performance", months: 12, status: "active", cancelAtEnd: true };

export const canPlay = (sub: Subscription | null | undefined, slug: string, needs: PlanId = requiredPlan(slug)) => {
  const plan = activePlan(sub);
  return plan !== null && tier(plan) >= tier(needs);
};
