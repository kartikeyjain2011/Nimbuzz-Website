"use client";

import { FOUNDING_LIMIT, inr, TRIAL, type PlanId } from "@/lib/plans";
import { usePricing } from "../usePricing";

/** Yearly price block: total with GST, the base + GST breakdown, and the post-founding price. */
export function PlanPrice({ id, size = "md" }: { id: PlanId; size?: "md" | "lg" }) {
  const { founding, price, regular } = usePricing();
  const p = price(id);
  const r = regular(id);
  return (
    <span className="flex flex-col gap-1 text-white">
      <span>
        <span className={`${size === "lg" ? "text-[44px] leading-none" : "text-4xl"} font-medium`}>{inr(p.base)}</span>
        <span className="text-lg font-light"> for 1 year</span>
      </span>
      <span className="text-xs text-[#9a9a9a]">+ 18% GST ({inr(p.gst)})</span>
      <span className="text-lg font-semibold text-brand">{inr(p.total)} one-time</span>
      <span className="text-xs text-[#888]">
        One-time payment · 1 year of access · no auto-renewal
        {founding.active && <> · regular price {inr(r.total)}</>}
      </span>
    </span>
  );
}

/** Link to the ₹99 trial pack, under the plan cards' banner. */
export function TrialTeaser() {
  return (
    <p className="-mt-6 text-center text-sm text-[#9a9a9a]">
      Not sure yet?{" "}
      <a href="/trial" className="font-semibold text-brand hover:underline">
        Try {TRIAL.minutes} minutes for ₹{TRIAL.price} →
      </a>
    </p>
  );
}

/** "Founding price for the first 2,000 customers — 1,423 spots left" */
export function FoundingBanner() {
  const { founding } = usePricing();
  if (!founding.active) return null;
  return (
    <p className="mx-auto flex w-fit items-center gap-2 rounded-full bg-brand/10 px-4 py-1.5 text-sm text-[#9be3b4] outline outline-1 -outline-offset-1 outline-brand/40">
      <span className="size-1.5 animate-pulse rounded-full bg-brand" />
      Founding membership: first {FOUNDING_LIMIT.toLocaleString("en-IN")} customers
      {founding.remaining != null && <span className="font-semibold text-white">· {founding.remaining.toLocaleString("en-IN")} spots left</span>}
    </p>
  );
}
