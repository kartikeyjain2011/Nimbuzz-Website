import { describe, expect, it } from "vitest";
import { screenHz } from "../../../components/play/useScreenHz";

describe("screenHz", () => {
  const gaps = (hz: number, n = 90) => Array.from({ length: n }, (_, i) => 1000 / hz + (i % 7 === 0 ? 6 : 0));
  it("finds the screen's rate through a few late frames", () => {
    for (const hz of [60, 120, 144, 165, 240]) expect(screenHz(gaps(hz))).toBe(hz);
    expect(screenHz(gaps(59.94))).toBe(60);
  });
  it("reports unusual rates as they are and needs enough frames", () => {
    expect(screenHz(gaps(50))).toBe(50);
    expect(screenHz(gaps(60, 5))).toBeNull();
  });
});
