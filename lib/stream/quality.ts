/** Running totals of one connection, as the browser counts them (RTCPeerConnection.getStats). */
export type Totals = {
  /** ms */
  at: number;
  frames: number;
  bytes: number;
  received: number;
  lost: number;
  freezes: number;
  /** Seconds of all round trips added up, and how many there were. */
  roundTrips: number;
  answers: number;
  jitterMs: number;
  width: number;
  height: number;
  codec: string;
};

/** What reached the player between two moments. Sent with every check-in; the API keeps it with the session. */
export type StreamQuality = {
  seconds: number;
  fps: number;
  targetFps?: number;
  width: number;
  height: number;
  bitrateKbps: number;
  lossPercent: number;
  /** Left out when nothing was answered in that time: that isn't a ping of 0. */
  pingMs?: number;
  jitterMs: number;
  freezes: number;
  codec: string;
};

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Null when there is nothing to measure yet: no picture, or not even a second. */
export function between(a: Totals, b: Totals): StreamQuality | null {
  const seconds = (b.at - a.at) / 1000;
  if (seconds < 1 || !b.width || !b.height) return null;
  // the browser corrects "lost" downwards when a packet turns up late
  const lost = Math.max(0, b.lost - a.lost);
  const packets = lost + Math.max(0, b.received - a.received);
  const answers = b.answers - a.answers;
  return {
    seconds: round(seconds, 3),
    fps: round(Math.max(0, b.frames - a.frames) / seconds, 2),
    width: b.width,
    height: b.height,
    bitrateKbps: Math.round((Math.max(0, b.bytes - a.bytes) * 8) / 1000 / seconds),
    lossPercent: packets ? round((lost / packets) * 100, 3) : 0,
    ...(answers > 0 && { pingMs: Math.round(((b.roundTrips - a.roundTrips) / answers) * 1000) }),
    jitterMs: b.jitterMs,
    freezes: Math.max(0, b.freezes - a.freezes),
    codec: b.codec,
  };
}
