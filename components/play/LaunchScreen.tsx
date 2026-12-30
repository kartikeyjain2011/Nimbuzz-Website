"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { LaunchView } from "@/lib/api";
import { launchLabels, launchStage } from "@/lib/stream/launch";
import { EndSession } from "./EndSession";
import { mainButton, otherButton } from "./StoreWindow";

type Props = {
  title: string;
  logo?: string;
  /** the game's own art, over the whole page */
  art: string;
  launch: LaunchView;
  /** e.g. 1080p · 120 FPS · Mumbai */
  details: string;
  /** the game can be seen: this fades away over it */
  leaving: boolean;
  onGone: () => void;
  onRetry: () => void;
  onEnd: () => Promise<unknown>;
  /** look at the machine's screen as it is */
  onShow: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
};

/** Kept here, so the site's own stylesheet stays as it is. */
const motion = `
@keyframes launch-in { from { opacity: 0 } }
@keyframes launch-art { from { transform: scale(1.1) } to { transform: scale(1) } }
@keyframes launch-shine { from { transform: translateX(-100%) } to { transform: translateX(350%) } }
@keyframes launch-rise { from { opacity: 0; transform: translateY(10px) } }
@media (prefers-reduced-motion: reduce) { .launch-motion { animation: none !important } }
`;

const tips = [
  "Only the game you picked can run in this session.",
  "Ctrl+I shows or hides the controls while you play.",
  "Closing or signing out of your store ends the session.",
  "Save your game before you end the session.",
];

/** How far the bar is, and how slowly it gets there: it moves on through every wait, and only fills up when the game can be seen. */
const reach = { 1: { to: 66, seconds: 45 }, 2: { to: 95, seconds: 20 } } as const;

/** Long enough to wonder: then the player may look for themselves, because a window could be waiting for a click. */
const LOOK_AFTER_S = { 1: 40, 2: 14 } as const;

/** Between the store's yes and the first picture of the game: the session has begun, and this says what is happening. */
export function LaunchScreen({ title, logo, art, launch, details, leaving, onGone, onRetry, onEnd, onShow, fullscreen, onFullscreen }: Props) {
  const stage = launchStage(launch);
  const [seconds, setSeconds] = useState(0);
  const [at, setAt] = useState({ step: stage.at, from: 0 });
  if (at.step !== stage.at) setAt({ step: stage.at, from: seconds });
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  // away for good once it has faded
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => gone.current(), 750);
    return () => clearTimeout(timer);
  }, [leaving]);
  const mayLook = !stage.failed && !leaving && seconds - at.from >= LOOK_AFTER_S[stage.at];

  return (
    <section
      aria-label={`Launching ${title}`}
      className={`launch-motion absolute inset-0 z-20 animate-[launch-in_600ms_ease-out_both] overflow-hidden bg-[#000C1D] transition-opacity duration-700 ${leaving ? "pointer-events-none opacity-0" : ""}`}
    >
      <style>{motion}</style>
      <Image src={art} alt="" fill priority sizes="100vw" className="launch-motion animate-[launch-art_40s_ease-out_both] object-cover" />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,12,29,0.94)_0%,rgba(0,12,29,0.6)_48%,rgba(0,12,29,0.2)_100%)]" />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,12,29,0.95)_0%,rgba(0,12,29,0.35)_42%,rgba(0,12,29,0.55)_100%)]" />

      <header className="absolute inset-x-0 top-0 flex h-[60px] items-center justify-between gap-3 px-4 sm:px-[21px]">
        <span className="flex items-center gap-[7px]">
          <Image src="/dasboard-images/nimbus-n.png" alt="" width={26} height={26} className="size-[26px] object-contain" />
          <span className="hidden text-[17px] font-bold tracking-[0.35em] text-white sm:inline">NIMBUS</span>
        </span>
        <span className="flex items-center gap-2">
          <button type="button" onClick={onFullscreen} className={`${otherButton} h-8 bg-black/30 px-3`}>
            {fullscreen ? "Exit full screen" : "Full screen"}
          </button>
          <EndSession title={title} onEnd={onEnd} sure={!!launch.free} />
        </span>
      </header>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 px-5 pb-8 sm:px-12 sm:pb-12 lg:px-16 lg:pb-16">
        <div className="launch-motion flex max-w-[620px] animate-[launch-rise_700ms_cubic-bezier(0.16,1,0.3,1)_150ms_both] flex-col gap-4">
          {logo ? <Image src={logo} alt={title} width={320} height={130} className="max-h-[96px] w-auto max-w-[70vw] object-contain object-left sm:max-h-[130px]" /> : <h1 className="text-3xl leading-tight font-bold text-balance text-white sm:text-5xl">{title}</h1>}

          <div role="status" className="flex flex-col gap-1">
            <p className={`text-base font-medium sm:text-lg ${stage.failed ? "text-[#facc15]" : "text-white"}`}>{stage.title}</p>
            <p className="text-xs leading-5 text-[#D0D0D0] sm:text-sm">{stage.body}</p>
          </div>

          {stage.failed ? (
            <div className="flex flex-wrap gap-2">
              {launch.canRetry && (
                <button type="button" onClick={onRetry} className={mainButton}>
                  Try again
                </button>
              )}
              <button type="button" onClick={onShow} className={`${otherButton} bg-black/30`}>
                Show the screen
              </button>
            </div>
          ) : (
            <>
              <span aria-hidden className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <span className="absolute inset-y-0 left-0 overflow-hidden rounded-full bg-brand transition-[width] ease-[cubic-bezier(0.1,0.65,0.3,1)]" style={{ width: `${leaving ? 100 : seconds === 0 ? 18 : reach[stage.at].to}%`, transitionDuration: leaving ? "300ms" : `${reach[stage.at].seconds}s` }}>
                  <span className="launch-motion absolute inset-y-0 left-0 w-1/3 animate-[launch-shine_2.2s_linear_infinite] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)]" />
                </span>
              </span>
              <ol className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] sm:text-xs">
                {launchLabels.map((label, i) => (
                  <li key={label} aria-current={i === stage.at ? "step" : undefined} className={`flex items-center gap-1.5 ${i < stage.at ? "text-brand" : i === stage.at ? "text-white" : "text-[#888]"}`}>
                    {i < stage.at ? (
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="m3 8.6 3.2 3.2L13 5" />
                      </svg>
                    ) : (
                      <span aria-hidden className={`size-2.5 rounded-full border-2 border-current ${i === stage.at ? "animate-spin border-t-transparent" : "opacity-50"}`} />
                    )}
                    {label}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] text-[#9BA6B5] sm:text-xs">
          <span className="tabular-nums">{details}</span>
          {launch.free && <span>{stage.failed ? "None of your gaming time was used." : "Your gaming time starts with the game, not before."}</span>}
          {mayLook ? (
            <button type="button" onClick={onShow} className="font-medium text-white underline underline-offset-4 hover:text-brand">
              Taking long? Show me the screen
            </button>
          ) : (
            !stage.failed && (
              <span key={Math.floor(seconds / 7) % tips.length} className="launch-motion hidden animate-[launch-in_600ms_ease-out_both] sm:inline">
                {tips[Math.floor(seconds / 7) % tips.length]}
              </span>
            )
          )}
        </footer>
      </div>
    </section>
  );
}
