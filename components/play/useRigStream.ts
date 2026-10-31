"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { apiEnabled, useApi, type RigSession } from "@/lib/api";

export type RigStatus = "demo" | "booting" | "connecting" | "streaming" | "no-video" | "failed" | "ended";

type Signal =
  | { type: "offer" | "answer"; sdp: string }
  | { type: "candidate"; candidate: RTCIceCandidateInit }
  | { type: "ice-servers"; iceServers: RTCIceServer[] }
  | { type: "error"; message: string };

const POLL_MS = 3000;

/**
 * Session lifecycle against the Nimbus API, then WebRTC to the rig's agent:
 *   GET /v1/sessions/:id until "running" → WebSocket(url | signalingUrl, ?token=…) →
 *   agent sends {type:"offer"} → we answer → video track lands in <video>.
 * Messages are JSON: offer / answer / candidate / ice-servers / error.
 */
export function useRigStream(sessionId: string | undefined, videoRef: RefObject<HTMLVideoElement | null>) {
  const api = useApi();
  const live = apiEnabled && !!sessionId;
  const [session, setSession] = useState<RigSession | null>(null);
  const [status, setStatus] = useState<RigStatus>(live ? "booting" : "demo");
  const [detail, setDetail] = useState<string>("");
  const ws = useRef<WebSocket | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const connected = useRef(false);

  // 1. poll the session until the rig is up
  useEffect(() => {
    if (!live) return;
    let stop = false;
    const tick = async () => {
      try {
        const s = await api<RigSession>(`/sessions/${sessionId}`);
        if (stop) return;
        setSession(s);
        if (s.status === "failed") {
          setStatus("failed");
          setDetail(s.failReason ?? "The rig failed to start");
          return;
        }
        if (s.status === "ended") return setStatus("ended");
        if (s.status === "running") return; // connect effect takes over
      } catch (e) {
        setDetail((e as Error).message);
      }
      if (!stop) setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [api, live, sessionId]);

  // 2. signaling + WebRTC once running
  useEffect(() => {
    if (!session?.stream || connected.current) return;
    connected.current = true;
    const { url, signalingUrl, token } = session.stream;
    const target = url ?? signalingUrl;
    setStatus("connecting");
    setDetail(new URL(target).host);

    const socket = new WebSocket(`${target}${target.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}&session=${session.id}`);
    ws.current = socket;
    const send = (m: unknown) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(m));

    const peer = (iceServers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]) => {
      if (pc.current) return pc.current;
      const p = new RTCPeerConnection({ iceServers });
      p.addTransceiver("video", { direction: "recvonly" });
      p.addTransceiver("audio", { direction: "recvonly" });
      p.onicecandidate = (e) => e.candidate && send({ type: "candidate", candidate: e.candidate.toJSON() });
      p.ontrack = (e) => {
        const v = videoRef.current;
        if (v && e.streams[0] && v.srcObject !== e.streams[0]) {
          v.srcObject = e.streams[0];
          void v.play().catch(() => {});
        }
        setStatus("streaming");
      };
      p.onconnectionstatechange = () => {
        if (p.connectionState === "failed") {
          setStatus("failed");
          setDetail("WebRTC connection failed");
        }
      };
      pc.current = p;
      return p;
    };

    const noVideo = setTimeout(() => setStatus((s) => (s === "connecting" ? "no-video" : s)), 20_000);

    socket.onopen = () => send({ type: "hello", session: session.id, token, resolution: session.resolution, fps: session.fps });
    socket.onerror = () => {
      setStatus("no-video");
      setDetail(`Couldn't reach the rig agent at ${new URL(target).host}`);
    };
    socket.onmessage = async (ev) => {
      let msg: Signal;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === "ice-servers") peer(msg.iceServers);
      else if (msg.type === "offer") {
        const p = peer();
        await p.setRemoteDescription({ type: "offer", sdp: msg.sdp });
        const answer = await p.createAnswer();
        await p.setLocalDescription(answer);
        send({ type: "answer", sdp: answer.sdp });
      } else if (msg.type === "candidate") await peer().addIceCandidate(msg.candidate).catch(() => {});
      else if (msg.type === "error") {
        setStatus("failed");
        setDetail(msg.message);
      }
    };

    return () => clearTimeout(noVideo);
  }, [session, videoRef]);

  // forward input (keyboard / mouse) to the agent — the agent decides what to do with it
  const sendInput = useCallback((event: Record<string, unknown>) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify({ type: "input", ...event }));
  }, []);

  const end = useCallback(async () => {
    ws.current?.close();
    pc.current?.close();
    if (live) await api(`/sessions/${sessionId}/end`, { method: "POST" }).catch(() => {});
    setStatus("ended");
  }, [api, live, sessionId]);

  return { live, session, status, detail, end, sendInput };
}
