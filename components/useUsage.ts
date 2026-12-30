"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { apiEnabled } from "@/lib/api";

export type Usage = {
  plan: string | null;
  /** "trial" while a ₹99 trial session runs — limit is the trial minutes, not monthly hours */
  kind?: "plan" | "trial";
  lastEndReason?: string | null;
  lastWasTrial?: boolean;
  limitSeconds: number;
  usedSeconds: number;
  remainingSeconds: number;
  periodStart: string;
  resetsAt: string;
  active: null | { sessionId: string; game: { slug: string; title: string }; status: "starting" | "running"; runningAt: string | null; elapsedSeconds: number };
  serverTime: string;
};

export type LiveUsage = Usage & {
  /** ticking locally every second between server pushes */
  liveRemaining: number;
  liveUsed: number;
  liveElapsed: number;
  connected: boolean;
};

/**
 * Gaming hours, live: subscribes to /api/usage/stream (server-sent events pushed on every session change and every
 * 15s) and ticks the clock locally each second while a session is running. Falls back to polling if SSE fails.
 */
export function useUsage(): LiveUsage | null {
  const { isSignedIn } = useAuth();
  const [snap, setSnap] = useState<{ u: Usage; at: number } | null>(null);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isSignedIn || !apiEnabled) return;
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | undefined;
    let failures = 0;
    const take = (u: Usage) => setSnap({ u, at: Date.now() });

    const startPolling = () => {
      if (poll) return;
      const load = () =>
        fetch("/api/usage", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((u: Usage | null) => u && take(u))
          .catch(() => {});
      void load();
      poll = setInterval(load, 30_000);
    };

    es = new EventSource("/api/usage/stream");
    es.onopen = () => {
      failures = 0;
      setConnected(true);
    };
    es.onmessage = (ev) => {
      try {
        take(JSON.parse(ev.data) as Usage);
      } catch {}
    };
    es.onerror = () => {
      setConnected(false);
      // EventSource retries by itself; after repeated failures (e.g. a proxy that buffers SSE) poll instead
      if (++failures >= 3) {
        es?.close();
        startPolling();
      }
    };
    return () => {
      es?.close();
      clearInterval(poll);
    };
  }, [isSignedIn]);

  // nothing is counted before the store has started the game (no runningAt yet), so nothing ticks
  const running = snap?.u.active?.status === "running" && !!snap.u.active.runningAt;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (!snap) return null;
  const drift = running ? Math.max(0, Math.floor((now - snap.at) / 1000)) : 0;
  return {
    ...snap.u,
    liveRemaining: Math.max(0, snap.u.remainingSeconds - drift),
    liveUsed: Math.min(snap.u.limitSeconds, snap.u.usedSeconds + drift),
    liveElapsed: (snap.u.active?.elapsedSeconds ?? 0) + drift,
    connected,
  };
}

/** 3725 → "1h 2m"; under an hour → "42m"; under a minute → "35s" */
export const hm = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${Math.max(0, Math.floor(s))}s`;
};

/** 3725 → "01:02:05" */
export const clock = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map((n) => String(n).padStart(2, "0")).join(":");
