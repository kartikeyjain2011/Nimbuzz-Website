import { describe, expect, it } from "vitest";
import { DeviceLoad, lightKbps, smaller, type Frames } from "../deviceLoad";

/** `shown` of 60 frames each second, for some seconds; how often it said "too much". */
function run(load: DeviceLoad, seconds: number, shown: number, rest: Partial<Frames> = {}, from = { received: 0, decoded: 0 }) {
  let said = 0;
  for (let i = 0; i < seconds; i++) {
    from.received += 60;
    from.decoded += shown;
    if (load.add({ received: from.received, decoded: from.decoded, dropped: from.received - from.decoded, lossPct: 0, hidden: false, ...rest })) said++;
  }
  return said;
}

describe("a device that can't keep up", () => {
  it("is noticed after a while, and then left alone for a moment", () => {
    const load = new DeviceLoad();
    const at = { received: 0, decoded: 0 };
    expect(run(load, 6, 40, {}, at)).toBe(0); // one second is needed to start counting
    expect(run(load, 1, 40, {}, at)).toBe(1);
    expect(run(load, 10, 40, {}, at)).toBe(0);
    expect(run(load, 6, 40, {}, at)).toBe(1); // still too much after the first step
  });
  it("isn't a device that keeps up, or one short hiccup", () => {
    expect(run(new DeviceLoad(), 60, 60)).toBe(0);
    expect(run(new DeviceLoad(), 60, 57)).toBe(0);
    const load = new DeviceLoad();
    const at = { received: 0, decoded: 0 };
    for (let i = 0; i < 10; i++) expect(run(load, 5, 60, {}, at) + run(load, 2, 20, {}, at)).toBe(0);
  });
  it("isn't a bad connection, a hidden tab, or a new connection", () => {
    expect(run(new DeviceLoad(), 60, 40, { lossPct: 5 })).toBe(0);
    expect(run(new DeviceLoad(), 60, 0, { hidden: true })).toBe(0);
    const load = new DeviceLoad();
    for (let i = 0; i < 6; i++) expect(run(load, 5, 40)).toBe(0); // starts at zero again each time
  });
});

describe("what helps it", () => {
  const sizes = [[3840, 2160], [2560, 1440], [1920, 1080], [1920, 1200], [1280, 720], [1024, 576]].map(([width, height]) => ({ width, height, fps: [60] }));
  it("is the next smaller picture of the same shape", () => {
    expect(smaller({ width: 3840, height: 2160 }, sizes)).toEqual({ width: 2560, height: 1440 });
    expect(smaller({ width: 1920, height: 1080 }, sizes)).toEqual({ width: 1280, height: 720 });
    expect(smaller({ width: 1280, height: 720 }, sizes)).toBeNull();
    expect(smaller({ width: 1920, height: 1200 }, sizes)).toBeNull();
    expect(smaller(null, sizes)).toBeNull();
  });
  it("is a lighter stream that grows with the picture", () => {
    expect([720, 1080, 1440, 2160].map(lightKbps)).toEqual([6000, 10000, 16000, 25000]);
  });
});
