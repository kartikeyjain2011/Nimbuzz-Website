"use client";

import Image from "next/image";
import Link from "next/link";
import { useRawg } from "../RawgArt";
import { Highlight } from "../ui";
import { useGames } from "../Games";
import { catalog } from "@/lib/dashboard";
import { canStart } from "@/lib/gameCatalog";
import { resolveSlug } from "@/lib/gameDetail";
import { requiredPlan, tier, TRIAL } from "@/lib/plans";
import { useTrial } from "./useTrial";

/** Standard-tier games only — Performance exclusives aren't part of the trial. */
const trialGames = catalog.filter((g) => tier(requiredPlan(resolveSlug(g.title))) <= tier("trial"));

function GamePicker() {
  const rawg = useRawg();
  const { games, live } = useGames();
  const choice = live ? games.filter((g) => canStart(g) && tier(g.plan) <= tier("trial")).sort((a, b) => b.reviews - a.reviews) : trialGames;
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-2xl font-medium text-white">Pick a game to start your {TRIAL.minutes} minutes</h2>
        <p className="mt-1 text-sm text-[#9a9a9a]">You&apos;ll join the trial queue; the timer starts when your rig is ready, not while it boots.</p>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {choice.map((g) => {
          const src = rawg.image(g.title, g.image);
          const slug = resolveSlug(g.title);
          return (
            <Link key={g.title} href={`/play/${slug}?trial=1&region=mumbai`} className="group flex flex-col gap-2">
              <span className="relative block aspect-[166/259] overflow-hidden rounded-[11px] bg-white/[0.04] outline outline-1 -outline-offset-1 outline-white/50 transition-all duration-500 ease-snap group-hover:-translate-y-1.5 group-hover:outline-brand">
                {src ? <Image src={src} alt={g.title} fill sizes="180px" className="object-cover transition-transform duration-700 group-hover:scale-110" /> : null}
                <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,0.85))] p-2.5 pt-10 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="block rounded-md bg-brand py-1.5 text-center text-xs font-bold text-white">Play {TRIAL.minutes} min</span>
                </span>
              </span>
              <span className="line-clamp-1 text-sm text-white">{g.title}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** /trial: ₹99 for one 10-minute cloud gaming session — buy, pick a game, play. */
export function TrialView({ notIncludedGame }: { notIncludedGame?: string }) {
  const t = useTrial();
  const pass = t.status?.pass ?? null;
  const canStart = !!t.status?.canStart;

  return (
    <div className="flex flex-col gap-12">
      <div className="mx-auto flex max-w-[720px] flex-col items-center gap-4 text-center">
        <p className="text-sm tracking-[0.3em] text-brand uppercase">Trial pack</p>
        <h1 className="text-4xl leading-tight font-medium text-white md:text-6xl">
          Try Nimbus for <Highlight>{TRIAL.minutes} minutes.</Highlight>
        </h1>
        <p className="text-lg text-dim">
          One cloud gaming session on a real rig for <span className="font-semibold text-white">₹{TRIAL.price}</span> (GST included). No hardware, no subscription — play in your browser.
        </p>
        <ul className="flex flex-wrap justify-center gap-2 text-xs text-[#cfcfcf]">
          {[`${TRIAL.minutes}-minute session`, "Standard plan games · 1080p 60 FPS", "Separate trial queue", `Use within ${TRIAL.validDays} days`, "One-time payment"].map((x) => (
            <li key={x} className="rounded-full bg-white/[0.05] px-3 py-1.5 outline outline-1 -outline-offset-1 outline-white/15">
              {x}
            </li>
          ))}
        </ul>
      </div>

      {notIncludedGame && (
        <p role="alert" className="mx-auto max-w-[680px] rounded-md bg-[#facc15]/10 px-4 py-3 text-center text-sm text-[#facc15] outline outline-1 -outline-offset-1 outline-[#facc15]/40">
          {notIncludedGame} needs the Performance plan, so it isn&apos;t part of the trial — pick one of the games below.
        </p>
      )}
      {t.error && t.error !== "Payment cancelled" && (
        <p role="alert" className="mx-auto max-w-[680px] rounded-md bg-[#ED0C0C]/10 px-4 py-3 text-center text-sm text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40">
          {t.error}
        </p>
      )}

      {!t.isLoaded ? null : !t.isSignedIn ? (
        <div className="mx-auto flex w-full max-w-[420px] flex-col gap-2">
          <Link href={`/sign-in?redirect_url=${encodeURIComponent("/trial")}`} className="flex h-[50px] items-center justify-center rounded-md bg-brand font-bold text-white shadow-glow">
            Sign in to start your ₹{TRIAL.price} trial
          </Link>
        </div>
      ) : canStart ? (
        <>
          <p className="mx-auto rounded-full bg-brand/10 px-4 py-1.5 text-sm text-[#9be3b4] outline outline-1 -outline-offset-1 outline-brand/40">
            ✓ Trial pass ready{pass ? ` · use by ${new Date(pass.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
          </p>
          <GamePicker />
        </>
      ) : pass?.status === "active" ? (
        <p className="mx-auto max-w-[560px] text-center text-[#d0d0d0]">Your trial session is running. When the {TRIAL.minutes} minutes are up it ends automatically.</p>
      ) : (
        <div className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-3">
          {pass?.status === "used" && <p className="text-center text-sm text-[#9a9a9a]">You&apos;ve used your trial. Want more? Get a plan — or try again.</p>}
          {pass?.status === "expired" && <p className="text-center text-sm text-[#9a9a9a]">Your previous trial pass expired unused.</p>}
          <button
            type="button"
            disabled={t.busy}
            onClick={() => void t.buy()}
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-md bg-brand font-bold text-white shadow-glow transition-opacity disabled:opacity-60"
          >
            {t.busy && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
            {t.busy ? "Opening checkout…" : `Pay ₹${TRIAL.price} & start my trial`}
          </button>
          <Link href="/waitlist" className="text-sm text-[#9a9a9a] hover:text-white">
            Or get a full plan — 100 hours every month →
          </Link>
          <p className="text-center text-[11px] text-[#777]">One-time payment by Razorpay · GST invoice emailed · non-refundable.</p>
        </div>
      )}
    </div>
  );
}
