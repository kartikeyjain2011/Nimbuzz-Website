/** One budget per WebRTC connection. The rig still adapts below this ceiling. */
export type Delivery = { lossPct: number; bitrateKbps: number; fps: number; packets: number; elapsedMs: number };

type Inbound = Pick<RTCInboundRtpStreamStats, "id" | "timestamp" | "framesDecoded" | "framesPerSecond" | "bytesReceived" | "packetsReceived" | "packetsLost">;

/** Browser counters belong to a single inbound RTP stream and may reset on a mode change. */
export function delivery(last: Inbound | null, now: Inbound): Delivery | null {
  if (!last || last.id !== now.id) return null;
  const elapsedMs = now.timestamp - last.timestamp;
  const bytes = (now.bytesReceived ?? 0) - (last.bytesReceived ?? 0);
  const received = (now.packetsReceived ?? 0) - (last.packetsReceived ?? 0);
  const decoded = (now.framesDecoded ?? 0) - (last.framesDecoded ?? 0);
  if (elapsedMs <= 0 || bytes < 0 || received < 0 || decoded < 0) return null;
  const lost = Math.max(0, (now.packetsLost ?? 0) - (last.packetsLost ?? 0));
  const packets = received + lost;
  return {
    elapsedMs, packets,
    lossPct: packets ? (lost / packets) * 100 : 0,
    bitrateKbps: Math.round((bytes * 8) / elapsedMs),
    fps: Math.round(now.framesPerSecond ?? (decoded * 1000) / elapsedMs),
  };
}

export class LinkBudget {
  // A static launcher isn't evidence that the line can carry a game's first motion burst.
  private network = 15_000;
  private device = Infinity;
  /** Our part of a line that other streams use too, and which answer that was. */
  private share = Infinity;
  private version = -1;
  private cleanMs = 0;
  private lossyMs = 0;
  private settleMs = 0;

  limit(selected: number, min: number, max: number) {
    return Math.max(min, Math.min(max, selected || Infinity, this.device, this.network, this.share));
  }

  /**
   * The API sees every stream on this line. A new share replaces our own guess; the same one again doesn't, so a quicker
   * cut of our own stands. Null = no other stream here, and our own guess carries on from where it is.
   */
  shareLine(share: { capKbps: number; version: number } | null) {
    if (!share) {
      this.share = Infinity;
      this.version = -1;
    } else if (share.version !== this.version) {
      this.share = this.network = share.capKbps;
      this.version = share.version;
      this.cleanMs = this.lossyMs = 0;
      this.settleMs = 1800;
    }
  }

  lighten(kbps: number) {
    this.device = Math.min(this.device, kbps);
  }

  /** Loss is meaningful even when no complete frame arrived. */
  observe(s: Delivery, cap: number, min: number, max: number, targetFps: number) {
    if (s.elapsedMs < 500 || s.elapsedMs > 2500 || s.packets < 100 || s.bitrateKbps < 0) {
      this.cleanMs = this.lossyMs = 0;
      return;
    }
    this.settleMs = Math.max(0, this.settleMs - s.elapsedMs);
    if (this.settleMs) return;
    this.lossyMs = s.lossPct >= 3 ? this.lossyMs + s.elapsedMs : 0;
    if (s.lossPct >= 10 || this.lossyMs >= 1800) {
      // Received bytes already exclude missing packets. Leave room for audio and retries,
      // without following a single small sample straight to the floor.
      const step = s.lossPct >= 20 ? 0.6 : s.lossPct >= 10 ? 0.75 : 0.85;
      this.network = Math.max(min, Math.round(Math.max(cap * 0.5, Math.min(cap * step, s.bitrateKbps * 0.85))));
      this.cleanMs = this.lossyMs = 0;
      this.settleMs = 1800;
      return;
    }

    // Probe only when actually using the available rate and decoding it successfully.
    const healthy = s.lossPct < 0.5 && s.fps >= targetFps * 0.9 && s.bitrateKbps >= cap * 0.75;
    this.cleanMs = healthy ? this.cleanMs + s.elapsedMs : 0;
    if (this.cleanMs >= 8000) {
      this.network = Math.min(max, Math.max(this.network, Math.round(cap * 1.1)));
      this.cleanMs = 0;
    }
  }
}
