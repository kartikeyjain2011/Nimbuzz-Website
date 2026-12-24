"use client";

import { useState } from "react";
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
  game: GameStatus;
  /** The game has the mouse: only the ring stays, so nothing covers the picture. */
  small: boolean;
};

/**
 * While the rig looks for a running game: a countdown that never blocks clicks, because the player may still have to
 * sign in or press Play in the launcher. Ends with a check mark once the game is there.
 */
export function GameWait({ title, game, small }: GameWaitProps) {
  const [last, setLast] = useState(game.state);
  const [found, setFound] = useState(false);
  if (game.state !== last) {
    setLast(game.state);
    setFound(last === "waiting" && game.state === "running");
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
          <span className="text-sm font-medium text-white">Game detected</span>
          <span className="text-xs text-[#D0D0D0]">Have fun!</span>
        </span>
      </div>
    );
  }
  if (game.state !== "waiting") return null;

  const { secondsLeft, allowedSeconds } = game;
  const tone = tones[secondsLeft <= 15 ? "last" : secondsLeft <= 60 ? "soon" : "calm"];
  const open = !small || secondsLeft <= 60;

  return (
    <section aria-label="Waiting for your game" className={`pointer-events-none absolute top-[93px] left-4 z-20 flex max-w-[min(330px,calc(100%-32px))] items-center gap-3 rounded-md p-2 transition-all duration-500 sm:left-[21px] ${open ? "bg-[rgba(0,12,29,0.85)] pr-5 outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur-md" : "opacity-70"}`}>
      <style>{motion}</style>
      <span className={secondsLeft <= 15 ? "game-motion animate-[game-beat_1s_ease-in-out_infinite]" : ""}>
        <Ring left={allowedSeconds ? secondsLeft / allowedSeconds : 0} color={tone.ring}>
          <span aria-hidden className="game-motion absolute inset-2.5 animate-[game-ping_2.4s_ease-out_infinite] rounded-full" style={{ background: tone.glow }} />
          <span aria-hidden className="game-motion absolute inset-2.5 animate-[game-sweep_2.4s_linear_infinite] rounded-full" style={{ background: `conic-gradient(from 0deg, transparent 0 62%, ${tone.glow} 100%)` }} />
          <span className="relative text-[13px] font-medium text-white tabular-nums">{minutes(secondsLeft)}</span>
        </Ring>
      </span>
      {open && (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-medium text-white">{secondsLeft <= 60 ? "No game running yet" : `Looking for ${title}`}</span>
          <span className="text-xs leading-4 text-[#D0D0D0]">{secondsLeft <= 60 ? "Start your game now, or this session ends." : "Start it on your rig and we'll notice. Without a game, the session ends."}</span>
          {/* once a minute is enough for a screen reader */}
          <span role="status" className="sr-only">{`${Math.ceil(secondsLeft / 60)} minutes left to start a game`}</span>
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
