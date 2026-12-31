import { describe, expect, it } from "vitest";
import { between, type Totals } from "../quality";

const start: Totals = { at: 1_000, frames: 100, bytes: 1_000_000, received: 1_000, lost: 5, freezes: 1, roundTrips: 0.2, answers: 10, jitterMs: 2, width: 1920, height: 1080, codec: "H264" };

describe("what reached the player", () => {
  it("is worked out from the totals, not from one moment", () => {
    const end = { ...start, at: 11_000, frames: 690, bytes: 26_000_000, received: 20_990, lost: 15, freezes: 3, roundTrips: 0.32, answers: 14 };
    expect(between(start, end)).toEqual({ seconds: 10, fps: 59, width: 1920, height: 1080, bitrateKbps: 20_000, lossPercent: 0.05, pingMs: 30, jitterMs: 2, freezes: 2, codec: "H264" });
  });

  it("shows a frozen picture as 0 fps", () => {
    expect(between(start, { ...start, at: 6_000 })).toMatchObject({ fps: 0, bitrateKbps: 0, lossPercent: 0 });
  });

  it("leaves the ping out when nothing was answered", () => {
    expect(between(start, { ...start, at: 6_000 })).not.toHaveProperty("pingMs");
  });

  it("isn't thrown off by a lost packet that turned up late", () => {
    expect(between(start, { ...start, at: 6_000, received: 1_100, lost: 3 })?.lossPercent).toBe(0);
  });

  it("has nothing to say without a picture or a second of time", () => {
    expect(between(start, { ...start, at: 1_500 })).toBeNull();
    expect(between({ ...start, width: 0 }, { ...start, at: 9_000, width: 0 })).toBeNull();
  });
});
