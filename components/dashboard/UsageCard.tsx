"use client";

import Link from "next/link";
import { EndOtherSession } from "../play/EndSession";
import { clock, hm, useUsage } from "../useUsage";

/** Sidebar card: gaming hours left this month, a progress bar, the reset date, and the live session timer. */
export function UsageCard() {
  const u = useUsage();
  if (!u || !u.limitSeconds) return null;

  const pctLeft = Math.max(0, Math.min(100, (u.liveRemaining / u.limitSeconds) * 100));
  const low = u.liveRemaining < 5 * 3600;
  const out = u.liveRemaining <= 0;
  const resets = new Date(u.resetsAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const live = u.active?.status === "running" ? u.active : null;

  return (
    <div className="relative overflow-hidden rounded-3xl bg-[rgba(0,12,29,0.8)] px-5 pt-5 pb-5 outline-2 -outline-offset-2 outline-white/40">
      <span aria-hidden className="absolute -top-24 -right-36 size-52 rounded-full bg-[linear-gradient(135deg,rgba(22,163,74,0.8)_25%,rgba(17,78,53,0.8)_93%)] opacity-70 blur-[44px]" />
      <div className="relative flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] tracking-[0.2em] text-[#9a9a9a] uppercase">Gaming hours</p>
          {u.connected && <span title="Live" className="size-1.5 animate-pulse rounded-full bg-brand" />}
        </div>
        <p className="text-white">
          <span className={`text-2xl font-bold tabular-nums ${out ? "text-[#ff6b6b]" : low ? "text-[#facc15]" : ""}`}>{hm(u.liveRemaining)}</span>
          <span className="text-xs text-[#9a9a9a]"> left of {Math.round(u.limitSeconds / 3600)}h</span>
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round(pctLeft)} aria-valuemin={0} aria-valuemax={100} aria-label="Gaming hours left this month">
          <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${out ? "bg-[#ED0C0C]" : low ? "bg-[#facc15]" : "bg-brand"}`} style={{ width: `${pctLeft}%` }} />
        </div>
        <p className="text-[10px] text-[#9a9a9a]">
          {hm(u.liveUsed)} played this month · resets {resets}
        </p>
        {live && (
          <Link href={`/play/${live.game.slug}/stream?session=${live.sessionId}`} className="mt-1 flex items-center justify-between gap-2 rounded-md bg-brand/15 px-2.5 py-2 text-[11px] text-white outline outline-1 -outline-offset-1 outline-brand/50">
            <span className="truncate">
              <span className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-brand align-middle" />
              {live.game.title}
            </span>
            <span className="font-mono tabular-nums">{clock(u.liveElapsed)}</span>
          </Link>
        )}
        {live && <EndOtherSession sessionId={live.sessionId} title={live.game.title} paid={!!live.runningAt} className="h-8 w-full text-[11px]" />}
        {out && <p className="text-[10px] text-[#ff8a8a]">You&apos;ve used this month&apos;s hours. Play resumes on {resets}.</p>}
      </div>
    </div>
  );
}
