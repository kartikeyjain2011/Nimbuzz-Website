"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { apiEnabled } from "@/lib/api";
import type { LauncherOption } from "@/lib/gameCatalog";
import { stores } from "@/lib/gameDetail";
import { LauncherMark } from "../Games";
import { PlayWindow } from "../play/PlayWindow";

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-1.5 pr-6">
      <h2 id="launch-title" className="text-xl leading-tight text-white">
        {title}
      </h2>
      <p className="text-sm text-[#888]">{subtitle}</p>
    </div>
  );
}

type LaunchModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  logo?: string;
  poster?: string;
  backdrop?: string;
  playHref?: string;
  /** what the game is installed with. Empty = it can't be played now; left out = there is no library to ask (demo) */
  launchers?: LauncherOption[];
  /** why it can't be played now */
  problem?: string;
};

export function LaunchModal({ open, onClose, title, logo, poster, backdrop, playHref, launchers, problem }: LaunchModalProps) {
  const router = useRouter();
  const [picked, setPicked] = useState<LauncherOption | null>(null);
  const slug = playHref?.match(/^\/play\/([^/?]+)/)?.[1];
  const options: LauncherOption[] = launchers ?? stores.map((s) => ({ id: s.name.toLowerCase(), name: s.name, needs: [] }));

  // one store: Play goes straight to its window
  const store = picked ?? (options.length === 1 ? options[0] : null);
  const inWindow = open && !!store && apiEnabled && !!slug;

  useEffect(() => {
    // Esc belongs to the store's window while that is open
    if (!open || inWindow) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, inWindow, onClose]);

  const close = useCallback(() => {
    setPicked(null);
    onClose();
  }, [onClose]);

  if (!open) return null;
  if (inWindow) return <PlayWindow game={{ slug, title, logo, backdrop: backdrop ?? poster ?? "/dasboard-images/tlou-queue.jpg" }} store={store} onClose={close} />;

  /** Without an API there is nothing to ask: the demo pages show how it looks. */
  const pick = (o: LauncherOption) => {
    if (apiEnabled && slug) return setPicked(o);
    close();
    if (playHref) router.push(`${playHref}${playHref.includes("?") ? "&" : "?"}${new URLSearchParams({ launcher: o.id })}`);
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="launch-title">
      <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 animate-[fade-in_300ms_ease-out_both] bg-black/70 backdrop-blur-sm" />

      <div className="relative flex w-full max-w-[400px] animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] flex-col overflow-hidden rounded-3xl bg-[#000C1D] px-6 pt-8 pb-6 outline-2 -outline-offset-2 outline-white/40">
        <span aria-hidden className="pointer-events-none absolute -top-24 -right-32 size-52 animate-[glow-drift_8s_ease-in-out_infinite] rounded-full bg-[linear-gradient(135deg,rgba(22,163,74,0.8)_25%,rgba(17,78,53,0.8)_93%)] blur-[44px]" />
        <span aria-hidden className="pointer-events-none absolute -top-40 -right-56 h-[300px] w-[400px] rotate-[156deg] rounded-full bg-[linear-gradient(135deg,rgba(22,163,74,0.5)_25%,rgba(17,78,53,0.5)_93%)] blur-[44px]" />

        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-4 right-4 z-10 flex size-[19px] items-center justify-center rounded-full bg-[#ED0C0C] text-white transition-transform duration-300 hover:rotate-90 hover:scale-110"
        >
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>

        <div className="relative flex flex-col gap-4">
          {!options.length ? (
            <div className="flex animate-[fade-in_400ms_ease-out_both] items-start gap-4">
              {poster && (
                <span className="relative aspect-[166/259] w-[72px] shrink-0 overflow-hidden rounded-lg outline outline-1 -outline-offset-1 outline-white/60">
                  <Image src={poster} alt="" fill sizes="72px" className="object-cover" />
                </span>
              )}
              <div className="flex flex-col gap-4">
                <Heading title={`${title} can't be played here`} subtitle={problem ?? "It is installed, but it can't be started yet."} />
                <Link href="/dashboard/games" onClick={close} className="flex h-8 w-fit items-center justify-center rounded-md bg-brand px-4 text-xs font-bold text-white shadow-glow">
                  See games you can play
                </Link>
              </div>
            </div>
          ) : (
            <div key="choose" className="flex animate-[fade-in_400ms_ease-out_both] flex-col gap-3">
              <Heading title="Launch from" subtitle={`Pick the store where you own ${title}. Its sign-in opens in a small window.`} />
              <div className="flex flex-wrap gap-3">
                {options.map((o, i) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => pick(o)}
                    style={{ animationDelay: `${120 + i * 80}ms` }}
                    className="flex h-8 min-w-[150px] flex-1 animate-[fade-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] items-center justify-center gap-1.5 rounded-md bg-white/[0.03] px-3.5 text-[13px] font-medium text-white outline outline-1 -outline-offset-1 outline-white/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand/15 hover:outline-brand"
                  >
                    <LauncherMark id={o.id} />
                    Launch via {o.name}
                  </button>
                ))}
              </div>
              <p className="text-xs font-light text-[#888]">
                Note: You must own {title} on the launcher you choose, and you sign in with your own account.
                {options.length === 1 && options[0].needs.length > 0 && ` It also asks for ${options[0].needs.join(" and ")}.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
