import { describe, expect, it } from "vitest";
import { applySettings, directionOf, Hold, movePointer, PAD, padAtRest, padFamily, PadReader, readPad, together, type PadAnalog, type PadButtonName, type PadState } from "../pad";
import { controllerDefaults, readControllerPreferences } from "../preferences";
import { onPadBack, padBack } from "../owner";
import { nextPlace, type Box, type Place } from "../spatial";

const pad = (held: PadButtonName[] = [], analog: Partial<Record<0 | 1 | 2 | 3 | 4 | 5, number>> = {}): PadState => ({
  buttons: Array.from({ length: 17 }, (_, i) => held.some((n) => PAD[n] === i)),
  analog: [0, 1, 2, 3, 4, 5].map((i) => analog[i as 0] ?? 0) as PadAnalog,
});
const held = (s: PadState) => (Object.keys(PAD) as PadButtonName[]).filter((n) => s.buttons[PAD[n]]);
const mine = (p: Partial<typeof controllerDefaults>) => ({ ...controllerDefaults, ...p });

describe("a controller's own settings", () => {
  it("change nothing as long as nobody sets them", () => {
    const s = pad(["a", "lb"], { 0: 0.03, 4: 0.7 });
    expect(applySettings(s, controllerDefaults)).toBe(s);
  });
  it("swap what the player wants swapped", () => {
    expect(held(applySettings(pad(["a", "y"]), mine({ swapFace: true })))).toEqual(["b", "x"]);
    const shoulders = applySettings(pad(["lb"], { 5: 0.8 }), mine({ swapShoulders: true }));
    expect(shoulders.analog.slice(4)).toEqual([1, 0]);
    expect(shoulders.buttons[PAD.lb]).toBe(false);
    expect(shoulders.buttons[PAD.rb]).toBe(true);
    const sticks = applySettings(pad(["ls"], { 0: 1, 3: -0.5 }), mine({ swapSticks: true }));
    expect(sticks.analog.slice(0, 4)).toEqual([0, -0.5, 1, 0]);
    expect(held(sticks)).toEqual(["rs"]);
    expect(applySettings(pad([], { 3: 0.4 }), mine({ invertLook: true })).analog[3]).toBe(-0.4);
    expect(Object.is(applySettings(pad(), mine({ invertLook: true })).analog[3], 0)).toBe(true);
  });
  it("take the drift out of a stick without a jump, and still reach the end", () => {
    const zone = mine({ deadZone: 20 });
    expect(applySettings(pad([], { 0: 0.12, 1: -0.1 }), zone).analog.slice(0, 2)).toEqual([0, 0]);
    expect(applySettings(pad([], { 0: 0.21 }), zone).analog[0]).toBeCloseTo(0.0125, 4);
    expect(applySettings(pad([], { 2: -1 }), zone).analog[2]).toBeCloseTo(-1, 6);
  });
  it("survive whatever is stored", () => {
    expect(readControllerPreferences('{"swapFace":true,"deadZone":15,"vibration":0}')).toEqual(mine({ swapFace: true, deadZone: 15, vibration: 0 }));
    for (const broken of [null, "", "null", "[]", "{", '{"deadZone":90,"vibration":"loud","web":1}']) expect(readControllerPreferences(broken)).toEqual(controllerDefaults);
  });
});

describe("reading a controller", () => {
  it("knows whose letters are on it", () => {
    expect(padFamily("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)")).toBe("xbox");
    expect(padFamily("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("playstation");
    expect(padFamily("Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)")).toBe("nintendo");
    expect(padFamily("8BitDo Ultimate")).toBe("xbox");
  });
  it("copes with what browsers leave out", () => {
    const b = (pressed: boolean, value = 0) => ({ pressed, touched: pressed, value });
    const s = readPad({ buttons: [b(true), b(false), b(false), b(false), b(false), b(false), b(true, 0), b(false, 0.3)], axes: [2, Number.NaN] });
    expect(s.analog).toEqual([1, 0, 0, 0, 1, 0.3]);
    expect(s.buttons[0]).toBe(true);
  });
  it("points where the D-pad or the stick points", () => {
    expect(directionOf(pad(["left"], { 0: 1 }))).toBe("left");
    expect(directionOf(pad([], { 0: 0.7, 1: -0.9 }))).toBe("up");
    expect(directionOf(pad([], { 0: 0.4, 1: 0.5 }))).toBeNull();
  });
  it("counts a press once, and repeats a held direction after a moment", () => {
    const r = new PadReader();
    expect(r.read(0, pad(["a", "right"]))).toMatchObject({ pressed: [PAD.a, PAD.right], move: "right" });
    expect(r.read(100, pad(["a", "right"]))).toMatchObject({ pressed: [], move: null });
    expect(r.read(400, pad(["a", "right"])).move).toBe("right");
    expect(r.read(450, pad(["a", "right"])).move).toBeNull();
    expect(r.read(510, pad(["a", "right"])).move).toBe("right");
    expect(r.read(520, pad(["a", "down"])).move).toBe("down");
    expect(r.read(530, pad()).move).toBeNull();
    expect(r.read(540, pad([], { 5: 0.9 })).pressed).toEqual([PAD.rt]);
  });
  it("ignores what was held for the game until it is let go", () => {
    const r = new PadReader();
    r.pause();
    expect(r.read(0, pad(["menu"], { 1: 1 }))).toMatchObject({ pressed: [], move: null });
    expect(r.read(500, pad(["menu"]))).toMatchObject({ pressed: [], move: null });
    r.read(600, pad());
    expect(r.read(700, pad(["menu"])).pressed).toEqual([PAD.menu]);
  });
  it("notices two buttons held together, once", () => {
    const h = new Hold([PAD.view, PAD.menu], 700);
    expect(h.read(0, pad(["view"]))).toBe(false);
    expect(h.read(100, pad(["view", "menu"]))).toBe(false);
    expect(h.read(700, pad(["view", "menu"]))).toBe(false);
    expect(h.read(810, pad(["view", "menu"]))).toBe(true);
    expect(h.read(900, pad(["view", "menu"]))).toBe(false);
    h.read(1000, pad());
    h.read(1100, pad(["view", "menu"]));
    expect(h.read(1900, pad(["view", "menu"]))).toBe(true);
  });
  it("lets several controllers steer together", () => {
    expect(together([])).toBe(padAtRest);
    const both = together([pad(["a"], { 0: 0.2 }), pad(["b"], { 0: -0.9 })]);
    expect(held(both)).toEqual(["a", "b"]);
    expect(both.analog[0]).toBe(-0.9);
  });
});

describe("the stick as a mouse", () => {
  const area = { x: 0.3, y: 0.2, w: 0.4, h: 0.5 };
  it("moves slowly at first, stays in the window, and rests when the stick does", () => {
    const at = { x: 0.5, y: 0.4 };
    expect(movePointer(at, 0.05, 0.05, 16, area)).toBe(at);
    const little = movePointer(at, 0.3, 0, 16, area).x - at.x;
    const full = movePointer(at, 1, 0, 16, area).x - at.x;
    expect(full / little).toBeCloseTo(1 / 0.09, 0);
    expect(movePointer(at, 1, 1, 60_000, area)).toEqual({ x: 0.7, y: 0.7 });
    expect(movePointer(at, -1, -1, 60_000, area)).toEqual({ x: 0.3, y: 0.2 });
  });
});

describe("the next one in a direction", () => {
  const box = (left: number, top: number, width = 100, height = 100): Box => ({ left, top, right: left + width, bottom: top + height });
  const places = (all: Record<string, Box>): Place<string>[] => Object.entries(all).map(([item, b]) => ({ item, box: b }));
  const grid = { a: box(0, 0), b: box(120, 0), c: box(240, 0), d: box(0, 150), e: box(120, 150), f: box(240, 150) };

  it("is the neighbour in rows and columns", () => {
    const all = places(grid);
    expect(nextPlace(grid.a, all, "right")).toBe("b");
    expect(nextPlace(grid.c, all, "left")).toBe("b");
    expect(nextPlace(grid.b, all, "down")).toBe("e");
    expect(nextPlace(grid.f, all, "up")).toBe("c");
    expect(nextPlace(grid.c, all, "right")).toBeNull();
    expect(nextPlace(grid.a, all, "up")).toBeNull();
  });
  it("stays in the row before it changes rows", () => {
    expect(nextPlace(box(0, 0), places({ near: box(110, 130), far: box(500, 20) }), "right")).toBe("near");
    expect(nextPlace(box(0, 0), places({ near: box(110, 130), row: box(260, 20) }), "right")).toBe("row");
  });
  it("goes from the side bar into the page, and past what surrounds or fills it", () => {
    const side = box(10, 300, 200, 40);
    expect(nextPlace(side, places({ page: box(300, 80, 800, 180), logo: box(10, 20, 200, 40) }), "right")).toBe("page");
    expect(nextPlace(box(100, 100), places({ around: box(0, 0, 400, 400), inside: box(160, 110, 20, 20), next: box(260, 100) }), "right")).toBe("next");
  });
});

describe("back", () => {
  it("goes to the last one who asked for it", () => {
    const said: string[] = [];
    const a = onPadBack(() => (said.push("a"), true));
    const b = onPadBack(() => (said.push("b"), false));
    expect(padBack()).toBe(true);
    expect(said).toEqual(["b", "a"]);
    b();
    a();
    expect(padBack()).toBe(false);
  });
});
