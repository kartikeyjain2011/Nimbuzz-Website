export type PlanId = "basic" | "pro" | "premium" | "ultimate";

export const durations = [
  { months: 1, label: "1 Month", discount: 0 },
  { months: 3, label: "3 Months", discount: 0.05 },
  { months: 6, label: "6 Months", discount: 0.1 },
  { months: 12, label: "12 Months", discount: 0.2 },
] as const;

export type Months = (typeof durations)[number]["months"];

export const plans = [
  {
    id: "basic",
    name: "Basic",
    icon: "famicons_game-controller-outline",
    blurb: "Jump into cloud gaming with no hardware.",
    price: 799,
    features: ["1080p at 60 FPS", "3-hour session length", "Standard queue priority", "10 GB cloud saves"],
    gpu: "RTX 3060 / 8 GB VRAM",
  },
  {
    id: "pro",
    name: "Pro",
    icon: "ep_monitor",
    blurb: "High frame rates and no queue wait.",
    price: 1499,
    features: ["1440p at 120 FPS", "Ray tracing enabled", "No queue priority", "50 GB cloud saves", "5.1 surround sound"],
    gpu: "RTX 4070 Ti / 16 GB VRAM",
    recommended: true,
  },
  {
    id: "premium",
    name: "Premium",
    icon: "famicons_hardware-chip-outline",
    blurb: "4K at 120 FPS with full path tracing.",
    price: 2499,
    features: ["4K at 120 FPS", "Full path tracing and DLSS 3.5", "VIP fast-track access", "250 GB personal NVMe", "Priority support"],
    gpu: "RTX 4090 / 24 GB VRAM",
  },
  {
    id: "ultimate",
    name: "Ultimate",
    icon: "ion_trophy",
    blurb: "4K at 240 FPS on a dedicated node.",
    price: 2999,
    features: ["4K at 240 FPS, 8K preview", "Dedicated bare-metal node", "500 GB personal NVMe", "Dolby Atmos spatial audio", "24/7 dedicated support"],
    gpu: "RTX 4090 / 24 GB VRAM",
  },
] as const satisfies readonly { id: PlanId; name: string; price: number; [k: string]: unknown }[];

export const tier = (id: PlanId) => plans.findIndex((p) => p.id === id);
export const planById = (id: PlanId) => plans.find((p) => p.id === id)!;
export const isPlanId = (v: unknown): v is PlanId => plans.some((p) => p.id === v);
export const isMonths = (v: unknown): v is Months => durations.some((d) => d.months === v);

/** Price charged per billing cycle, in rupees. */
export const cyclePrice = (id: PlanId, months: Months) => {
  const d = durations.find((x) => x.months === months)!;
  return Math.round(planById(id).price * (1 - d.discount) * months);
};

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Minimum plan a game needs. Everything else streams on Basic. */
const gameTiers: Record<string, PlanId> = {
  "the-last-of-us-part-i": "pro",
  "god-of-war-ragnarok": "pro",
  "cyberpunk-2077": "pro",
  "black-myth-wukong": "premium",
  "007-first-light": "premium",
};

export const requiredPlan = (slug: string): PlanId => gameTiers[slug] ?? "basic";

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

/** The plan a user can play with right now — only while a paid cycle is running. Mirrors the backend's activePlan. */
export const activePlan = (sub?: Subscription | null): PlanId | null => {
  if (!sub || unpaid.has(sub.status)) return null;
  if (sub.status === "active") return sub.plan;
  if (sub.currentEnd && sub.currentEnd * 1000 > Date.now()) return sub.plan;
  return null;
};

export const canPlay = (sub: Subscription | null | undefined, slug: string) => {
  const plan = activePlan(sub);
  return plan !== null && tier(plan) >= tier(requiredPlan(slug));
};
