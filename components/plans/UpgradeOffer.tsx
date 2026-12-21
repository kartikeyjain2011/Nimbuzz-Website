"use client";

import { currentPlan, inr, planById } from "@/lib/plans";
import { usePricing } from "../usePricing";
import { useSubscription } from "../useSubscription";

/**
 * "Upgrade to Performance" for people who already hold Standard. Charged as the price difference only;
 * the end date of their year stays the same (handled by the API's checkout).
 */
export function UpgradeOffer({ onUpgraded }: { onUpgraded?: () => void }) {
  const s = useSubscription();
  const pricing = usePricing();
  if (!s.plan || currentPlan(s.plan) !== "standard") return null;

  const target = planById("performance");
  const diff = pricing.price("performance").total - pricing.price("standard").total;
  const busy = s.busy === "performance";

  return (
    <div className="relative flex w-full flex-col gap-3 rounded-xl bg-brand/[0.07] p-4 text-left outline outline-1 -outline-offset-1 outline-brand/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-white">Upgrade to {target.name}</p>
          <p className="mt-0.5 text-xs text-[#bdbdbd]">{target.features.slice(0, 3).join(" · ")} + exclusive games</p>
        </div>
        <span className="shrink-0 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white">Pay only the difference</span>
      </div>
      {s.error && s.error !== "Payment cancelled" && <p className="text-xs text-[#ff8a8a]">{s.error}</p>}
      <button
        type="button"
        disabled={busy || !s.isLoaded}
        onClick={async () => {
          await s.subscribe("performance");
          onUpgraded?.();
        }}
        className="flex h-11 items-center justify-center gap-2 rounded-md bg-brand text-sm font-bold text-white shadow-glow transition-opacity disabled:opacity-60"
      >
        {busy && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
        {busy ? "Opening checkout…" : `Upgrade for ~${inr(Math.max(1, diff))} (incl. GST)`}
      </button>
      <p className="text-[11px] text-[#888]">Same end date as your current plan · one-time payment · GST invoice emailed to you.</p>
    </div>
  );
}
