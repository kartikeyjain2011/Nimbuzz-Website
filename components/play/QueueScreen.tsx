"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { seePlansHref } from "@/lib/planGate";
import { Icon } from "../ui";
import { useLiveQueue } from "./useLiveQueue";

const STEP_MS = 3500;
const SECONDS_PER_PLACE = 22;

const icon = (file: string) => `/dashboard-icons/${file}`;

type QueueScreenProps = {
  title: string;
  slug: string;
  region?: string;
  launcher?: string;
  logo?: string;
  backdrop: string;
  backHref: string;
  streamHref: string;
  /** ₹99 trial: joins the separate trial queue */
  trial?: boolean;
  startPosition?: number;
};

const formatWait = (position: number) => {
  const minutes = Math.max(1, Math.round((position * SECONDS_PER_PLACE) / 60));
  return `~ ${minutes} min`;
};

function StatRow({ iconFile, label, value }: { iconFile: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-[#1E1E1E] p-1.5">
      <span className="flex items-center gap-1.5 text-[10px] text-[#D0D0D0]">
        <span className="flex size-5 items-center justify-center rounded-[4px] bg-white/[0.03] outline outline-[0.6px] -outline-offset-[0.6px] outline-white/10">
          <Icon name={icon(iconFile)} className="size-3.5 text-[#D9D9D9]" />
        </span>
        {label}
      </span>
      <span key={value} className="animate-[fade-in_400ms_ease-out_both] text-[10px] font-bold text-white tabular-nums">
        {value}
      </span>
    </div>
  );
}

export function QueueScreen({ title, slug, region = "mumbai", launcher, logo, backdrop, backHref, streamHref, startPosition = 8, trial = false }: QueueScreenProps) {
  const router = useRouter();
  const live = useLiveQueue({ slug, region, launcher, streamHref, trial });
  const [demoPosition, setDemoPosition] = useState(startPosition);
  const [notify, setNotify] = useState(false);
  const [staying, setStaying] = useState(false);
  const [firstPosition, setFirstPosition] = useState<number | null>(null);

  useEffect(() => {
    if (live.enabled || demoPosition <= 0) return;
    const id = setTimeout(() => setDemoPosition((p) => p - 1), STEP_MS);
    return () => clearTimeout(id);
  }, [demoPosition, live.enabled]);

  const joining = live.enabled && !live.entry;
  const position = live.enabled ? (live.entry?.position ?? 0) : demoPosition;
  if (live.enabled && live.entry && firstPosition === null) setFirstPosition(Math.max(1, live.entry.position || 1));
  const status = live.entry?.status;
  const ready = live.enabled ? live.starting || status === "ready" || status === "started" : position <= 0;
  const missed = live.enabled && !live.starting && (status === "expired" || status === "cancelled");
  // Performance never waits for a game: this screen is only there while the game is launching
  const launching = ready && !!live.entry?.instant;
  const gameBusy = status === "waiting" && live.entry?.waitReason === "game_busy";
  const base = live.enabled ? (firstPosition ?? Math.max(1, position)) : startPosition;
  const progress = joining ? 8 : ready ? 100 : missed ? 0 : Math.max(0, Math.min(100, Math.round(((base - position) / Math.max(1, base)) * 100)));
  const waitLabel = joining ? "Checking" : live.enabled && live.entry ? (live.entry.etaMinutes ? `~ ${live.entry.etaMinutes} min` : "Not known yet") : formatWait(position);

  useEffect(() => {
    if (!ready || !notify || typeof Notification === "undefined") return;
    if (Notification.permission === "granted") new Notification("Nimbus", { body: `Your machine for ${title} is ready` });
  }, [ready, notify, title]);

  const { start } = live;
  const asked = useRef(false);
  const startNow = status === "ready" && !!live.entry?.instant;
  useEffect(() => {
    if (!startNow) {
      asked.current = false;
      return;
    }
    // a machine isn't taken for a page nobody looks at: it starts once they are back
    const go = () => {
      if (document.hidden || asked.current) return;
      asked.current = true;
      void start();
    };
    go();
    document.addEventListener("visibilitychange", go);
    return () => document.removeEventListener("visibilitychange", go);
  }, [startNow, start]);

  const joinAgain = () => {
    setFirstPosition(null);
    setStaying(false);
    live.joinAgain();
  };

  const toggleNotify = () => {
    if (!notify && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    setNotify((n) => !n);
  };

  const cancel = async () => {
    await live.leave();
    router.push(backHref);
  };

  if (live.error) {
    const needsPlan = live.error.code === "NO_PLAN" || live.error.code === "UPGRADE_REQUIRED";
    return (
      <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-black p-4">
        <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover opacity-50" />
        <section className="relative w-full max-w-[381px] rounded-md bg-white/[0.03] p-6 outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl">
          <h1 className="text-xl text-white">
            {needsPlan ? "A plan is needed to play" : live.error.code === "HOURS_EXHAUSTED" ? "You're out of gaming hours this month" : live.error.code === "GAME_NOT_READY" ? "This game isn't ready to play" : live.error.code === "ALREADY_PLAYING" ? "You're already playing" : live.error.code === "NOT_OWNED" ? "You don't own this game yet" : live.error.code === "LINK_STORE" ? "Link your Steam account first" : live.error.code === "LIBRARY_PRIVATE" ? "We can't see your Steam games" : live.error.code === "TOO_MANY_TRIES" ? "Take a short break" : "Couldn't join the queue"}
          </h1>
          <p className="mt-2 text-sm text-[#D0D0D0]">{live.error.message}</p>
          <div className="mt-4 flex gap-2">
            {needsPlan && (
              <Link href={seePlansHref(live.error, title)} className="flex h-8 flex-1 items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                See plans
              </Link>
            )}
            {(live.error.code === "LINK_STORE" || live.error.code === "LIBRARY_PRIVATE") && (
              <Link href={trial ? "/account#stores" : "/dashboard/settings/account#stores"} className="flex h-8 flex-1 items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                Steam settings
              </Link>
            )}
            <Link href={backHref} className="flex h-8 flex-1 items-center justify-center rounded-md text-xs font-bold text-white outline outline-1 -outline-offset-1 outline-white/20">
              Back to game
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-black p-4">
      <Image src={backdrop} alt="" fill priority sizes="100vw" className="animate-[ken-burns_12s_ease-out_both] object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(0,0,0,0.7)_100%)]" />

      <Link
        href={backHref}
        className="group absolute top-5 left-5 flex items-center gap-1 rounded-full bg-black/40 px-3 py-1.5 text-xs font-medium text-[#D0D0D0] backdrop-blur transition-colors hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back to game
      </Link>

      <section
        aria-live="polite"
        className="relative w-full max-w-[381px] animate-[preview-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-md bg-white/[0.03] px-[30px] py-[17px] outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl"
      >
        <span aria-hidden className="pointer-events-none absolute -left-5 top-3 h-[182px] w-[472px] animate-[glow-drift_8s_ease-in-out_infinite] rounded-full bg-brand/20 blur-[100px]" />

        <div className="relative flex flex-col gap-[13px]">
          <div className="flex flex-col gap-1">
            {logo ? (
              <Image src={logo} alt={title} width={77} height={30} className="h-[30px] w-auto object-contain object-left" />
            ) : (
              <p className="text-xs font-medium tracking-wider text-[#888] uppercase">{title}</p>
            )}
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-xl leading-5 text-white">{joining ? "Joining the queue" : launching ? "Launching your game" : ready ? "Your machine is ready" : missed ? "Your turn ran out" : gameBusy ? "Someone is playing this game" : "You’re in the queue"}</h1>
              <button
                type="button"
                onClick={toggleNotify}
                aria-pressed={notify}
                aria-label={notify ? "Turn off ready notification" : "Notify me when ready"}
                title={notify ? "We'll notify you" : "Notify me when ready"}
                className={`flex size-[26px] shrink-0 items-center justify-center rounded-md outline outline-1 -outline-offset-1 transition-all duration-300 ${
                  notify ? "bg-brand/20 text-brand outline-brand" : "bg-white/[0.03] text-white outline-white/10 hover:outline-white/40"
                }`}
              >
                <Icon name={icon("bell.png")} className={`size-4 ${notify ? "animate-[bell-ring_700ms_ease-in-out]" : ""}`} />
              </button>
            </div>
            <p className="text-sm text-[#888]">
              {launching
                ? `Getting ${title} ready for you. It opens here by itself.`
                : ready
                ? `Your cloud gaming machine for ${title} is set up and waiting.`
                : missed
                ? "A machine was free, but nobody was here to use it. Join the queue again to play."
                : gameBusy
                ? `You’ll get in as soon as the player before you closes ${title}. Stay here or leave the queue.`
                : staying
                  ? "Hang tight, we’ll move you in as soon as a machine frees up."
                  : "We’re preparing a gaming machine for you. Stay here or leave the queue."}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <StatRow iconFile="trophy.png" label="Position" value={joining ? "Joining" : ready ? "You're up!" : missed ? "–" : `#${String(position).padStart(2, "0")}`} />
            <StatRow iconFile="time.png" label="Estimated wait" value={ready ? "Now" : missed ? "–" : waitLabel} />
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#333338]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Queue progress">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#16A34A_0%,#4ADE80_100%)] transition-[width] duration-700 ease-snap" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {launching ? (
            <p className="flex h-8 items-center justify-center gap-2 rounded-md bg-brand/80 text-xs font-bold text-white">
              <span className="size-2 animate-pulse rounded-full bg-white" />
              Launching…
            </p>
          ) : missed ? (
            <button type="button" onClick={joinAgain} className="flex h-8 items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow transition-all duration-300 hover:-translate-y-0.5">
              Join the queue again
            </button>
          ) : ready ? (
            <button
              type="button"
              onClick={() => (live.enabled ? void live.start() : router.push(streamHref))}
              disabled={live.starting}
              className="flex h-8 animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_60px_6px_rgba(22,163,74,0.45)]"
            >
              {live.starting ? "Starting your session…" : "Start playing"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStaying(true)}
              disabled={staying}
              className="flex h-8 items-center justify-center gap-2 rounded-md bg-brand text-xs font-bold text-white shadow-glow transition-all duration-300 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_0_60px_6px_rgba(22,163,74,0.45)] disabled:opacity-80"
            >
              {staying && <span className="size-2 animate-pulse rounded-full bg-white" />}
              {staying ? (gameBusy ? "Waiting for the game…" : "Waiting for your machine…") : "Stay in queue"}
            </button>
          )}
          <button
            type="button"
            onClick={cancel}
            className="flex h-8 items-center justify-center rounded-md bg-[#ED0C0C] text-xs font-bold text-white shadow-[0_0_50px_2px_rgba(237,12,12,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_60px_6px_rgba(237,12,12,0.45)]"
          >
            {missed ? "Back to game" : ready && !launching ? "Not now" : "Cancel"}
          </button>
        </div>
      </section>
    </main>
  );
}
