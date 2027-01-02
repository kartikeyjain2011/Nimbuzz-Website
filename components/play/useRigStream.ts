"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ApiError, apiEnabled, useApi, type LaunchView, type RigSession } from "@/lib/api";
import type { PictureChoice } from "@/lib/stream/pictureControl";
import { startState, StreamPlayer } from "@/lib/stream/player";
import { padOwner } from "@/lib/controller/owner";
import { preferredPicture } from "@/lib/stream/preferences";
import type { Hand } from "./useControllerInStream";

export type RigStatus = "demo" | "booting" | "connecting" | "streaming" | "reconnecting" | "failed" | "ended";

type Options = {
  sessionId: string | undefined;
  videoRef: RefObject<HTMLVideoElement | null>;
  /** Keys the page keeps instead of sending them to the game. */
  keepKey: (e: KeyboardEvent) => boolean;
  /** May a click give the mouse to the game? */
  lockMouse: () => boolean;
  onNotice: (message: string) => void;
};

const POLL_MS = 1000;
/** The API ends a session whose page stops checking in, so a closed tab doesn't keep the machine or use up hours. */
const CHECK_IN_MS = 10_000;
/** How often a stream asks for its part of the internet line, in case others here use it too. */
const LINK_MS = 2_000;
/** How often the page asks how opening the game is going; much less once it runs. */
const LAUNCH_MS = 1_000;
const RUNNING_MS = 15_000;
const phases = { connecting: "connecting", playing: "streaming", reconnecting: "reconnecting", failed: "failed", ended: "ended" } as const;

/**
 * A play session, from the Nimbus API to the picture on screen:
 *   GET /v1/sessions/:id until "running" → StreamPlayer connects to the rig with `session.stream`.
 */
export function useRigStream({ sessionId, videoRef, keepKey, lockMouse, onNotice }: Options) {
  const api = useApi();
  const live = apiEnabled && !!sessionId;
  const [session, setSession] = useState<RigSession | null>(null);
  const [view, setView] = useState(startState);
  const player = useRef<StreamPlayer | null>(null);
  const locked = useRef(true);
  const events = useRef({ keepKey, lockMouse, onNotice });
  useEffect(() => {
    events.current = { keepKey, lockMouse, onNotice };
  });

  const load = useCallback(async () => {
    const s = await api<RigSession>(`/sessions/${sessionId}`);
    locked.current = !!s.pictureLocked;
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
      picture: () => preferredPicture(locked.current),
      keepKey: (e) => events.current.keepKey(e),
      lockMouse: () => events.current.lockMouse(),
      pads: () => padOwner() === "game",
      onChange: (next) => {
        setView(next);
        // the rig is about to close the session itself; the API still has to give the machine back
        if (next.phase === "ended" && next.game?.state === "over") void api(`/sessions/${sessionId}/end`, { method: "POST", body: { reason: "game_not_started" } }).catch(() => {});
        if (next.room === "exited") void api(`/sessions/${sessionId}/end`, { method: "POST" }).catch(() => {});
      },
      onNotice: (m) => events.current.onNotice(m),
    });
    player.current = p;
    return () => {
      p.close();
      player.current = null;
    };
  }, [api, live, up, sessionId, load, videoRef]);

  // 3. check in: the first picture starts the clock, later ones keep the session, and the answer says when it's over.
  // `stream` is what really arrived since the last one: fps, bitrate, loss, ping
  const playing = view.phase === "playing";
  const watching = live && up && view.phase !== "ended" && view.phase !== "failed";
  useEffect(() => {
    if (!watching) return;
    let stop = false;
    const checkIn = () =>
      api<{ status: RigSession["status"] }>(`/sessions/${sessionId}/heartbeat`, { method: "POST", body: { playing, stream: (playing && player.current?.takeQuality()) || undefined } })
        .then((s) => {
          if (stop || s.status === "running") return;
          player.current?.close();
          return load();
        })
        .catch(() => {}); // one missed check-in doesn't matter
    void checkIn();
    const timer = setInterval(checkIn, CHECK_IN_MS);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [api, watching, playing, sessionId, load]);

  // the API sees every stream on this internet line and divides it; without an answer the stream's own control carries on
  useEffect(() => {
    if (!live || !up || !playing) return;
    let busy = false;
    let missed = 0;
    const timer = setInterval(() => {
      const body = busy ? null : player.current?.takeLink();
      if (!body) return;
      busy = true;
      api<{ share: { capKbps: number; version: number } | null }>(`/sessions/${sessionId}/link`, { method: "POST", body })
        .then(({ share }) => {
          missed = 0;
          player.current?.shareLine(share);
        })
        .catch(() => ++missed === 5 && player.current?.shareLine(null))
        .finally(() => (busy = false));
    }, LINK_MS);
    return () => clearInterval(timer);
  }, [api, live, up, playing, sessionId]);

  // 4. the game: the machine opens it by itself, and says how that goes
  const launch = session?.launch ?? null;
  const settled = launch?.state === "running";
  useEffect(() => {
    if (!playing || !launch) return;
    const timer = setInterval(() => void load().catch(() => {}), settled ? RUNNING_MS : LAUNCH_MS);
    return () => clearInterval(timer);
    // `launch` itself is new after every answer; what matters is whether there is one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, !launch, settled, load]);

  // the picture can stop before the API has said why: ask right away, and until it does
  const stopped = view.phase === "ended" || view.phase === "failed";
  useEffect(() => {
    if (!live || !stopped || over) return;
    let left = 14;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const ask = async () => {
      await load().catch(() => {});
      if (!stop && --left > 0) timer = setTimeout(ask, 500);
    };
    timer = setTimeout(ask, 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [live, stopped, over, load]);

  // one game per session: say so when another one was stopped
  const blocked = launch?.blocked ?? 0;
  useEffect(() => {
    if (blocked) onNotice(`${launch?.blockedTitle ?? "Another game"} was stopped. Only the game you picked can run in this session.`);
    // only when there is a new one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocked]);

  const relaunch = useCallback(async () => {
    const next = await api<LaunchView | null>(`/sessions/${sessionId}/launch`, { method: "POST" }).catch(() => null);
    if (next) setSession((s) => s && { ...s, launch: next });
  }, [api, sessionId]);

  /** Loads the store's sign-in again on the machine. Null = it is on its way, otherwise why not (see notReloaded). */
  const reloadStore = useCallback(
    () =>
      api<LaunchView>(`/sessions/${sessionId}/reload-store`, { method: "POST" }).then(
        (next) => {
          setSession((s) => s && { ...s, launch: next });
          return null;
        },
        (e: unknown) => String((e instanceof ApiError && e.body.code) || "FAILED"),
      ),
    [api, sessionId],
  );

  const setPicture = useCallback((choice: Partial<PictureChoice>) => player.current?.setPicture(choice), []);
  const answerOffer = useCallback((yes: boolean) => player.current?.answerOffer(yes), []);
  const playSound = useCallback(() => void player.current?.playSound(), []);
  const release = useCallback(() => player.current?.release(), []);
  const capture = useCallback(() => player.current?.capture(), []);
  const hand = useMemo<Hand>(() => ({ point: (x, y) => player.current?.hand.point(x, y), press: (down) => player.current?.hand.press(down), wheel: (by) => player.current?.hand.wheel(by), tap: (code, shift) => player.current?.hand.tap(code, shift) }), []);

  const end = useCallback(async () => {
    player.current?.close();
    if (live) await api(`/sessions/${sessionId}/end`, { method: "POST" }).catch(() => {});
    setView({ ...startState, phase: "ended" });
  }, [api, live, sessionId]);

  const finished = view.phase === "failed" || view.phase === "ended";
  const status: RigStatus = !live ? "demo" : finished ? phases[view.phase] : session?.status === "failed" ? "failed" : session?.status === "ended" ? "ended" : up ? phases[view.phase] : "booting";
  const detail = session?.status === "failed" ? (session.failReason ?? "The rig failed to start") : view.message;

  return { live, session, launch, status, detail, view, setPicture, answerOffer, playSound, release, capture, hand, relaunch, reloadStore, end };
}
