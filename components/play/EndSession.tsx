"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApi } from "@/lib/api";

type Props = {
  title: string;
  /** ends it; the button shows that it is working on it until this is done */
  onEnd: () => Promise<unknown>;
  className?: string;
  label?: string;
  /** e.g. to give the player their mouse back before the question */
  onAsk?: () => void;
  /** nothing can be lost yet, so it ends without a question */
  sure?: boolean;
};

const red = "flex items-center justify-center gap-1.5 rounded-md bg-[#ED0C0C] font-bold text-white transition-colors hover:bg-[#ff2a2a] disabled:opacity-70";

/** "End session", with one question first, because a game that isn't saved is lost. */
export function EndSession({ title, onEnd, className = "h-8 px-3 text-xs", label = "End session", onAsk, sure = false }: Props) {
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keep = useRef<HTMLButtonElement>(null);

  const end = async () => {
    setEnding(true);
    setError(null);
    try {
      await onEnd();
      setAsking(false);
    } catch {
      setError("That didn't work. Please try again.");
      setAsking(true);
    } finally {
      setEnding(false);
    }
  };

  useEffect(() => {
    if (!asking) return;
    keep.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAsking(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [asking]);

  return (
    <>
      <button
        type="button"
        disabled={ending}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onAsk?.();
          if (sure) void end();
          else setAsking(true);
        }}
        className={`${red} ${className}`}
      >
        <svg viewBox="0 0 16 16" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M8 1.5v6M4.2 3.8a5.5 5.5 0 1 0 7.6 0" />
        </svg>
        {ending && !asking ? "Ending…" : label}
      </button>
      {asking &&
        createPortal(
          <div role="alertdialog" aria-modal="true" aria-labelledby="end-title" aria-describedby="end-text" className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
            <div className="w-full max-w-[360px] animate-[preview-in_250ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-2xl bg-[#000C1D] p-6 text-center text-white outline outline-1 -outline-offset-1 outline-white/25">
              <h2 id="end-title" className="text-lg">End your session?</h2>
              <p id="end-text" className="mt-2 text-sm leading-6 text-[#D0D0D0]">
                {title} closes and your store account is signed out. Save your game first: what isn&apos;t saved is lost.
              </p>
              {error && <p role="alert" className="mt-2 text-xs text-[#ff8a8a]">{error}</p>}
              <div className="mt-5 flex gap-2">
                <button ref={keep} type="button" disabled={ending} onClick={() => setAsking(false)} className="h-10 flex-1 rounded-md text-sm font-medium text-white outline outline-1 -outline-offset-1 outline-white/25 hover:outline-white/60 disabled:opacity-60">
                  Keep playing
                </button>
                <button type="button" disabled={ending} onClick={() => void end()} className={`${red} h-10 flex-1 text-sm`}>
                  {ending ? "Ending…" : "End session"}
                </button>
              </div>
            </div>
          </div>,
          document.fullscreenElement ?? document.body,
        )}
    </>
  );
}

/** The same for a session that isn't on this page, e.g. in the side bar. */
export function EndOtherSession({ sessionId, title, paid, className }: { sessionId: string; title: string; paid: boolean; className?: string }) {
  const api = useApi();
  return <EndSession title={title} sure={!paid} className={className} onEnd={() => api(`/sessions/${sessionId}/end`, { method: "POST" })} />;
}
