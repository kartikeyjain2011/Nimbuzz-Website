"use client";

import { useState } from "react";
import type { LaunchView } from "@/lib/api";
import { launchSteps, maySignIn } from "@/lib/stream/launch";
import type { GameStatus } from "@/lib/stream/video";
import { Icon } from "../ui";

const RADIUS = 26;
const LENGTH = 2 * Math.PI * RADIUS;

/** Kept here, so the site's own stylesheet stays as it is. */
const motion = `
@keyframes game-sweep { to { transform: rotate(360deg) } }
@keyframes game-ping { from { transform: scale(.6); opacity: .6 } to { transform: scale(1.55); opacity: 0 } }
@keyframes game-beat { 50% { transform: scale(1.06) } }
@keyframes game-draw { to { stroke-dashoffset: 0 } }
@keyframes game-found { 0% { opacity: 0; transform: scale(.92) } 12%, 80% { opacity: 1; transform: none } to { opacity: 0; transform: translateY(-10px) } }
@keyframes game-drain { from { stroke-dashoffset: 0 } to { stroke-dashoffset: ${LENGTH} } }
@media (prefers-reduced-motion: reduce) { .game-motion { animation-duration: 1ms !important; animation-iteration-count: 1 !important } }
`;

const tones = {
  calm: { ring: "#16A34A", glow: "rgba(22,163,74,0.35)" },
  soon: { ring: "#facc15", glow: "rgba(250,204,21,0.3)" },
  last: { ring: "#ED0C0C", glow: "rgba(237,12,12,0.4)" },
} as const;

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Ring({ left, color, children }: { left: number; color: string; children: React.ReactNode }) {
  return (
    <span className="relative flex size-16 shrink-0 items-center justify-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4" aria-hidden>
        <circle cx="32" cy="32" r={RADIUS} stroke="rgba(255,255,255,0.1)" />
        <circle cx="32" cy="32" r={RADIUS} stroke={color} strokeLinecap="round" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - left)} className="transition-[stroke-dashoffset,stroke] duration-1000 ease-linear" />
      </svg>
      {children}
    </span>
  );
}

type GameWaitProps = {
  title: string;
  /** what the rig sees, with the time that is left. Null = this rig doesn't watch for a game */
  game: GameStatus | null;
  /** how opening the game is going. Null = nothing is opened for the player */
  launch?: LaunchView | null;
  onRetry?: () => void;
  /** The game has the mouse: only the ring stays, so nothing covers the picture. */
  small: boolean;
};

const icons = { done: "tick-circle-filled.png", now: "loading-one.png", ask: "loading-one.png", failed: "radio-button-on.png", later: "radio-button-on.png" } as const;
const stepText = { done: "text-white", now: "text-brand", ask: "text-[#facc15]", failed: "text-[#ff8a8a]", later: "text-[#888]" } as const;

/** Opening the launcher → signing in → starting → running, as it really goes. */
function Steps({ launch, title }: { launch: LaunchView; title: string }) {
  return (
    <ol className="mt-2 flex flex-col">
      {launchSteps(launch, title).map((s, i, all) => (
        <li key={s.label} className="relative flex h-6 items-center gap-2">
          <Icon name={`/dashboard-icons/${icons[s.state]}`} className={`size-3.5 shrink-0 ${stepText[s.state]} ${s.state === "now" || s.state === "ask" ? "animate-spin" : ""} ${s.state === "done" ? "text-brand" : ""}`} />
          {i < all.length - 1 && <span aria-hidden className={`absolute top-[19px] left-[6.5px] h-2.5 w-px ${s.state === "done" ? "bg-brand" : "bg-white/20"}`} />}
          <span className={`truncate text-[11px] ${stepText[s.state]}`}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * While the game is being opened: what is happening, and the time the rig waits for a running game. It never blocks
 * clicks on the picture, because the player may have to sign in there. Ends with a check mark once the game is there.
 */
export function GameWait({ title, game, launch, onRetry, small }: GameWaitProps) {
  // the picked game itself has to run: the rig's "some game is running" only counts when nothing was opened for the player
  const here = launch ? launch.state === "running" || !!launch.started : game?.state === "running";
  const [was, setWas] = useState(here);
  const [found, setFound] = useState(false);
  if (here !== was) {
    setWas(here);
    setFound(here);
  }

  if (found) {
    return (
      <div role="status" onAnimationEnd={(e) => e.animationName === "game-found" && setFound(false)} className="game-motion pointer-events-none absolute top-[93px] left-4 z-20 flex animate-[game-found_3.2s_ease-out_both] items-center gap-3 rounded-md bg-[rgba(0,12,29,0.85)] py-2 pr-5 pl-2 outline outline-1 -outline-offset-1 outline-brand/60 backdrop-blur-md sm:left-[21px]">
        <style>{motion}</style>
        <Ring left={1} color={tones.calm.ring}>
          <svg viewBox="0 0 24 24" className="size-7 text-brand" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12.5 4.6 4.6L19 7.6" pathLength={1} strokeDasharray={1} strokeDashoffset={1} className="game-motion animate-[game-draw_450ms_ease-out_250ms_forwards]" />
          </svg>
        </Ring>
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-white">{launch ? `${title} is running` : "Game detected"}</span>
          <span className="text-xs text-[#D0D0D0]">Have fun!</span>
        </span>
      </div>
    );
  }
  if (here || game?.state === "over") return null;

  const left = game?.state === "waiting" ? game.secondsLeft : null;
  const last = left !== null && left <= 15;
  const soon = left !== null && left <= 60;
  const stuck = launch?.state === "failed" || launch?.state === "closed";
  // the player has to do something: that isn't hidden while the picture has the mouse
  const asks = stuck || !!launch?.asks || launch?.state === "sign_in" || (!!launch && maySignIn(launch));
  const tone = tones[last ? "last" : soon || asks ? "soon" : "calm"];
  const open = !small || soon || asks;

  return (
    <section aria-label="Waiting for your game" className={`pointer-events-none absolute top-[93px] left-4 z-20 flex max-w-[min(360px,calc(100%-32px))] items-start gap-3 rounded-md p-2 transition-all duration-500 sm:left-[21px] ${open ? "bg-[rgba(0,12,29,0.85)] pr-5 outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur-md" : "opacity-70"}`}>
      <style>{motion}</style>
      <span className={last ? "game-motion animate-[game-beat_1s_ease-in-out_infinite]" : ""}>
        <Ring left={left !== null && game!.allowedSeconds ? left / game!.allowedSeconds : 0} color={tone.ring}>
          {!stuck && <span aria-hidden className="game-motion absolute inset-2.5 animate-[game-ping_2.4s_ease-out_infinite] rounded-full" style={{ background: tone.glow }} />}
          {!stuck && <span aria-hidden className="game-motion absolute inset-2.5 animate-[game-sweep_2.4s_linear_infinite] rounded-full" style={{ background: `conic-gradient(from 0deg, transparent 0 62%, ${tone.glow} 100%)` }} />}
          {left !== null && <span className="relative text-[13px] font-medium text-white tabular-nums">{minutes(left)}</span>}
        </Ring>
      </span>
      {open && (
        <span className="flex min-w-0 flex-col gap-0.5 py-1">
          <span className="truncate text-sm font-medium text-white">{stuck ? (launch!.state === "closed" ? "The game was closed" : "The game didn't start") : launch?.asks ? `${launch.launcher.name} is waiting for you` : launch ? (launch.free && !launch.verified ? `Checking that you own ${title}` : `Starting ${title}`) : soon ? "No game running yet" : `Looking for ${title}`}</span>
          <span role={asks ? "status" : undefined} className="text-xs leading-4 text-[#D0D0D0]">
            {launch ? launch.message : soon ? "Start your game now, or this session ends." : "Start it on your rig and we'll notice. Without a game, the session ends."}
          </span>
          {launch && !stuck && <Steps launch={launch} title={title} />}
          {launch?.free && <span className="mt-1 text-[11px] text-brand">{stuck ? "None of your time was used." : "Your gaming time starts once the game is running."}</span>}
          {launch && !asks && launch.needs.length > 0 && <span className="mt-1 text-[11px] text-[#888]">It may also ask for your {launch.needs.join(" and ")} account.</span>}
          {stuck && launch!.canRetry && onRetry && (
            <button type="button" onClick={onRetry} className="pointer-events-auto mt-2 h-7 w-fit rounded-md bg-brand px-3 text-xs font-bold text-white shadow-glow transition-transform hover:-translate-y-0.5">
              {launch!.state === "closed" ? "Open it again" : "Try again"}
            </button>
          )}
          {left !== null && (soon || stuck) && <span className="mt-1 text-[11px] text-[#facc15]">Without a running game, this session ends in {minutes(left)}.</span>}
          {/* once a minute is enough for a screen reader */}
          {left !== null && <span role="status" className="sr-only">{`${Math.ceil(left / 60)} minutes left to start a game`}</span>}
        </span>
      )}
    </section>
  );
}

/** Top of the card that says the session ended because no game was running. */
export function GameOverMark() {
  return (
    <span className="mx-auto mb-4 block w-fit">
      <style>{motion}</style>
      <span className="relative flex size-16 items-center justify-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4" aria-hidden>
          <circle cx="32" cy="32" r={RADIUS} stroke="rgba(255,255,255,0.1)" />
          <circle cx="32" cy="32" r={RADIUS} stroke={tones.last.ring} strokeLinecap="round" strokeDasharray={LENGTH} className="game-motion animate-[game-drain_1.1s_cubic-bezier(0.65,0,0.35,1)_150ms_both]" />
        </svg>
        <Icon name="/dashboard-icons/famicons_game-controller-outline.svg" className="size-6 text-[#D0D0D0]" />
      </span>
    </span>
  );
}
