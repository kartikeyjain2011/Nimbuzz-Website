"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { planListParams, planParams, trackConversion } from "@/lib/conversions";
import { currentPlan, inr, planById, plans, type PlanId } from "@/lib/plans";
import { usePricing } from "../usePricing";
import { PlanGames } from "../plans/PlanGames";
import { UpgradeOffer } from "../plans/UpgradeOffer";
import { FoundingBanner, PlanPrice, TrialTeaser } from "../plans/PlanPrice";
import { dashIcon } from "@/lib/dashboard";
import { Highlight, Icon } from "../ui";
import { waitlistGate } from "@/lib/planGate";
import { planCardClass, SelectedBadge } from "../plans/PlansView";
import { PreLaunchNote } from "./PreLaunchNote";
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from "./Turnstile";
import { useWaitlist, type WaitlistEntry } from "./useWaitlist";

const card = "relative flex flex-col overflow-hidden rounded-[24px] bg-card p-6 shadow-card outline outline-1 -outline-offset-1 outline-card-line backdrop-blur-[6px]";

function Reserved({ entry, reserved, onUpgraded }: { entry: WaitlistEntry; reserved: number | null; onUpgraded: () => void }) {
  const plan = planById(entry.plan);
  return (
    <div className={`${card} mx-auto w-full max-w-[560px] items-center gap-5 text-center animate-[preview-in_500ms_cubic-bezier(0.16,1,0.3,1)_both]`}>
      <span aria-hidden className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[480px] -translate-x-1/2 rounded-full bg-brand/40 blur-[90px]" />
      <span className="relative flex size-14 items-center justify-center rounded-full bg-brand shadow-glow">
        <Icon name="Icon" className="h-3 w-4 text-white" />
      </span>
      <div className="relative flex flex-col gap-1.5">
        <p className="text-sm tracking-[0.3em] text-brand uppercase">You&apos;re in</p>
        <h2 className="text-5xl font-medium text-white tabular-nums">#{entry.position}</h2>
        <p className="text-dim">
          {entry.status === "approved"
            ? "Your access is live — start streaming whenever you're ready."
            : `Your spot on the Nimbus waitlist is reserved${reserved ? ` — ${reserved.toLocaleString("en-IN")} gamers so far` : ""}.${waitlistGate ? " We'll email you the moment your access opens." : ""}`}
        </p>
      </div>
      <dl className="relative grid w-full grid-cols-2 gap-3 text-left text-sm">
        {[
          ["Plan", `${plan.name} · ${entry.months} mo`],
          ["Paid", entry.amount != null ? inr(entry.amount / 100) : "—"],
          ["Payment ID", entry.paymentId ?? "—"],
          ["Confirmation sent to", entry.email ?? "your email"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-md bg-white/[0.03] p-3 outline outline-1 -outline-offset-1 outline-white/10">
            <dt className="text-[11px] text-[#888]">{k}</dt>
            <dd className="mt-0.5 truncate text-white" title={v}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <UpgradeOffer onUpgraded={onUpgraded} />
      {waitlistGate && entry.status !== "approved" ? (
        <Link href="/" className="relative flex h-[46px] w-full items-center justify-center rounded-md bg-white/10 font-bold text-white outline outline-1 -outline-offset-1 outline-white/20">
          Back to home
        </Link>
      ) : (
        <Link href="/dashboard" className="relative flex h-[46px] w-full items-center justify-center rounded-md bg-brand font-bold text-white shadow-glow">
          Go to your dashboard
        </Link>
      )}
      <Link href="/account" className="relative text-xs text-[#888] hover:text-white">
        Your account and invoices
      </Link>
    </div>
  );
}

export function WaitlistView({ initialPlan }: { initialPlan?: PlanId }) {
  const w = useWaitlist();
  const pricing = usePricing();
  const [selected, setSelected] = useState<PlanId>(initialPlan ?? "performance");
  const [token, setToken] = useState<string | null>(null);
  const captcha = useRef<TurnstileHandle>(null);
  const { user } = useUser();

  useEffect(() => {
    void trackConversion("view_item", planListParams((id) => pricing.price(id).total), user);
    // one ViewContent per visit to the waitlist plan picker
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (id: PlanId) => {
    if (id === selected) return;
    setSelected(id);
    void trackConversion("add_to_cart", planParams(id, pricing.price(id).total), user);
  };

  if (w.entry && w.entry.status !== "failed") return <Reserved entry={w.entry} reserved={w.reserved} onUpgraded={() => void w.reload()} />;

  const busy = w.state.kind === "paying" || w.state.kind === "confirming";
  const needsCaptcha = !!turnstileSiteKey && !token;
  const join = async () => {
    await w.join(w.hasPlan && w.plan ? currentPlan(w.plan) : selected, token);
    captcha.current?.reset(); // tokens are single-use
  };
  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(`/waitlist?plan=${selected}`)}`;

  return (
    <div className="flex flex-col gap-10">
      <div className="mx-auto flex max-w-[680px] flex-col items-center gap-4 text-center">
        <p className="text-sm tracking-[0.3em] text-brand uppercase">Early access</p>
        <h1 className="text-4xl leading-tight font-medium text-white md:text-6xl">
          Join the <Highlight>waitlist.</Highlight>
        </h1>
        <p className="text-lg text-dim">
          Pick a plan to reserve your spot. Your place is only locked in once the payment goes through — you&apos;ll get a receipt and a confirmation by email.
        </p>
        {w.reserved ? <p className="text-sm text-[#888]">{w.reserved.toLocaleString("en-IN")} spots reserved so far</p> : null}
      </div>

      {w.entry?.status === "failed" && w.state.kind === "idle" && (
        <p role="alert" className="mx-auto max-w-[680px] rounded-md bg-[#ED0C0C]/10 px-4 py-3 text-center text-sm text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40">
          Your last payment didn&apos;t go through{w.entry.failReason ? ` (${w.entry.failReason})` : ""}, so no spot was reserved. Try again below.
        </p>
      )}
      {w.state.kind === "failed" && (
        <p role="alert" className="mx-auto max-w-[680px] rounded-md bg-[#ED0C0C]/10 px-4 py-3 text-center text-sm text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40">
          {w.state.message}
        </p>
      )}

      {!w.hasPlan && <FoundingBanner />}
      {!w.hasPlan && <TrialTeaser />}

      <div className="mx-auto grid w-full max-w-[860px] gap-4 md:grid-cols-2">
        {plans.map((p) => {
          const active = selected === p.id;
          const owned = !!w.plan && currentPlan(w.plan) === p.id;
          // with a paid plan the reservation uses that plan, so that's the one shown as selected
          const picked = w.hasPlan ? owned : active;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => select(p.id)}
              disabled={w.hasPlan && !owned}
              aria-pressed={active}
              className={`${planCardClass(picked)} gap-5 pt-14 text-left disabled:opacity-40 disabled:hover:translate-y-0`}
            >
              {picked && <SelectedBadge />}
              {"recommended" in p && p.recommended && <span className="absolute top-4 right-4 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white outline outline-1 -outline-offset-1 outline-white/20">Recommended</span>}
              <span className="flex size-12 items-center justify-center rounded-lg bg-black/5 outline outline-1 -outline-offset-1 outline-white/70">
                <Icon name={dashIcon(p.icon)} className="size-7 text-white" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-[22px] text-white">{p.name}</span>
                <span className="text-sm text-dim">{p.blurb}</span>
              </span>
              <PlanPrice id={p.id} />
              <PlanGames id={p.id} />
              <ul className="flex flex-col gap-2 text-sm text-soft">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="size-1.5 shrink-0 rounded-full bg-brand" />
                    {f}
                  </li>
                ))}
              </ul>
              {owned && <span className="text-xs text-brand">Your current plan</span>}
            </button>
          );
        })}
      </div>

      <div className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-2">
        {!w.hasPlan && <PreLaunchNote className="mb-3" />}
        {w.isLoaded && w.isSignedIn && <Turnstile ref={captcha} onToken={setToken} />}
        {!w.isLoaded ? null : !w.isSignedIn ? (
          <Link href={signInHref} className="flex h-[50px] w-full items-center justify-center rounded-md bg-brand text-base font-bold text-white shadow-glow">
            Sign in to join the waitlist
          </Link>
        ) : (
          <button
            type="button"
            disabled={busy || needsCaptcha}
            onClick={() => void join()}
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-md bg-brand text-base font-bold text-white shadow-glow transition-opacity disabled:opacity-60"
          >
            {busy && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
            {w.state.kind === "paying"
              ? "Opening checkout…"
              : w.state.kind === "confirming"
                ? "Confirming your payment…"
                : w.hasPlan
                  ? "Reserve my spot with my current plan"
                  : `Pay ${inr(pricing.price(selected).total)} (1 year) & join the waitlist`}
          </button>
        )}
        <p className="text-center text-xs text-[#888]">Secure one-time payment by Razorpay · nothing renews automatically.</p>
      </div>
    </div>
  );
}
