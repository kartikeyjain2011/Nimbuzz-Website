"use client";

import type { CSSProperties, ReactNode } from "react";
import { LauncherMark } from "../Games";

/** A part of the machine's screen, as shares of its width and height. */
export type View = { x: number; y: number; w: number; h: number };

export const wholeScreen: View = { x: 0, y: 0, w: 1, h: 1 };

/** Where each store puts its sign-in on the machine's 1920 × 1080 screen. Everything around it is black or empty. */
const signIns: Record<string, View> = {
  steam: { x: 0.3, y: 0.27, w: 0.4, h: 0.46 },
  epic: { x: 0.335, y: 0.04, w: 0.33, h: 0.935 },
  // opens in the top left corner, not always at the same spot: the whole window is shown
  ubisoft: { x: 0.02, y: 0, w: 0.8, h: 0.79 },
  ea: { x: 0.35, y: 0.08, w: 0.3, h: 0.84 },
};
export const signInView = (launcher: string): View => signIns[launcher] ?? wholeScreen;

/** The middle of the first field in there, on the machine's screen. The others don't always open at the same spot. */
const firstFields: Record<string, { x: number; y: number }> = { steam: { x: 0.437, y: 0.425 }, epic: { x: 0.5, y: 0.278 } };
export const firstField = (launcher: string) => firstFields[launcher] ?? null;

const shape = (v: View) => (v.w * 16) / (v.h * 9);

/** The opening the picture is seen through: as large as the page allows, in the shape of the part that is shown. */
export function frameStyle(v: View): CSSProperties {
  const ratio = shape(v);
  const most = v === wholeScreen ? 1120 : ratio < 1 ? 480 : 860;
  return { aspectRatio: ratio, width: `min(calc(100vw - 32px), ${most}px, calc((100svh - 214px) * ${ratio.toFixed(4)}))` };
}

/** The picture behind that opening, enlarged and moved so that only this part shows. */
export const pictureStyle = (v: View): CSSProperties => ({ width: `${100 / v.w}%`, height: `${100 / v.h}%`, left: `${(-v.x / v.w) * 100}%`, top: `${(-v.y / v.h) * 100}%`, maxWidth: "none" });

const shell = "absolute left-1/2 flex w-fit min-w-[min(420px,calc(100vw-32px))] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl bg-[#000C1D] text-white shadow-2xl outline outline-1 -outline-offset-1 outline-white/25";
export const storeShell = `${shell} top-1/2 -translate-y-1/2`;
/** Right at the top: every store has its fields in the upper half, and the keyboard covers the rest. */
export const storeShellUp = `${shell} top-2`;

export const mainButton = "flex h-9 items-center justify-center gap-1.5 rounded-md bg-brand px-4 text-xs font-bold text-white shadow-glow transition-transform hover:-translate-y-0.5 disabled:opacity-60";
export const otherButton = "flex h-9 items-center justify-center rounded-md px-4 text-xs font-medium text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-white/20 hover:text-white disabled:opacity-60";

const Spinner = ({ className = "size-8" }: { className?: string }) => <span aria-hidden className={`shrink-0 animate-spin rounded-full border-2 border-brand border-t-transparent ${className}`} />;

/** Top of the window: whose window it is, and the way out. */
export function StoreBar({ launcher, whole, onWhole, keys, onKeys, reloading = false, onReload, onClose }: { launcher: { id: string; name: string }; whole?: boolean; onWhole?: () => void; /** the keyboard on the screen is open */ keys?: boolean; onKeys?: () => void; /** asked for, and not answered yet */ reloading?: boolean; onReload?: () => void; onClose: () => void }) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-white/10 bg-white/[0.04] pr-2 pl-4">
      <LauncherMark id={launcher.id} className="size-[18px] text-white" />
      <h2 id="store-window" className="min-w-0 flex-1 truncate text-[13px] font-medium">
        {launcher.name}
      </h2>
      {onReload && (
        // not `disabled`: that would take it away from under a controller while it waits for the answer
        <button type="button" onClick={() => !reloading && onReload()} aria-disabled={reloading} title="Load the sign-in again" aria-label="Load the sign-in again" className="flex size-7 items-center justify-center rounded text-[#9BA6B5] hover:bg-white/10 hover:text-white aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent">
          <svg viewBox="0 0 16 16" className={`size-3.5 ${reloading ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M13.6 8a5.6 5.6 0 1 1-1.7-4M13.8 1.8v3h-3" />
          </svg>
        </button>
      )}
      {onKeys && (
        <button type="button" onClick={onKeys} aria-pressed={keys} title={keys ? "Hide the keyboard" : "Keyboard on the screen"} aria-label={keys ? "Hide the keyboard" : "Keyboard on the screen"} className={`flex size-7 items-center justify-center rounded hover:bg-white/10 hover:text-white ${keys ? "text-brand" : "text-[#9BA6B5]"}`}>
          <svg viewBox="0 0 18 16" className="h-4 w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="1.5" y="3" width="15" height="10" rx="2" />
            <path d="M4.5 6h.01M7.5 6h.01M10.5 6h.01M13.5 6h.01M4.5 8h.01M13.5 8h.01M6.5 10.2h5" />
          </svg>
        </button>
      )}
      {onWhole && (
        <button type="button" onClick={onWhole} aria-pressed={whole} title={whole ? "Show only the sign-in" : "Show the whole screen"} aria-label={whole ? "Show only the sign-in" : "Show the whole screen"} className="flex size-7 items-center justify-center rounded text-[#9BA6B5] hover:bg-white/10 hover:text-white">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={whole ? "M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" : "M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4"} />
          </svg>
        </button>
      )}
      <button type="button" onClick={onClose} title="Close" aria-label={`Close the ${launcher.name} window`} className="flex size-7 items-center justify-center rounded text-[#9BA6B5] hover:bg-[#ED0C0C] hover:text-white">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
          <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
    </header>
  );
}

export type StoreStep = 0 | 1 | 2 | 3;
const steps = ["Sign in", "Check", "Start"];

/** Bottom of the window: how far it is, and that nothing is counted yet. `at` 3 = all done. */
export function StoreFoot({ at, note }: { at: StoreStep; note: string }) {
  return (
    <footer className="flex shrink-0 flex-col gap-2 border-t border-white/10 px-4 py-3">
      <ol className="flex items-center gap-2 text-[11px]">
        {steps.map((label, i) => (
          <li key={label} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-1.5 ${i < at ? "text-brand" : i === at ? "text-white" : "text-[#777]"}`}>
            {i > 0 && <span aria-hidden className={`mr-0.5 h-px w-5 ${i <= at ? "bg-brand" : "bg-white/20"}`} />}
            <span className="flex size-4 items-center justify-center rounded-full text-[9px] outline outline-1 -outline-offset-1 outline-current">{i < at ? "✓" : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <p className="w-0 min-w-full text-[11px] leading-4 text-[#9BA6B5]">{note}</p>
    </footer>
  );
}

/** A calm middle of the window while something is happening. */
export function StoreBusy({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div role="status" className="flex min-h-[300px] w-[min(420px,calc(100vw-32px))] flex-col items-center justify-center gap-3 px-8 py-10 text-center">
      <Spinner />
      <p className="text-base">{title}</p>
      {body && <p className="text-xs leading-5 text-[#9BA6B5]">{body}</p>}
      {children}
    </div>
  );
}

/** The store's answer when the game can't start, with what the player can do about it. */
export function StoreAnswer({ title, body, children, tone = "calm" }: { title: string; body: string; children?: ReactNode; tone?: "calm" | "no" }) {
  return (
    <div role="alert" className="flex min-h-[300px] w-[min(420px,calc(100vw-32px))] flex-col items-center justify-center gap-3 px-8 py-10 text-center">
      <span aria-hidden className={`flex size-11 items-center justify-center rounded-full text-lg outline outline-1 -outline-offset-1 ${tone === "no" ? "bg-[#facc15]/10 text-[#facc15] outline-[#facc15]/40" : "bg-white/5 text-[#D0D0D0] outline-white/20"}`}>
        {tone === "no" ? "!" : "i"}
      </span>
      <p className="text-base">{title}</p>
      <p className="text-xs leading-5 text-[#D0D0D0]">{body}</p>
      {children && <div className="mt-2 flex w-full flex-col gap-2">{children}</div>}
    </div>
  );
}

/** Opens the store's own page in the player's browser: they pay there, never on our machine. */
export function BuyLink({ title, store, url }: { title: string; store: string; url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className={mainButton}>
      <span className="truncate">Buy {title}</span>
      <span className="shrink-0 font-medium opacity-80">on {store} ↗</span>
    </a>
  );
}

/** Over the picture: what the store is doing, without hiding it. */
export function StoreNote({ children, done }: { children: ReactNode; done?: boolean }) {
  return (
    <div role="status" className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center transition-colors duration-500 ${done ? "bg-[#000C1D]/95" : "bg-black/65"}`}>
      {done ? (
        <svg viewBox="0 0 24 24" className="size-12 rounded-full bg-brand/15 p-2.5 text-brand" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.6 4.6L19 7.6" />
        </svg>
      ) : (
        <Spinner />
      )}
      <div className="text-sm">{children}</div>
    </div>
  );
}
