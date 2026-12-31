"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { type ApiError, apiEnabled, useApi, type QueueEntry, type RigSession } from "@/lib/api";
import { sessionPicture } from "@/lib/stream/preferences";

type Opts = { slug: string; region: string; launcher?: string; streamHref: string; /** ₹99 trial pass → separate trial queue */ trial?: boolean; /** what to do with the new session; left out = go to its page */ onSession?: (id: string) => void };

export type QueueError = { message: string; code?: string; requiredPlan?: string; storeUrl?: string; session?: { id: string; game: { slug: string; title: string } } };
const reason = (e: unknown): QueueError => ({ ...((e as ApiError).body as Partial<QueueError> | undefined), message: (e as Error).message });

const POLL_MS = 3000;

const device = () => {
  const ua = navigator.userAgent;
  const kind = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "phone" : /SmartTV|Tizen|WebOS/i.test(ua) ? "tv" : "desktop";
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : "Linux";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : "Safari";
  return { name: `${os} · ${browser}`, kind, userAgent: ua.slice(0, 250) };
};

/** Real queue against the Nimbus API: join → poll → start session → go to the stream page. */
export function useLiveQueue({ slug, region, launcher, streamHref, trial, onSession }: Opts) {
  const api = useApi();
  const router = useRouter();
  const [entry, setEntry] = useState<QueueEntry | null>(null);
  const [error, setError] = useState<QueueError | null>(null);
  const [starting, setStarting] = useState(false);
  const joined = useRef(false);

  const join = useCallback(() => {
    api<QueueEntry>("/queue", { method: "POST", body: { game: slug, region, ...(launcher && { launcher }), ...(trial && { trial: true }) } })
      .then(setEntry)
      .catch((e: unknown) => setError(reason(e)));
  }, [api, slug, region, launcher, trial]);

  useEffect(() => {
    if (!apiEnabled || joined.current) return;
    joined.current = true;
    join();
  }, [join]);

  /** Back in line after a turn that ran out. */
  const joinAgain = useCallback(() => {
    setEntry(null);
    setError(null);
    join();
  }, [join]);

  useEffect(() => {
    // also while it's their turn: a turn that isn't taken runs out, and the page has to say so
    if (!entry || starting || (entry.status !== "waiting" && entry.status !== "ready")) return;
    const id = setInterval(() => {
      api<QueueEntry>(`/queue/${entry.id}`)
        .then(setEntry)
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, [api, entry, starting]);

  const start = useCallback(async () => {
    if (!entry) return;
    setStarting(true);
    try {
      const session = await api<RigSession>("/sessions", { method: "POST", body: { queueId: entry.id, launcher, ...sessionPicture(), device: device() } });
      if (onSession) onSession(session.id);
      else router.push(`${streamHref}?session=${session.id}${trial ? "&trial=1" : ""}`);
    } catch (e) {
      setError(reason(e));
      setStarting(false);
    }
  }, [api, entry, launcher, router, streamHref, trial, onSession]);

  const leave = useCallback(async () => {
    if (entry && (entry.status === "waiting" || entry.status === "ready")) await api(`/queue/${entry.id}`, { method: "DELETE" }).catch(() => {});
  }, [api, entry]);

  return { enabled: apiEnabled, entry, error, starting, start, leave, joinAgain };
}
