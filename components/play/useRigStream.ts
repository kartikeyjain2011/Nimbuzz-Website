"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { apiEnabled, useApi, type RigSession } from "@/lib/api";
import type { PictureChoice } from "@/lib/stream/pictureControl";
import { startState, StreamPlayer } from "@/lib/stream/player";
import { preferredPicture } from "@/lib/stream/preferences";

export type RigStatus = "demo" | "booting" | "connecting" | "streaming" | "reconnecting" | "failed" | "ended";

type Options = {
  sessionId: string | undefined;
  videoRef: RefObject<HTMLVideoElement | null>;
  /** Keys the page keeps instead of sending them to the game. */
  keepKey: (e: KeyboardEvent) => boolean;
  onNotice: (message: string) => void;
};

const POLL_MS = 3000;
const phases = { connecting: "connecting", playing: "streaming", reconnecting: "reconnecting", failed: "failed", ended: "ended" } as const;

/**
 * A play session, from the Nimbus API to the picture on screen:
 *   GET /v1/sessions/:id until "running" → StreamPlayer connects to the rig with `session.stream`.
 */
export function useRigStream({ sessionId, videoRef, keepKey, onNotice }: Options) {
  const api = useApi();
  const live = apiEnabled && !!sessionId;
  const [session, setSession] = useState<RigSession | null>(null);
  const [view, setView] = useState(startState);
  const player = useRef<StreamPlayer | null>(null);
  const events = useRef({ keepKey, onNotice });
  useEffect(() => {
    events.current = { keepKey, onNotice };
  });

  const load = useCallback(async () => {
    const s = await api<RigSession>(`/sessions/${sessionId}`);
    setSession(s);
    return s;
  }, [api, sessionId]);

  // 1. poll until the rig is up
  const up = session?.status === "running";
  const over = session?.status === "failed" || session?.status === "ended";
  useEffect(() => {
    if (!live || up || over) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stop) return;
      await load().catch((e: Error) => !stop && setView((v) => ({ ...v, message: e.message })));
      if (!stop) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [live, up, over, load]);

  // 2. play
  useEffect(() => {
    const video = videoRef.current;
    if (!live || !up || !video) return;
    const p = new StreamPlayer({
      sessionId,
      video,
      // a pass is short-lived and works once, so every attempt gets a new one
      stream: async () => {
        const s = await load();
        return s.status === "running" ? s.stream : null;
      },
      picture: preferredPicture,
      keepKey: (e) => events.current.keepKey(e),
      onChange: (next) => {
        setView(next);
        // the rig is about to close the session itself; the API still has to give the machine back
        if (next.phase === "ended" && next.game?.state === "over") void api(`/sessions/${sessionId}/end`, { method: "POST", body: { reason: "game_not_started" } }).catch(() => {});
      },
      onNotice: (m) => events.current.onNotice(m),
    });
    player.current = p;
    return () => {
      p.close();
      player.current = null;
    };
  }, [api, live, up, sessionId, load, videoRef]);

  const setPicture = useCallback((choice: Partial<PictureChoice>) => player.current?.setPicture(choice), []);
  const playSound = useCallback(() => void player.current?.playSound(), []);
  const release = useCallback(() => player.current?.release(), []);

  const end = useCallback(async () => {
    player.current?.close();
    if (live) await api(`/sessions/${sessionId}/end`, { method: "POST" }).catch(() => {});
    setView({ ...startState, phase: "ended" });
  }, [api, live, sessionId]);

  const finished = view.phase === "failed" || view.phase === "ended";
  const status: RigStatus = !live ? "demo" : finished ? phases[view.phase] : session?.status === "failed" ? "failed" : session?.status === "ended" ? "ended" : up ? phases[view.phase] : "booting";
  const detail = session?.status === "failed" ? (session.failReason ?? "The rig failed to start") : view.message;

  return { live, session, status, detail, view, setPicture, playSound, release, end };
}
