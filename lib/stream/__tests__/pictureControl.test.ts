import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdaptivePicture, initialPicture } from "../adaptivePicture";
import type { PictureChoice } from "../pictureControl";
import { RESULT } from "../video";
import { bitrateState, fpsState, modes, seqOf, sizeState } from "./rig";

const TAGS: Record<number, string> = { 0xcb: "size", 0xc8: "fps", 0xcd: "bitrate" };

function setup(saved: PictureChoice = { size: { width: 1920, height: 1080 }, fps: 60, bitrateKbps: 0 }) {
  const sent: { kind: string; seq: number; value: number }[] = [];
  let picture = initialPicture;
  const control = new AdaptivePicture(
    (d) => sent.push({ kind: TAGS[new Uint8Array(d)[0]], seq: seqOf(d), value: new DataView(d).getUint32(2, true) }),
    (p) => (picture = p),
    () => saved,
  );
  /** What a rig sends when the channel opens, in its order. */
  const open = () => {
    control.receive(fpsState(60, 240, 60, 0, RESULT.unchanged));
    control.receive(modes([1920, 1080, [60, 120, 240]], [3840, 2160, [60, 120]]));
    control.receive(sizeState([1920, 1080], [1920, 1080], 0, RESULT.unchanged));
    control.receive(bitrateState(0, 0, RESULT.unchanged));
  };
  const last = () => sent[sent.length - 1].seq;
  const ready = () => {
    open();
    control.receive(fpsState(60, 240, 60, last(), RESULT.unchanged));
    control.receive(bitrateState(15_000, last()));
  };
  return { control, sent, open, ready, get picture() { return picture; }, kinds: () => sent.map((s) => s.kind), last };
}

describe("PictureControl", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("restores the saved choice one step at a time: size, frame rate, bitrate", () => {
    const t = setup({ size: { width: 3840, height: 2160 }, fps: 120, bitrateKbps: 50_000 });
    t.open();
    expect(t.kinds()).toEqual(["size"]);
    expect(t.picture.changing).toEqual(["size", "fps", "bitrateKbps"]);
    t.control.receive(sizeState([3840, 2160], [3840, 2160], t.last()));
    expect(t.kinds()).toEqual(["size", "fps"]);
    t.control.receive(fpsState(120, 240, 120, t.last()));
    expect(t.sent.at(-1)?.value).toBe(15_000);
    t.control.receive(bitrateState(15_000, t.last()));
    expect(t.kinds()).toEqual(["size", "fps", "bitrate"]);
    expect(t.picture).toMatchObject({ size: { width: 3840, height: 2160 }, fps: 120, displayHz: 120, bitrate: { selectedKbps: 50_000, limitKbps: 15_000 }, changing: [], notice: null });
  });

  it("cuts a frozen connection without changing Auto or interrupting another player's control queue", () => {
    const a = setup(), b = setup();
    a.ready();
    b.ready();
    const stalled = { lossPct: 39, bitrateKbps: 37_700, packets: 4000, fps: 0, elapsedMs: 1000 };
    a.control.observe(stalled);
    expect(a.sent.at(-1)).toMatchObject({ kind: "bitrate", value: 9000 });
    expect(b.sent).toHaveLength(2);
    a.control.receive(bitrateState(9000, a.last()));
    expect(a.picture.bitrate).toMatchObject({ selectedKbps: 0, limitKbps: 9000 });
    b.control.request({ fps: 120 });
    b.control.request({ bitrateKbps: 5000 });
    b.control.observe(stalled);
    expect(b.sent.at(-1)?.kind).toBe("fps");
    b.control.receive(fpsState(120, 240, 120, b.last()));
    expect(b.sent.at(-1)).toMatchObject({ kind: "bitrate", value: 5000 });
    b.control.receive(bitrateState(5000, b.last()));
    expect(b.picture.bitrate).toMatchObject({ selectedKbps: 5000, limitKbps: 5000 });
  });

  it("stops an automatic stream at what its picture is worth, but not one the player set by hand", () => {
    const t = setup();
    t.ready();
    const clean = () => {
      for (let i = 0; i < 400; i++) {
        const cap = t.picture.bitrate!.limitKbps;
        const before = t.sent.length;
        t.control.observe({ lossPct: 0, bitrateKbps: cap, packets: 2000, fps: 60, elapsedMs: 1000 });
        if (t.sent.length > before) t.control.receive(bitrateState(t.sent.at(-1)!.value, t.last()));
      }
      return t.picture.bitrate!.limitKbps;
    };
    expect(clean()).toBe(25_000);
    t.control.request({ bitrateKbps: 50_000 });
    t.control.receive(bitrateState(t.sent.at(-1)!.value, t.last()));
    expect(clean()).toBe(50_000);
  });

  it("restores only once per connection, so a rig that settles on something else isn't asked forever", () => {
    const t = setup();
    t.ready();
    const before = t.sent.length;
    t.control.receive(bitrateState(20_000, 0));
    t.control.receive(sizeState([1280, 720], [1280, 720], 0));
    expect(t.sent.length).toBe(before);
    expect(t.picture.size).toEqual({ width: 1280, height: 720 });
  });

  it("says when a pick was replaced by the closest one, but not for a restored choice", () => {
    const t = setup({ size: { width: 3456, height: 2234 }, fps: 60, bitrateKbps: 0 });
    t.open();
    t.control.receive(sizeState([3456, 2234], [1920, 1080], t.last(), RESULT.clamped));
    expect(t.picture.notice).toBeNull();
    t.control.receive(fpsState(60, 240, 60, t.last(), RESULT.unchanged));
    t.control.receive(bitrateState(15_000, t.last()));
    t.control.request({ size: { width: 5000, height: 2000 } });
    t.control.receive(sizeState([5000, 2000], [3840, 2160], t.last(), RESULT.clamped));
    expect(t.picture.notice).toMatch(/closest one/);
    expect(t.picture.size).toEqual({ width: 3840, height: 2160 });
  });

  it("sends only the newest of several quick picks", () => {
    const t = setup();
    t.ready();
    t.control.request({ fps: 90 });
    t.control.request({ fps: 120 });
    t.control.request({ fps: 240 });
    t.control.receive(fpsState(90, 240, 90, t.last()));
    t.control.receive(fpsState(240, 240, 240, t.last()));
    expect(t.kinds()).toEqual(["fps", "bitrate", "fps", "fps"]);
    expect(t.picture).toMatchObject({ fps: 240, changing: [] });
  });

  it("keeps the real picture when the rig refuses, and carries on", () => {
    const t = setup();
    t.ready();
    t.control.request({ size: { width: 3840, height: 2160 }, bitrateKbps: 10_000 });
    t.control.receive(sizeState([3840, 2160], [1920, 1080], t.last(), RESULT.failed));
    expect(t.picture).toMatchObject({ size: { width: 1920, height: 1080 }, notice: "Your rig couldn't change the resolution", changing: ["bitrateKbps"] });
  });

  it("gives up waiting for a silent rig and ignores its late answer", () => {
    const t = setup();
    t.ready();
    t.control.request({ fps: 30 });
    const late = t.last();
    vi.advanceTimersByTime(12_000);
    expect(t.picture).toMatchObject({ changing: [], notice: "Your rig didn't answer the frame rate change" });
    t.control.receive(fpsState(30, 240, 60, late));
    expect(t.picture.fps).toBe(60);
  });

  it("does not repeatedly send an unanswered bitrate change", () => {
    const t = setup();
    t.open();
    t.control.receive(fpsState(60, 240, 60, t.last(), RESULT.unchanged));
    const late = t.last();
    vi.advanceTimersByTime(12_000);
    expect(t.picture).toMatchObject({ changing: [], notice: "Your rig didn't answer the bitrate change" });
    t.control.receive(bitrateState(15_000, late));
    t.control.observe({ lossPct: 39, bitrateKbps: 37_700, packets: 4000, fps: 0, elapsedMs: 1000 });
    expect(t.sent).toHaveLength(2);
    expect(t.picture.bitrate?.limitKbps).toBe(0);
  });

  it("asks nothing of a rig that never says what it can do", () => {
    const t = setup();
    t.control.receive(fpsState(60, 60, 60, 0));
    expect(t.sent).toEqual([]);
  });
});
