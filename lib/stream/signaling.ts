/**
 * How the browser and the rig agree on a connection. The rig always makes the offer.
 *
 * Two routes, chosen by what the API returns for the session:
 *   direct   `stream.url`           straight to the rig's own endpoint (wss://ip-….stream.playnimbuz.com:8443/ws)
 *   shared   `stream.signalingUrl`  the signaling server, which passes messages between browser and rig
 *
 * Only these few messages use the socket. Picture, sound and input go straight to the rig over WebRTC.
 */

export type StreamDescriptor = {
  url: string | null;
  signalingUrl: string;
  token: string;
  iceServers?: RTCIceServer[];
  iceTransportPolicy?: RTCIceTransportPolicy;
};

export type SignalingEvents = {
  offer: (sdp: string) => void;
  /** null = the rig has sent all its candidates */
  candidate: (candidate: RTCIceCandidateInit | null) => void;
  /** The session is over; don't reconnect. */
  ended: (reason: string) => void;
  /** Can't play with this connection. `retry` = a new attempt may work. */
  error: (message: string, retry: boolean) => void;
  /** The socket dropped without us closing it. */
  dropped: (message: string) => void;
};

export type Signaling = {
  open: () => Promise<void>;
  answer: (sdp: string) => void;
  candidate: (candidate: RTCIceCandidate | null) => void;
  close: () => void;
};

type Join = { sessionId: string; videoCodecs: string[]; hdr: boolean };
type Json = Record<string, unknown>;

const HEARTBEAT_MS = 5000;

const text = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);

function closeMessage(code: number, reason: string) {
  switch (code) {
    case 4001:
      return "Your session pass was not accepted. Start the game again.";
    case 4003:
      return "This session belongs to another account.";
    case 4004:
      return "This session is no longer available.";
    case 4029:
      return "Too many connection attempts. Wait a moment and try again.";
    case 4503:
      return "The streaming service is restarting. Try again shortly.";
    default:
      return reason || "The connection to your rig was closed.";
  }
}

/** The socket itself: open once, parse JSON, and report a drop only when it wasn't our doing. */
function connect(url: string, token: string, onMessage: (m: Json) => void, onDropped: (message: string) => void) {
  const socket = new WebSocket(`${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`);
  let opened = false;
  let closed = false;
  const ready = new Promise<void>((resolve, reject) => {
    socket.onopen = () => {
      opened = true;
      resolve();
    };
    socket.onclose = (e) => {
      if (!opened) reject(new Error(e.reason || e.code >= 4000 ? closeMessage(e.code, e.reason) : `Couldn't reach ${new URL(url).host}`));
      else if (!closed) onDropped(closeMessage(e.code, e.reason));
    };
  });
  socket.onmessage = (e) => {
    if (closed) return;
    let m: unknown;
    try {
      m = JSON.parse(String(e.data));
    } catch {
      return;
    }
    if (m && typeof m === "object") onMessage(m as Json);
  };
  return {
    ready,
    send: (m: Json) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(m)),
    close: () => {
      closed = true;
      socket.close(1000);
    },
  };
}

function direct(url: string, token: string, join: Join, on: SignalingEvents): Signaling {
  const socket = connect(
    url,
    token,
    (m) => {
      if (m.type === "offer") on.offer(text(m.sdp));
      else if (m.type === "candidate")
        on.candidate(m.candidate ? { candidate: text(m.candidate), sdpMid: m.sdpMid == null ? null : String(m.sdpMid), sdpMLineIndex: typeof m.sdpMLineIndex === "number" ? m.sdpMLineIndex : null } : null);
      else if (m.type === "session-ended") on.ended(m.reason === "replaced" ? "This game was opened on another screen." : "Your rig ended the session.");
      else if (m.type === "error") on.error(m.code === "SESSION_BUSY" ? "Someone is already playing on this rig." : text(m.message, "Your rig couldn't start the stream."), m.code !== "SESSION_BUSY");
    },
    on.dropped,
  );
  return {
    // the session is the seat: the same player reconnecting takes it back, anyone else is refused
    open: () => socket.ready.then(() => void socket.send({ type: "ready", game: true, clientId: join.sessionId, dynamicRange: join.hdr ? "hdr10" : "sdr" })),
    answer: (sdp) => socket.send({ type: "answer", sdp }),
    candidate: (c) => c?.candidate && socket.send({ type: "candidate", candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex }),
    close: socket.close,
  };
}

/** Envelope of the signaling server: { v, type, sessionId, timestamp, generation, payload }. */
function shared(url: string, token: string, join: Join, on: SignalingEvents): Signaling {
  // goes up with every join; anything older belongs to a connection that no longer exists
  let generation = 0;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const socket = connect(
    url,
    token,
    (m) => {
      const g = typeof m.generation === "number" ? m.generation : generation;
      if (g < generation) return;
      generation = g;
      const p = (m.payload ?? {}) as Json;
      if (m.type === "OFFER") on.offer(text(p.sdp));
      else if (m.type === "ICE_CANDIDATE")
        on.candidate(p.candidate ? { candidate: text(p.candidate), sdpMid: text(p.sdpMid) || null, sdpMLineIndex: typeof p.sdpMLineIndex === "number" ? p.sdpMLineIndex : null } : null);
      else if (m.type === "SESSION_ENDED") on.ended("Your session has ended.");
      else if (m.type === "PEER_LEFT") on.error("Your rig disconnected.", true);
      // expected while the rig is still booting: the server tells it we're here once it joins
      else if (m.type === "ERROR" && p.code !== "WORKER_NOT_READY") on.error(text(p.message, "Couldn't connect to your rig."), p.recoverable === true);
    },
    (message) => {
      clearInterval(heartbeat);
      on.dropped(message);
    },
  );
  const send = (type: string, payload: Json) => socket.send({ v: 1, type, sessionId: join.sessionId, timestamp: Date.now(), generation, payload });

  return {
    open: async () => {
      await socket.ready;
      heartbeat = setInterval(() => send("HEARTBEAT", { connectionState: "connected" }), HEARTBEAT_MS);
      send("BROWSER_JOIN", { userAgent: navigator.userAgent, capabilities: { videoCodecs: join.videoCodecs, audioCodecs: ["opus"], dynamicRange: join.hdr ? "hdr10" : "sdr" } });
    },
    answer: (sdp) => void send("ANSWER", { sdp }),
    candidate: (c) => void send("ICE_CANDIDATE", c?.candidate ? { candidate: c.candidate, sdpMid: c.sdpMid ?? undefined, sdpMLineIndex: c.sdpMLineIndex ?? undefined } : { candidate: null }),
    close: () => {
      clearInterval(heartbeat);
      socket.close();
    },
  };
}

export const createSignaling = (stream: StreamDescriptor, join: Join, on: SignalingEvents): Signaling =>
  stream.url ? direct(stream.url, stream.token, join, on) : shared(stream.signalingUrl, stream.token, join, on);
