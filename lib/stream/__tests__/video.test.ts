import { describe, expect, it } from "vitest";
import { bitrates, decode, encodeBitrate, encodeFps, encodeSize, encodeStats, frameRates, parseSize, RESULT, sizeLabel } from "../video";
import { bitrateState, bytes, fpsState, gameState, modes, seatState, sizeState } from "./rig";

describe("requests, byte for byte as the rig reads them", () => {
  it("size", () => expect(bytes(encodeSize({ width: 3440, height: 1440 }, 7))).toEqual([0xcb, 1, 0x70, 0x0d, 0xa0, 0x05, 7, 0, 0, 0]));
  it("frame rate", () => expect(bytes(encodeFps(240, 258))).toEqual([0xc8, 1, 240, 0, 2, 1, 0, 0]));
  it("bitrate", () => expect(bytes(encodeBitrate(25_000, 1))).toEqual([0xcd, 1, 0xa8, 0x61, 0, 0, 1, 0, 0, 0]));
  it("stats never carry NaN or a loss above 100%", () => {
    const v = new DataView(encodeStats({ fps: NaN, lossPct: 250, jitterMs: 4, freezes: 3 }));
    expect([v.byteLength, v.getUint8(0), v.getFloat32(1, true), v.getFloat32(5, true), v.getFloat32(9, true), v.getUint32(13, true)]).toEqual([17, 0xc5, 0, 1, 4, 3]);
  });
});

describe("answers", () => {
  it("reads every kind", () => {
    expect(decode(sizeState([1920, 1080], [1280, 720], 5, RESULT.clamped))).toEqual({ type: "size", result: 2, requested: { width: 1920, height: 1080 }, active: { width: 1280, height: 720 }, seq: 5 });
    expect(decode(fpsState(120, 240, 144, 9))).toEqual({ type: "fps", result: 1, requested: 120, active: 120, max: 240, displayHz: 144, seq: 9 });
    expect(decode(bitrateState(25_000, 4))).toEqual({ type: "bitrate", result: 1, limitKbps: 25_000, targetKbps: 20_000, minKbps: 1_000, maxKbps: 150_000, seq: 4 });
    expect(decode(modes([1920, 1080, [60, 160, 190]], [800, 600, []]))).toEqual({ type: "modes", modes: [{ width: 1920, height: 1080, fps: [60, 160, 190] }, { width: 800, height: 600, fps: [] }] });
    expect(decode(gameState(1, 299))).toEqual({ type: "game", game: { state: "waiting", secondsLeft: 299, allowedSeconds: 300 } });
    expect(decode(gameState(3, 0))).toMatchObject({ game: { state: "over" } });
    expect(decode(seatState(1))).toEqual({ type: "seat", room: "starting" });
    expect(decode(seatState(2))).toEqual({ type: "seat", room: "launcher" });
    expect(decode(seatState(3))).toEqual({ type: "seat", room: "playing" });
    expect(decode(seatState(4))).toEqual({ type: "seat", room: "exited" });
  });
  it("ignores cut-off, unknown and newer messages", () => {
    for (const cut of [4, 7, 8, 9]) expect(decode(modes([1920, 1080, [60, 120]]).slice(0, cut))).toBeNull();
    expect(decode(new Uint8Array([...bytes(modes([1920, 1080, [60]])), 0]).buffer)).toBeNull();
    expect(decode(gameState(9, 1))).toBeNull();
    expect(decode(seatState(0))).toBeNull();
    expect(decode(new Uint8Array([0xca, 1]).buffer)).toBeNull();
    expect(decode(new Uint8Array([0xc7, 1, 1]).buffer)).toBeNull();
    const newer = sizeState([1, 1], [1, 1], 1);
    new DataView(newer).setUint8(1, 2);
    expect(decode(newer)).toBeNull();
    expect(decode(new ArrayBuffer(0))).toBeNull();
  });
});

describe("choices", () => {
  const list = [{ width: 1920, height: 1080, fps: [30, 60, 90, 120, 160, 190, 240] }, { width: 3440, height: 1440, fps: [30, 60, 120] }];
  it("offers only what both the plan and the display allow", () => {
    expect(frameRates(240, list[0], list)).toEqual([30, 60, 90, 120, 160, 190, 240]);
    expect(frameRates(240, list[1], list)).toEqual([30, 60, 120]);
    expect(frameRates(60, list[0], list)).toEqual([30, 60]);
    expect(frameRates(null, list[0], list)).toEqual([]);
    expect(bitrates(5_000, 25_000)).toEqual([5_000, 8_000, 10_000, 15_000, 20_000, 25_000]);
  });
  it("names common sizes and reads them back", () => {
    expect(sizeLabel({ width: 3840, height: 2160 })).toBe("4K (Ultra HD)");
    expect(sizeLabel({ width: 3440, height: 1440 })).toBe("3440 × 1440");
    expect(parseSize("3440x1440")).toEqual({ width: 3440, height: 1440 });
    expect(parseSize("wide")).toBeNull();
  });
});
