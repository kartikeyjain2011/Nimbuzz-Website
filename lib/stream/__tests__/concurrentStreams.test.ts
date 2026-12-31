import { afterEach, expect, it, vi } from "vitest";
import { StreamPlayer } from "../player";
import { bitrateState, fpsState, seqOf } from "./rig";

vi.mock("../signaling", () => ({ createSignaling: () => ({ open: async () => {}, close() {} }) }));

class Receiver {
  static all: Receiver[] = [];
  connectionState = "connected";
  onconnectionstatechange?: () => void;
  limits: number[] = [];
  video = { type: "inbound-rtp", id: "video", kind: "video", timestamp: 1000, frameWidth: 1920, frameHeight: 1080, framesDecoded: 60, bytesReceived: 1000, packetsReceived: 100, packetsLost: 0 };
  control = {
    readyState: "open",
    onmessage: (() => {}) as (event: { data: ArrayBuffer }) => void,
    send: (data: ArrayBuffer) => {
      const view = new DataView(data);
      if (view.getUint8(0) === 0xc5) return;
      const value = view.getUint32(2, true);
      const seq = seqOf(data);
      if (view.getUint8(0) === 0xcd) this.limits.push(value);
      const response = view.getUint8(0) === 0xcd ? bitrateState(value, seq) : fpsState(view.getUint16(2, true), 240, 120, seq);
      void Promise.resolve().then(() => this.control.onmessage({ data: response }));
    },
  };

  constructor() { Receiver.all.push(this); }
  createDataChannel(label: string) { return label === "control" ? this.control : {}; }
  close() { this.connectionState = "closed"; }
  async getStats() { return new Map([["video", { ...this.video }]]); }
  start() {
    this.onconnectionstatechange?.();
    this.control.onmessage({ data: fpsState(60, 240, 60, 0) });
    this.control.onmessage({ data: bitrateState(0, 0) });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Receiver.all = [];
});

it("keeps two players independent from receiver counters through the rig's bitrate channel", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("RTCPeerConnection", Receiver);
  vi.stubGlobal("RTCRtpReceiver", {});
  vi.stubGlobal("MediaStream", class {});
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("document", { hidden: false });
  const play = (sessionId: string, fps: number) => new StreamPlayer({
    sessionId, video: { play: async () => {} } as HTMLVideoElement,
    stream: async () => ({ url: null, signalingUrl: "", token: "" }),
    picture: () => ({ size: { width: 1920, height: 1080 }, fps, bitrateKbps: 0 }),
    keepKey: () => false, onChange: vi.fn(), onNotice: vi.fn(),
  });
  const standard = play("pc-small", 60), performance = play("pc-big", 120);
  try {
    await vi.advanceTimersByTimeAsync(0);
    const [a, b] = Receiver.all;
    a.start();
    b.start();
    await vi.advanceTimersByTimeAsync(1000);
    Object.assign(a.video, { timestamp: 2000, packetsReceived: 3100, packetsLost: 2000, bytesReceived: 4_713_500 });
    Object.assign(b.video, { timestamp: 2000, packetsReceived: 1600, framesDecoded: 180, bytesReceived: 1_826_000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(a.limits).toEqual([15_000, 9000]);
    expect(b.limits).toEqual([15_000]);
    // what the API is told, and a share of the line that comes back reaches only that rig
    expect(standard.takeLink()).toEqual({ goodputKbps: 37_700, lossPercent: 40, targetFps: 60, height: 1080 });
    performance.shareLine({ capKbps: 12_000, version: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(b.limits).toEqual([15_000, 12_000]);
    expect(a.limits).toEqual([15_000, 9000]);
    expect(standard.takeQuality()).toMatchObject({ targetFps: 60, fps: 0, bitrateKbps: 37_700, lossPercent: 40 });
    expect(performance.takeQuality()).toMatchObject({ targetFps: 120, fps: 120, bitrateKbps: 14_600, lossPercent: 0 });
  } finally {
    standard.close();
    performance.close();
  }
});
