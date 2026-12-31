"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { dashIcon } from "@/lib/dashboard";
import { ADMIN_SUBSCRIPTION, planById, plans, tier, type PlanId } from "@/lib/plans";
import { PlanGames } from "../plans/PlanGames";
import { FoundingBanner, PlanPrice } from "../plans/PlanPrice";
import { useSubscription } from "../useSubscription";
import { scenes } from "@/lib/media";
import { Reveal } from "../Reveal";
import { Icon } from "../ui";
import { PreLaunchNote } from "../waitlist/PreLaunchNote";

const fmtDate = (unix?: number) => (unix ? new Date(unix * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : undefined);

type InvoiceRow = { id: string; number: string; total: number; issuedAt: string };

/** "Download invoice" links for the user's GST invoices (the same PDF that was emailed). */
function Invoices() {
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/invoices", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: InvoiceRow[]) => live && Array.isArray(list) && setRows(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!rows.length) return null;
  return (
    <div className="flex flex-col items-end gap-1">
      {rows.slice(0, 3).map((inv) => (
        <a key={inv.id} href={`/api/invoices/${inv.id}`} className="flex h-8 items-center gap-2 rounded-md px-3 text-xs font-bold text-white outline outline-1 -outline-offset-1 outline-white/25 transition-colors hover:outline-brand">
          ⬇ Invoice {inv.number} · ₹{(inv.total / 100).toLocaleString("en-IN")}
        </a>
      ))}
    </div>
  );
}

function CurrentPlan({ s }: { s: ReturnType<typeof useSubscription> }) {
  const [confirming, setConfirming] = useState(false);
  if (!s.subscription || !s.plan) return null;
  const { subscription: sub } = s;
  const end = fmtDate(sub.currentEnd);
  const oneTime = sub.subscriptionId.startsWith("order_");
  if (oneTime) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0E0E0E]/90 p-4 outline outline-1 -outline-offset-1 outline-brand/40 backdrop-blur sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-brand shadow-glow">
            <Icon name={dashIcon(planById(s.plan).icon)} className="size-6 text-white" />
          </span>
          <div>
            <p className="text-base font-bold text-white">
              {planById(s.plan).name} plan <span className="ml-1 rounded bg-brand/15 px-1.5 py-0.5 text-[10px] font-medium text-brand uppercase">Active</span>
            </p>
            <p className="text-xs text-[#9AA29C]">{sub === ADMIN_SUBSCRIPTION ? "Admin access: every page and game is open, nothing was bought or charged." : `Valid until ${end ?? "one year from purchase"} · one-time purchase, nothing renews or is charged again.`}</p>
          </div>
        </div>
        <Invoices />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0E0E0E]/90 p-4 outline outline-1 -outline-offset-1 outline-brand/40 backdrop-blur sm:p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-brand shadow-glow">
          <Icon name={dashIcon(planById(s.plan).icon)} className="size-6 text-white" />
        </span>
        <div>
          <p className="text-base font-bold text-white">
            {planById(s.plan).name} plan{" "}
            <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${sub.cancelAtEnd ? "bg-[#ED0C0C]/15 text-[#ff8a8a]" : "bg-brand/15 text-brand"}`}>
              {sub.cancelAtEnd ? "Cancelled" : sub.status}
            </span>
          </p>
          <p className="text-xs text-[#9AA29C]">
            {sub.cancelAtEnd
              ? `Access until ${end ?? "the end of this cycle"}. You won't be charged again.`
              : sub.pendingPlan
                ? `Switches to ${planById(sub.pendingPlan).name} on ${end ?? "your next renewal"}.`
                : `Renews every ${sub.months} month${sub.months > 1 ? "s" : ""}${end ? ` · next on ${end}` : ""}.`}
          </p>
        </div>
      </div>
      {!sub.cancelAtEnd &&
        (confirming ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#D0D0D0]">Cancel renewal?</span>
            <button type="button" disabled={!!s.busy} onClick={() => s.cancel().then(() => setConfirming(false))} className="h-8 rounded-md bg-[#ED0C0C] px-3 font-bold text-white disabled:opacity-50">
              {s.busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="h-8 rounded-md px-3 text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-white/20 hover:text-white">
              Keep plan
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="h-8 rounded-md px-3 text-xs font-bold text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40 transition-colors hover:bg-[#ED0C0C]/10">
            Cancel subscription
          </button>
        ))}
    </div>
  );
}

export function SubscriptionView({ highlight, reason, next }: { highlight?: PlanId; reason?: string; next?: string }) {
  const s = useSubscription();
  const router = useRouter();
  const plan = s.plan;
  useEffect(() => {
    if (next && plan) router.replace(next);
  }, [next, plan, router]);
  const currentTier = s.plan ? tier(s.plan) : -1;

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 -top-[60px] h-[480px] overflow-hidden">
        <Image src={scenes.lineup} alt="" fill priority sizes="100vw" className="animate-[ken-burns_20s_ease-out_both] object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.2)_0%,rgba(0,0,0,0.8)_60%,#000_100%)]" />
      </div>

      <div className="relative mx-auto flex max-w-[1060px] flex-col gap-8 px-4 pt-28 pb-16 sm:px-[34px] sm:pt-[120px]">
        <Reveal step="first" className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-2xl font-medium text-white sm:text-[30px]">Your gaming, your plan.</h1>
            <span className="rounded-full bg-white/[0.04] px-4 py-1.5 text-sm text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-white/15">One-time payment · 1 year · prices include 18% GST</span>
          </div>
          <p className="text-base text-[#D0D0D0]">Two plans, one simple yearly price.</p>
        </Reveal>

        {reason && !s.plan && (
          <p className="rounded-xl bg-brand/10 px-4 py-3 text-sm text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-brand/40">{reason}</p>
        )}
        <CurrentPlan s={s} />
        {s.error && s.error !== "Payment cancelled" && (
          <p role="alert" className="rounded-xl bg-[#ED0C0C]/10 px-4 py-3 text-sm text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40">
            {s.error}
          </p>
        )}

        <Reveal step="second">
          <FoundingBanner />
          {s.isLoaded && !s.plan && <PreLaunchNote className="mx-auto mt-4 max-w-[680px]" />}
        </Reveal>

        <Reveal step="third">
          <div className="relative">
            <div className="-mx-4 flex snap-x snap-mandatory items-end justify-center gap-5 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
              {plans.map((p, i) => {
                const t = tier(p.id);
                const isCurrent = t === currentTier;
                const isPending = s.subscription?.pendingPlan === p.id;
                const isSelected = isCurrent || (!s.plan && highlight === p.id);
                const oneTime = !!s.subscription?.subscriptionId.startsWith("order_");
                // one-time plans: a lower plan is already covered, so there's no downgrade to schedule
                const action = !s.plan ? "subscribe" : t > currentTier ? "upgrade" : t < currentTier ? (oneTime ? "current" : "downgrade") : "current";
                const label =
                  s.busy === p.id
                    ? action === "downgrade"
                      ? "Scheduling…"
                      : "Opening checkout…"
                    : {
                        subscribe: `Buy ${p.name} · 1 year`,
                        upgrade: oneTime ? `Upgrade to ${p.name} · pay the difference` : `Upgrade to ${p.name}`,
                        downgrade: isPending ? "Downgrade scheduled" : `Downgrade to ${p.name}`,
                        current: t < currentTier ? "Included in your plan" : "✓ Current plan",
                      }[action];
                const onClick = () => {
                  if (action === "subscribe" || action === "upgrade") void s.subscribe(p.id);
                  else if (action === "downgrade" && !isPending) void s.downgrade(p.id);
                };
                const card = (
                  <div
                    className={`group relative flex h-full flex-col gap-[30px] overflow-hidden rounded-t-3xl rounded-b-[30px] bg-card p-6 shadow-card outline outline-1 -outline-offset-1 transition-all duration-500 ease-snap ${
                      isSelected ? "outline-brand" : "outline-[#262626] hover:outline-white/30"
                    }`}
                  >
                    <div className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-brand/30 opacity-40 blur-[80px] transition-opacity duration-500 group-hover:opacity-80" />
                    <div className="pointer-events-none absolute -right-10 -bottom-10 size-40 rounded-full bg-[#5CE4F9]/20 blur-[60px]" />

                    <div className="relative flex flex-col gap-4">
                      <span className="flex size-[60px] items-center justify-center rounded-[8.6px] bg-black/5 outline outline-[1.43px] -outline-offset-[1.43px] outline-white/80">
                        <Icon name={dashIcon(p.icon)} className="size-9 text-white" />
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <h2 className="text-[22px] leading-tight text-white">{p.name}</h2>
                        <p className="text-[17px] leading-relaxed text-[#999]">{p.blurb}</p>
                      </div>
                      <PlanPrice id={p.id} size="lg" />
                      <PlanGames id={p.id} />
                    </div>

                    <hr className="relative border-[#262626]" />

                    <ul className="relative flex flex-1 flex-col gap-3">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-[17px] leading-relaxed text-[#BFBFBF]">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand shadow-[0_0_12px_rgba(22,163,74,0.28)]">
                            <svg viewBox="0 0 10 8" className="size-2.5" fill="none" stroke="white" strokeWidth="1.6">
                              <path d="M1 4l2.5 2.5L9 1" />
                            </svg>
                          </span>
                          {f}
                        </li>
                      ))}
                    </ul>

                    <div className="relative flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={onClick}
                        disabled={!s.isLoaded || !!s.busy || action === "current" || isPending}
                        className={`flex h-[46px] items-center justify-center gap-2 rounded-md text-base font-bold transition-all duration-300 disabled:cursor-default ${
                          action === "downgrade"
                            ? "bg-white/[0.03] text-white outline outline-1 -outline-offset-1 outline-white/20 hover:outline-white/50 disabled:opacity-60"
                            : action === "current"
                              ? "bg-brand/15 text-brand outline outline-1 -outline-offset-1 outline-brand"
                              : "bg-brand text-white shadow-glow hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:opacity-60"
                        }`}
                      >
                        {s.busy === p.id && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
                        {label}
                      </button>
                      <p className="text-center text-[15px] text-[#808080]">{p.gpu}</p>
                    </div>
                  </div>
                );

                return (
                  <div
                    key={p.name}
                    style={{ animationDelay: `${i * 90}ms` }}
                    className="w-[300px] shrink-0 animate-[fade-in_700ms_cubic-bezier(0.16,1,0.3,1)_both] snap-start sm:w-[340px] lg:w-[394px]"
                  >
                    {"recommended" in p && p.recommended ? (
                      <div className="overflow-hidden rounded-t-3xl rounded-b-[30px] outline outline-2 outline-brand">
                        <div className="relative flex items-center justify-center gap-1.5 overflow-hidden bg-brand pt-1.5 pb-10 font-inter-tight text-[15px] font-medium text-white">
                          <span className="pointer-events-none absolute inset-0 animate-[shimmer_3s_linear_infinite] bg-[repeating-linear-gradient(115deg,rgba(255,255,255,0.15)_0_40px,transparent_40px_80px)] bg-[length:200%_100%]" />
                          <span className="relative">Our Recommendation</span>
                          <span className="relative">★</span>
                        </div>
                        <div className="-mt-8">{card}</div>
                      </div>
                    ) : (
                      card
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-14 bg-[linear-gradient(270deg,#0A0A0A_0%,rgba(10,10,10,0)_100%)] sm:block" />
          </div>
        </Reveal>

        <p className="text-center text-sm leading-snug text-[#D0D0D0] sm:text-xl">
          All prices in INR and inclusive of GST. One-time payment for 1 year — nothing renews. All sales are final, as set out in our{" "}
          <Link href="/refund-policy" className="text-brand hover:underline">
            refund policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
