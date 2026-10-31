"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { dashIcon } from "@/lib/dashboard";
import { gameHref } from "@/lib/gameDetail";
import { Icon } from "../ui";

type Props = {
  title: string;
  /** Show "View game details" (hide it when already on the game page). */
  showDetails?: boolean;
  onWatchTrailer?: () => void;
  className?: string;
};

const item =
  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-[#D0D0D0] transition-colors hover:bg-white/5 hover:text-white focus-visible:bg-white/5 focus-visible:outline-none";

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

export function GameMenu({ title, showDetails = false, onWatchTrailer, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const href = gameHref(title);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const done = (msg: string) => {
    setOpen(false);
    setToast(msg);
  };

  const url = () => `${window.location.origin}${href}`;

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} on Nimbus`, text: `Stream ${title} in the cloud on Nimbus`, url: url() });
        setOpen(false);
        return;
      } catch {
        /* dismissed — fall back to copying */
      }
    }
    await navigator.clipboard.writeText(url());
    done("Link copied to clipboard");
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url());
    done("Link copied to clipboard");
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-8 items-center justify-center rounded-md bg-white/[0.03] text-[#D9D9D9] outline outline-1 -outline-offset-1 transition-colors hover:outline-white/40 ${open ? "outline-brand text-white" : "outline-white/10"}`}
      >
        <Icon name={dashIcon("akar-icons_more-horizontal")} className="size-4 rotate-90" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute bottom-[calc(100%+8px)] left-0 z-50 w-[210px] origin-bottom-left animate-[preview-in_220ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-xl bg-[#141414]/95 p-1.5 shadow-card outline outline-1 -outline-offset-1 outline-white/15 backdrop-blur-md"
        >
          {showDetails && (
            <Link role="menuitem" href={href} onClick={() => setOpen(false)} className={item}>
              {svg(
                <>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5M12 8h.01" />
                </>,
              )}
              View game details
            </Link>
          )}
          {onWatchTrailer && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onWatchTrailer();
              }}
              className={item}
            >
              {svg(<path d="M8 5.5v13l10-6.5z" />)}
              Watch trailer
            </button>
          )}
          <button type="button" role="menuitem" onClick={share} className={item}>
            {svg(
              <>
                <circle cx="18" cy="5" r="2.5" />
                <circle cx="6" cy="12" r="2.5" />
                <circle cx="18" cy="19" r="2.5" />
                <path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />
              </>,
            )}
            Share
          </button>
          <button type="button" role="menuitem" onClick={copy} className={item}>
            {svg(
              <>
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
              </>,
            )}
            Copy link
          </button>
          <Link role="menuitem" href="/dashboard/subscription" onClick={() => setOpen(false)} className={item}>
            {svg(
              <>
                <rect x="3" y="6" width="18" height="13" rx="2" />
                <path d="M3 10h18" />
              </>,
            )}
            View plans
          </Link>
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setHidden((h) => !h);
              done(hidden ? "We'll recommend this game again" : "Got it — we'll show this less often");
            }}
            className={item}
          >
            {svg(
              <>
                <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.2M6.1 6.9C3.8 8.6 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4.2-1.1" />
              </>,
            )}
            {hidden ? "Undo not interested" : "Not interested"}
          </button>
          <a
            role="menuitem"
            href={`mailto:support@playnimbuz.com?subject=${encodeURIComponent(`Problem with ${title}`)}&body=${encodeURIComponent(`Game: ${title}\nPage: ${typeof window !== "undefined" ? url() : href}\n\nWhat happened?\n`)}`}
            onClick={() => setOpen(false)}
            className={`${item} text-[#ff8a8a] hover:text-[#ff8a8a]`}
          >
            {svg(
              <>
                <path d="M4 21V4h11l-1 4h6v9h-9l1-4H4" />
              </>,
            )}
            Report a problem
          </a>
        </div>
      )}

      {toast && (
        <span role="status" className="absolute bottom-[calc(100%+8px)] left-0 z-50 animate-[fade-in_250ms_both] whitespace-nowrap rounded-md bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white shadow-glow">
          ✓ {toast}
        </span>
      )}
    </div>
  );
}
