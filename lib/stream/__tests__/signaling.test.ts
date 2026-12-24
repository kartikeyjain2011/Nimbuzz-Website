import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSignaling, type StreamDescriptor } from "../signaling";

class FakeSocket {
  static last: FakeSocket;
  static OPEN = 1;
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen?: () => void;
  onclose?: (e: { code: number; reason: string }) => void;
  onmessage?: (e: { data: string }) => void;
  constructor(readonly url: string) {
    FakeSocket.last = this;
  }
  send(s: string) {
    this.sent.push(JSON.parse(s));
  }
  close() {
    this.drop(1000);
  }
  accept() {
    this.readyState = 1;
    this.onopen?.();
  }
  drop(code: number, reason = "") {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
  receive(m: unknown) {
    this.onmessage?.({ data: typeof m === "string" ? m : JSON.stringify(m) });
  }
}

const descriptor = (url: string | null): StreamDescriptor => ({ url, signalingUrl: "wss://signal.test/ws", token: "a+b" });

async function join(url: string | null) {
  const on = { offer: vi.fn(), candidate: vi.fn(), ended: vi.fn(), error: vi.fn(), dropped: vi.fn() };
  const signaling = createSignaling(descriptor(url), { sessionId: "s1", videoCodecs: ["h264"], hdr: false }, on);
  const opened = signaling.open();
  const socket = FakeSocket.last;
  socket.accept();
  await opened;
  return { on, signaling, socket };
}

beforeEach(() => vi.stubGlobal("WebSocket", FakeSocket));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("straight to the rig", () => {
  it("asks for an offer and answers it", async () => {
    const { on, signaling, socket } = await join("wss://ip-1.stream.test:8443/ws");
    expect(socket.url).toBe("wss://ip-1.stream.test:8443/ws?token=a%2Bb");
    expect(socket.sent).toEqual([{ type: "ready", game: true, clientId: "s1", dynamicRange: "sdr" }]);
    socket.receive({ type: "offer", sdp: "v=0" });
    socket.receive({ type: "candidate", candidate: "candidate:1", sdpMid: 0, sdpMLineIndex: 0 });
    expect(on.offer).toHaveBeenCalledWith("v=0");
    expect(on.candidate).toHaveBeenCalledWith({ candidate: "candidate:1", sdpMid: "0", sdpMLineIndex: 0 });
    signaling.answer("v=1");
    expect(socket.sent[1]).toEqual({ type: "answer", sdp: "v=1" });
  });

  it("tells a taken rig, a replaced session and a rig error apart", async () => {
    const { on, socket } = await join("wss://rig.test/ws");
    socket.receive({ type: "error", code: "SESSION_BUSY", message: "busy" });
    socket.receive({ type: "error", message: "no encoder" });
    socket.receive({ type: "session-ended", reason: "replaced" });
    expect(on.error.mock.calls).toEqual([["Someone is already playing on this rig.", false], ["no encoder", true]]);
    expect(on.ended).toHaveBeenCalledWith("This game was opened on another screen.");
  });

  it("reports a drop, but not our own close, and survives rubbish", async () => {
    const a = await join("wss://rig.test/ws");
    a.socket.receive("not json");
    a.socket.receive("null");
    a.socket.drop(1006);
    expect(a.on.dropped).toHaveBeenCalledOnce();
    const b = await join("wss://rig.test/ws");
    b.signaling.close();
    expect(b.on.dropped).not.toHaveBeenCalled();
  });

  it("names the host when nothing answers", async () => {
    const signaling = createSignaling(descriptor("wss://rig.test:8443/ws"), { sessionId: "s1", videoCodecs: [], hdr: true }, { offer: vi.fn(), candidate: vi.fn(), ended: vi.fn(), error: vi.fn(), dropped: vi.fn() });
    const opened = signaling.open();
    FakeSocket.last.drop(1006);
    await expect(opened).rejects.toThrow("Couldn't reach rig.test:8443");
  });
});

describe("through the signaling server", () => {
  it("joins with the envelope, follows the newest generation and keeps the socket alive", async () => {
    vi.useFakeTimers();
    const { on, signaling, socket } = await join(null);
    expect(socket.url).toBe("wss://signal.test/ws?token=a%2Bb");
    expect(socket.sent[0]).toMatchObject({ v: 1, type: "BROWSER_JOIN", sessionId: "s1", generation: 0, payload: { capabilities: { videoCodecs: ["h264"], dynamicRange: "sdr" } } });
    socket.receive({ v: 1, type: "OFFER", generation: 2, payload: { sdp: "v=0" } });
    socket.receive({ v: 1, type: "OFFER", generation: 1, payload: { sdp: "old" } });
    expect(on.offer.mock.calls).toEqual([["v=0"]]);
    signaling.answer("v=1");
    expect(socket.sent[1]).toMatchObject({ type: "ANSWER", generation: 2, payload: { sdp: "v=1" } });
    vi.advanceTimersByTime(5000);
    expect(socket.sent[2]).toMatchObject({ type: "HEARTBEAT" });
    signaling.close();
    vi.advanceTimersByTime(20_000);
    expect(socket.sent).toHaveLength(3);
  });

  it("waits for a rig that is still booting and explains a refused pass", async () => {
    const { on, socket } = await join(null);
    socket.receive({ type: "ERROR", payload: { code: "WORKER_NOT_READY", message: "wait", recoverable: true } });
    expect(on.error).not.toHaveBeenCalled();
    socket.drop(4001);
    expect(on.dropped).toHaveBeenCalledWith(expect.stringContaining("pass was not accepted"));
  });
});
