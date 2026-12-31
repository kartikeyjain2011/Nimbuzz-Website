import { describe, expect, it } from "vitest";
import type { LaunchView } from "../../api";
import { brightness, FirstPicture, LOOK } from "../firstPicture";
import { launchStage } from "../launch";

const plain = (level: number) => Array.from({ length: LOOK.width * LOOK.height }, () => level);
/** Half of the screen another brightness, like a scene. */
const scene = (a: number, b: number) => plain(a).map((v, i) => (i % LOOK.width < LOOK.width / 2 ? v : b));

describe("the game's first picture", () => {
  it("is neither the store's window nor the black in between", () => {
    const first = new FirstPicture();
    const store = scene(30, 60);
    expect(first.look(0, store, false)).toBe(false);
    expect(first.look(300, store, true)).toBe(false); // its program is there, the screen still shows the store
    expect(first.look(600, scene(30, 66), true)).toBe(false); // a small message on the store's window
    for (let t = 900; t < 9000; t += 300) expect(first.look(t, plain(1), true)).toBe(false);
    expect(first.look(9000, scene(90, 20), true)).toBe(false);
    expect(first.look(9300, scene(80, 40), true)).toBe(false);
    expect(first.look(9600, scene(120, 10), true)).toBe(true);
  });

  it("isn't one bright frame while windows change", () => {
    const first = new FirstPicture();
    first.look(0, plain(0), false);
    expect(first.look(300, plain(200), true)).toBe(false);
    expect(first.look(600, plain(0), true)).toBe(false);
    expect(first.look(900, plain(200), true)).toBe(false);
    expect(first.look(1500, plain(180), true)).toBe(true);
  });

  it("is shown as it is after a while, also when it was there before we looked or is very dark", () => {
    const still = new FirstPicture();
    still.look(0, scene(90, 20), false);
    expect(still.look(1000, scene(90, 20), true)).toBe(false);
    expect(still.look(9000, scene(90, 20), true)).toBe(true);
    const dark = new FirstPicture();
    dark.look(0, plain(0), false);
    expect(dark.look(1000, plain(1), true)).toBe(false);
    expect(dark.look(20_000, plain(1), true)).toBe(false);
    expect(dark.look(31_000, plain(1), true)).toBe(true);
  });

  it("may be nothing but a small white logo on black", () => {
    const first = new FirstPicture();
    first.look(0, scene(60, 30), false);
    const logo = plain(0).map((v, i) => (i % 80 === 0 ? 255 : v));
    expect(first.look(300, logo, true)).toBe(false);
    expect(first.look(900, logo, true)).toBe(true);
  });

  it("starts anew when the game has to start again", () => {
    const first = new FirstPicture();
    first.look(0, plain(0), false);
    first.look(300, plain(100), true);
    expect(first.look(600, plain(0), false)).toBe(false);
    expect(first.look(900, plain(100), true)).toBe(false);
    expect(first.look(1500, plain(100), true)).toBe(true);
  });

  it("measures brightness the way eyes do", () => {
    expect(brightness([255, 255, 255, 255, 0, 0, 0, 255]).map(Math.round)).toEqual([255, 0]);
    expect(brightness([0, 255, 0, 255])[0]).toBeGreaterThan(brightness([0, 0, 255, 255])[0]);
  });
});

describe("what the launching screen says", () => {
  const launch = (l: Partial<LaunchView>): LaunchView => ({ state: "starting", launcher: { id: "steam", name: "Steam" }, needs: [], message: "Steam confirms that you own HITMAN. It starts now.", canRetry: false, attempt: 1, verified: true, ...l });
  it("follows the real steps", () => {
    expect(launchStage(launch({}))).toEqual({ at: 1, title: "Starting your game", body: "Steam confirmed that you own it." });
    expect(launchStage(launch({ message: "Steam sets up HITMAN for its first start. This can take a few minutes." })).body).toMatch(/first start/);
    expect(launchStage(launch({ started: true }))).toMatchObject({ at: 2, title: "Loading your game" });
    expect(launchStage(launch({ state: "running", started: true })).at).toBe(2);
    expect(launchStage(launch({ state: "opening", attempt: 2 }))).toMatchObject({ at: 1, title: "Starting your game again" });
  });
  it("says it when it didn't work", () => {
    expect(launchStage(launch({ state: "failed", message: "The fault is on our side." }))).toEqual({ at: 1, failed: true, title: "Your game didn't start", body: "The fault is on our side." });
  });
});
