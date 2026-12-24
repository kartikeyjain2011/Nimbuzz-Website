import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noPicture, PictureControl, type Picture, type PictureChoice } from "../pictureControl";
import { RESULT } from "../video";
import { bitrateState, fpsState, modes, seqOf, sizeState } from "./rig";

const TAGS: Record<number, string> = { 0xcb: "size", 0xc8: "fps", 0xcd: "bitrate" };

function setup(saved: PictureChoice = { size: { width: 1920, height: 1080 }, fps: 60, bitrateKbps: 0 }) {
  const sent: { kind: string; seq: number }[] = [];
  let picture: Picture = noPicture;
  const control = new PictureControl(
    (d) => sent.push({ kind: TAGS[new Uint8Array(d)[0]], seq: seqOf(d) }),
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
  return { control, sent, open, get picture() { return picture; }, kinds: () => sent.map((s) => s.kind), last: () => sent[sent.length - 1].seq };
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
    t.control.receive(bitrateState(50_000, t.last()));
    expect(t.kinds()).toEqual(["size", "fps", "bitrate"]);
    expect(t.picture).toMatchObject({ size: { width: 3840, height: 2160 }, fps: 120, displayHz: 120, bitrate: { limitKbps: 50_000 }, changing: [], notice: null });
  });

  it("restores only once per connection, so a rig that settles on something else isn't asked forever", () => {
    const t = setup();
    t.open();
    t.control.receive(fpsState(60, 240, 60, t.last(), RESULT.unchanged));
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
    t.control.request({ size: { width: 5000, height: 2000 } });
    t.control.receive(sizeState([5000, 2000], [3840, 2160], t.last(), RESULT.clamped));
    expect(t.picture.notice).toMatch(/closest one/);
    expect(t.picture.size).toEqual({ width: 3840, height: 2160 });
  });

  it("sends only the newest of several quick picks", () => {
    const t = setup();
    t.open();
    t.control.receive(fpsState(60, 240, 60, t.last(), RESULT.unchanged));
    t.control.request({ fps: 90 });
    t.control.request({ fps: 120 });
    t.control.request({ fps: 240 });
    t.control.receive(fpsState(90, 240, 90, t.last()));
    t.control.receive(fpsState(240, 240, 240, t.last()));
    expect(t.kinds()).toEqual(["fps", "fps", "fps"]);
    expect(t.picture).toMatchObject({ fps: 240, changing: [] });
  });

  it("keeps the real picture when the rig refuses, and carries on", () => {
    const t = setup();
    t.open();
    t.control.receive(fpsState(60, 240, 60, t.last(), RESULT.unchanged));
    t.control.request({ size: { width: 3840, height: 2160 }, bitrateKbps: 10_000 });
    t.control.receive(sizeState([3840, 2160], [1920, 1080], t.last(), RESULT.failed));
    expect(t.picture).toMatchObject({ size: { width: 1920, height: 1080 }, notice: "Your rig couldn't change the resolution", changing: ["bitrateKbps"] });
  });

  it("gives up waiting for a silent rig and ignores its late answer", () => {
    const t = setup();
    t.open();
    const late = t.last();
    vi.advanceTimersByTime(12_000);
    expect(t.picture).toMatchObject({ changing: [], notice: "Your rig didn't answer the frame rate change" });
    t.control.receive(fpsState(30, 240, 60, late));
    expect(t.picture.fps).toBe(60);
  });

  it("asks nothing of a rig that never says what it can do", () => {
    const t = setup();
    t.control.receive(fpsState(60, 60, 60, 0));
    expect(t.sent).toEqual([]);
  });
});
