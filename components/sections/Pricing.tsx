"use client";

import { plans, type Plan } from "@/lib/plans";
import { dashIcon } from "@/lib/dashboard";
import { PlanGames } from "../plans/PlanGames";
import { PlanPrice, FoundingBanner, TrialTeaser } from "../plans/PlanPrice";
import { Reveal } from "../Reveal";
import { Highlight, Icon, SectionHeading } from "../ui";
import { PreLaunchNote } from "../waitlist/PreLaunchNote";

function PlanCard({ plan }: { plan: Plan }) {
  const recommended = "recommended" in plan && plan.recommended;
  return (
    <div className="group relative flex w-full flex-col gap-[30px] overflow-hidden rounded-t-[24px] rounded-b-[30px] bg-card p-6 shadow-card outline outline-1 -outline-offset-1 outline-card-line backdrop-blur-[6px] transition-transform duration-500 ease-snap hover:-translate-y-1.5">
      <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-40 h-64 w-[480px] rotate-[15deg] opacity-30 transition-opacity duration-700 group-hover:opacity-60">
        <div className="absolute inset-0 bg-brand blur-[125px]" />
        <div className={`absolute inset-10 blur-[80px] ${recommended ? "bg-mint" : "bg-cyan"}`} />
        <div className="absolute inset-20 bg-white blur-[45px]" />
      </div>

      <div className="relative flex flex-col gap-4">
        <div className="relative flex size-[60px] items-center justify-center overflow-hidden rounded-[8.57px] bg-black/5 outline outline-[1.43px] -outline-offset-[1.43px] outline-white/80">
          <span aria-hidden className="absolute -left-7 top-4 h-[260px] w-[674px] rounded-full bg-brand/20 blur-[148px]" />
          <Icon name={dashIcon(plan.icon)} className="relative size-9 text-white" />
        </div>
        <div className="flex flex-col gap-[30px]">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-[22px] leading-[25.3px] text-white">{plan.name}</h3>
            <p className="text-[17px] leading-[25.5px] text-dim">{plan.blurb}</p>
          </div>
          <PlanPrice id={plan.id} size="lg" />
          <PlanGames id={plan.id} />
        </div>
      </div>

      <hr className="relative border-card-line" />

      <ul className="relative flex flex-col gap-3">
        {plan.features.map((f) => (
          <li key={f} className="flex items-center gap-2">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand shadow-glow-sm">
              <Icon name="Icon" className="h-[7px] w-[10px] text-white" />
            </span>
            <span className="text-[17px] leading-[25.5px] text-soft">{f}</span>
          </li>
        ))}
      </ul>

      <a href={`/waitlist?plan=${plan.id}`} className="relative flex h-[46px] items-center justify-center rounded-md bg-brand text-base font-bold text-white shadow-glow transition-shadow duration-300 hover:shadow-[0_0_60px_6px_rgba(22,163,74,0.45)]">
        Select {plan.name}
      </a>
    </div>
  );
}

export function Pricing() {
  return (
    <section id="pricing" className="flex scroll-mt-32 flex-col gap-[47px]">
      <SectionHeading
        eyebrow="05 / FOUNDING MEMBERSHIP"
        title={<>Power that fits your <Highlight>play.</Highlight></>}
        aside={<span className="rounded-full bg-white/[0.04] px-4 py-2 text-sm text-[#d0d0d0] outline outline-1 -outline-offset-1 outline-white/20">One-time payment · 1 year · incl. 18% GST</span>}
      />
      <FoundingBanner />
      <PreLaunchNote className="mx-auto max-w-[680px]" />
      <TrialTeaser />

      <Reveal step="second" className="mx-auto grid w-full max-w-[860px] items-end gap-4 md:grid-cols-2 md:gap-[21px]">
        {plans.map((plan) =>
          "recommended" in plan && plan.recommended ? (
            <div key={plan.id} className="flex flex-col overflow-hidden rounded-t-[24px] rounded-b-[30px] outline-2 -outline-offset-2 outline-brand">
              <div className="relative -mb-[34px] flex items-center justify-center gap-1.5 overflow-hidden rounded-t-[24px] bg-brand pt-1.5 pb-10">
                <span aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(115deg,rgba(255,255,255,0.15)_0_14px,transparent_14px_28px)]" />
                <span className="relative font-inter-tight text-[15px] leading-[22.5px] font-medium text-white">Our Recommendation</span>
                <Icon name="star-four-fill" className="relative size-4 text-white" />
              </div>
              <PlanCard plan={plan} />
            </div>
          ) : (
            <PlanCard key={plan.id} plan={plan} />
          ),
        )}
      </Reveal>
    </section>
  );
}
