"use client";

import { SignOutButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cyclePrice, durations, inr, planById, plans, type Months, type PlanId } from "@/lib/plans";
import { dashIcon } from "@/lib/dashboard";
import { useSubscription } from "../useSubscription";
import { Highlight, Icon, NimbusMark } from "../ui";

const cardBase = "relative flex flex-col overflow-hidden rounded-[24px] p-6 backdrop-blur-[6px] transition-all duration-300 ease-snap";
const cardIdle = "bg-card shadow-card outline outline-1 -outline-offset-1 outline-card-line hover:-translate-y-1 hover:outline-white/30";
const cardPicked = "-translate-y-1.5 bg-brand/[0.08] outline outline-2 -outline-offset-2 outline-brand shadow-[0_0_0_4px_rgba(22,163,74,0.18),0_0_50px_4px_rgba(22,163,74,0.35)]";

export function SelectedBadge() {
  return (
    <span className="absolute top-4 left-4 flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white shadow-glow-sm">
      <Icon name="Icon" className="h-[7px] w-[10px] text-white" />
      Selected
    </span>
  );
}

export const planCardClass = (picked: boolean) => `${cardBase} ${picked ? cardPicked : cardIdle}`;

/** Post-sign-in plan picker. The dashboard opens only once Razorpay has actually charged the plan. */
export function PlansView({ initialPlan, next = "/dashboard" }: { initialPlan?: PlanId; next?: string }) {
  const s = useSubscription();
  const router = useRouter();
  const [months, setMonths] = useState<Months>(1);
  const [selected, setSelected] = useState<PlanId>(initialPlan ?? "pro");
  const paid = s.plan !== null;

  useEffect(() => {
    if (paid) router.replace(next);
  }, [paid, next, router]);

  const busy = s.busy !== null;
  // checkout finished but the charge hasn't landed yet ("authenticated"): don't let them pay twice
  const settling = !paid && s.subscription?.status === "authenticated";
  const { refresh } = s;

  useEffect(() => {
    if (!settling) return;
    const t = setInterval(() => void refresh(), 4000);
    return () => clearInterval(t);
  }, [settling, refresh]);

  return (
    <div className="flex flex-col gap-10">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2.5">
          <NimbusMark className="h-8 w-12" />
          <span className="text-lg font-bold tracking-[0.35em] text-white">NIMBUS</span>
        </span>
        <SignOutButton redirectUrl="/">
          <button type="button" className="text-sm text-[#888] hover:text-white">
            Sign out
          </button>
        </SignOutButton>
      </header>

      <div className="mx-auto flex max-w-[680px] flex-col items-center gap-4 text-center">
        <p className="text-sm tracking-[0.3em] text-brand uppercase">Step 2 of 2</p>
        <h1 className="text-4xl leading-tight font-medium text-white md:text-6xl">
          Choose your <Highlight>plan.</Highlight>
        </h1>
        <p className="text-lg text-dim">Your dashboard unlocks as soon as the payment goes through. Cancel renewals anytime.</p>
      </div>

      {(s.error || settling) && (
        <p
          role="alert"
          className={`mx-auto max-w-[680px] rounded-md px-4 py-3 text-center text-sm outline outline-1 -outline-offset-1 ${settling && !s.error ? "bg-brand/10 text-[#9be3b4] outline-brand/40" : "bg-[#ED0C0C]/10 text-[#ff8a8a] outline-[#ED0C0C]/40"}`}
        >
          {s.error ?? "Your bank is still confirming the payment. This page will open your dashboard automatically once it's charged."}
        </p>
      )}

      <div role="tablist" aria-label="Billing cycle" className="mx-auto flex flex-wrap justify-center gap-2">
        {durations.map((d) => (
          <button
            key={d.months}
            type="button"
            role="tab"
            aria-selected={months === d.months}
            onClick={() => setMonths(d.months)}
            className={`h-10 rounded-full px-4 text-sm transition-colors outline outline-1 -outline-offset-1 ${months === d.months ? "bg-brand text-white outline-brand" : "text-[#d0d0d0] outline-white/20 hover:outline-white/50"}`}
          >
            {d.label}
            {d.discount ? <span className="ml-1.5 text-xs opacity-80">−{d.discount * 100}%</span> : null}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelected(p.id)}
            aria-pressed={selected === p.id}
            className={`${planCardClass(selected === p.id)} gap-5 pt-14 text-left`}
          >
            {selected === p.id && <SelectedBadge />}
            {"recommended" in p && p.recommended && <span className="absolute top-4 right-4 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white outline outline-1 -outline-offset-1 outline-white/20">Recommended</span>}
            <span className="flex size-12 items-center justify-center rounded-lg bg-black/5 outline outline-1 -outline-offset-1 outline-white/70">
              <Icon name={dashIcon(p.icon)} className="size-7 text-white" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[22px] text-white">{p.name}</span>
              <span className="text-sm text-dim">{p.blurb}</span>
            </span>
            <span className="text-white">
              <span className="text-4xl font-medium">{inr(cyclePrice(p.id, months))}</span>
              <span className="text-lg font-light"> / {months === 1 ? "mo" : `${months} mo`}</span>
            </span>
            <ul className="flex flex-col gap-2 text-sm text-soft">
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="size-1.5 shrink-0 rounded-full bg-brand" />
                  {f}
                </li>
              ))}
            </ul>
            <span className="text-xs text-[#888]">{p.gpu}</span>
          </button>
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-2">
        <button
          type="button"
          disabled={!s.isLoaded || busy || settling || paid}
          onClick={() => void s.subscribe(selected, months)}
          className="flex h-[50px] w-full items-center justify-center gap-2 rounded-md bg-brand text-base font-bold text-white shadow-glow transition-opacity disabled:opacity-60"
        >
          {(busy || paid) && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {paid ? "Opening your dashboard…" : busy ? "Waiting for payment…" : `Pay ${inr(cyclePrice(selected, months))} for ${planById(selected).name} & start streaming`}
        </button>
        <p className="text-center text-xs text-[#888]">Secure payment by Razorpay.</p>
      </div>
    </div>
  );
}
