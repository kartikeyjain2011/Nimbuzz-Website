import { describe, expect, it } from "vitest";
import { delivery, LinkBudget, type Delivery } from "../linkBudget";

const clean = { bitrateKbps: 14_600, lossPct: 0.025, fps: 60, elapsedMs: 1000, packets: 1500 };
const stall = { ...clean, bitrateKbps: 37_700, lossPct: 40.5, fps: 0 };
const cap = (b: LinkBudget, selected = 0) => b.limit(selected, 1500, 150_000);
const tick = (b: LinkBudget, s: Delivery, times = 1) => {
  for (let i = 0; i < times; i++) b.observe(s, cap(b), 1500, 150_000, 60);
};

describe("per-stream bandwidth budget", () => {
  it("uses actual decoded frames when FPS is absent, preserving true zeroes and ignoring resets", () => {
    const a = { id: "in", timestamp: 1000, framesDecoded: 10, bytesReceived: 1000, packetsLost: 5, packetsReceived: 100 };
    const b = { ...a, timestamp: 2000, framesDecoded: 70, bytesReceived: 1_501_000, packetsReceived: 1000, packetsLost: 105 };
    expect(delivery(a, b)).toMatchObject({ fps: 60, bitrateKbps: 12_000, lossPct: 10, packets: 1000 });
    expect(delivery(a, { ...b, framesDecoded: 10 })?.fps).toBe(0);
    expect(delivery(a, { ...b, framesPerSecond: 0 })?.fps).toBe(0);
    expect(delivery(a, { ...b, packetsLost: 1 })?.lossPct).toBe(0);
    expect(delivery(a, { ...b, id: "other" })).toBeNull();
    expect(delivery(a, { ...b, bytesReceived: 0 })).toBeNull();
  });

  it("reacts to the frozen Standard stream independently of Performance", () => {
    const small = new LinkBudget(), big = new LinkBudget();
    tick(small, clean);
    tick(small, stall);
    expect(cap(small)).toBe(9000);
    expect(cap(big)).toBe(15_000);
    tick(big, { ...clean, fps: 105, lossPct: 18.48 });
    expect(cap(big)).toBe(11_250);
    tick(small, stall);
    expect(cap(small)).toBe(9000);
    tick(small, stall, 20);
    expect(cap(small)).toBe(1500);
  });

  it("does not probe on launcher, background, reset or delayed samples", () => {
    const b = new LinkBudget();
    for (const patch of [{ bitrateKbps: 180 }, { fps: 0 }, { packets: 0, lossPct: 100 }, { elapsedMs: 5000 }, { bitrateKbps: -1, lossPct: 90 }]) {
      tick(b, { ...clean, ...patch }, 20);
    }
    expect(cap(b)).toBe(15_000);
  });

  it("requires sustained moderate loss and recovers in measured steps", () => {
    const b = new LinkBudget();
    const loss = { ...clean, lossPct: 5, bitrateKbps: 10_000 };
    tick(b, loss);
    expect(cap(b)).toBe(15_000);
    tick(b, loss);
    expect(cap(b)).toBe(8500);
    tick(b, clean, 8);
    expect(cap(b)).toBe(8500);
    tick(b, clean);
    expect(cap(b)).toBe(9350);
  });

  it("takes its part of a shared line, keeps its own quicker cut, and is free again alone", () => {
    const b = new LinkBudget();
    b.shareLine({ capKbps: 17_000, version: 1 });
    expect(cap(b)).toBe(17_000);
    tick(b, stall, 3);
    const own = cap(b);
    expect(own).toBeLessThan(17_000);
    b.shareLine({ capKbps: 17_000, version: 1 });
    expect(cap(b)).toBe(own);
    b.shareLine({ capKbps: 12_000, version: 2 });
    tick(b, { ...clean, bitrateKbps: 12_000 }, 60);
    expect(cap(b)).toBe(12_000);
    b.shareLine(null);
    tick(b, { ...clean, bitrateKbps: 12_000 }, 12);
    expect(cap(b)).toBeGreaterThan(12_000);
  });

  it("never probes past the player's, device's or rig's limit", () => {
    const b = new LinkBudget();
    b.lighten(10_000);
    tick(b, clean, 60);
    expect(cap(b)).toBe(10_000);
    expect(cap(b, 5000)).toBe(5000);
    expect(b.limit(0, 1500, 7500)).toBe(7500);
    expect(b.limit(50, 1500, 7500)).toBe(1500);
  });
});
