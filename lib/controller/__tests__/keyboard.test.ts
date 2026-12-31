import { describe, expect, it } from "vitest";
import { InputCapture, toKeyboardWireInfo } from "../../stream/input";
import { keyFor } from "../../stream/keys";
import { keyAt, keysOf, moveKey, pressKey, ROWS, startKeyboard, WIDTH, type KeyboardState } from "../keyboard";
import type { Direction } from "../pad";

const key = (s: KeyboardState, fields = true) => {
  const k = keysOf(s.page, fields)[s.at];
  return k.does ?? k.text;
};
const walk = (s: KeyboardState, ...steps: Direction[]) => steps.reduce((now, to) => moveKey(now, to, true), s);
/** Types a text the way someone would: finds each key, with shift and the page of signs where they are needed. */
function type(text: string) {
  let s = startKeyboard(true);
  let out = "";
  const hit = (what: string) => {
    const at = keysOf(s.page, true).findIndex((k) => (k.does ?? k.text) === what);
    expect(at, what).toBeGreaterThanOrEqual(0);
    const { state, typed } = pressKey(s, at, true);
    s = state;
    if (typed && "text" in typed) out += typed.text;
  };
  for (const c of text) {
    if (c === " ") {
      hit("space");
      continue;
    }
    const small = c.toLowerCase();
    if (!keysOf(s.page, true).some((k) => k.text === small)) hit("signs");
    if (c !== small) hit("shift");
    hit(small);
  }
  return out;
}

describe("the keyboard on the screen", () => {
  it("fills every row from side to side, with and without other fields", () => {
    for (const page of ["letters", "signs"] as const)
      for (const fields of [true, false])
        for (let y = 0; y < ROWS; y++) {
          const row = keysOf(page, fields).filter((k) => k.y === y);
          expect(row.reduce((sum, k) => sum + k.w, 0)).toBeCloseTo(WIDTH, 6);
          row.forEach((k, i) => expect(k.x).toBeCloseTo(i ? row[i - 1].x + row[i - 1].w : 0, 6));
        }
  });
  it("starts in the middle and goes where one points", () => {
    const s = startKeyboard(true);
    expect(key(s)).toBe("g");
    expect(key(walk(s, "right"))).toBe("h");
    expect(key(walk(s, "up"))).toBe("t");
    expect(key(walk(s, "down", "down"))).toBe("space");
    expect(key(walk(s, "down", "down", "down"))).toMatch(/next|enter/);
    expect(walk(s, "up", "up", "up")).toEqual(walk(s, "up", "up"));
    expect(key(walk(s, "left", "left", "left", "left"))).toBe("a");
    expect(key(walk(s, "left", "left", "left", "left", "left"))).toBe("@");
    expect(key(walk(s, "left", "left", "left", "left", "left", "right"))).toBe("a");
  });
  it("types any sign-in", () => {
    for (const text of ["kartik.jain@gmail.com", "P4ss w0rd!", "aB#9_{}|\\~".replace("~", ""), "\"quote'd\" <&> 100%?"]) expect(type(text)).toBe(text);
  });
  it("makes one big letter, and more after a second press", () => {
    let s = startKeyboard(true);
    const at = (what: string) => keysOf("letters", true).findIndex((k) => (k.does ?? k.text) === what);
    const hit = (what: string) => {
      const r = pressKey(s, at(what), true);
      s = r.state;
      return r.typed;
    };
    hit("shift");
    expect(hit("a")).toEqual({ text: "A" });
    expect(hit("a")).toEqual({ text: "a" });
    hit("shift");
    hit("shift");
    expect([hit("a"), hit("b"), hit(".com")]).toEqual([{ text: "A" }, { text: "B" }, { text: ".com" }]);
    hit("shift");
    expect(hit("a")).toEqual({ text: "a" });
    expect(hit("erase")).toEqual({ does: "erase" });
    expect(hit("next")).toEqual({ does: "next" });
  });
  it("finds the key under a finger", () => {
    const s = startKeyboard(true);
    expect(keysOf("letters", true)[keyAt(4.5, 2.5, s, true)].text).toBe("g");
    expect(keysOf("letters", true)[keyAt(4.5, 4.5, s, true)].does).toBe("space");
    expect(keyAt(4.5, 7, s, true)).toBe(-1);
  });
});

describe("the machine's own keys", () => {
  it("exist for everything the keyboard on the screen can type", () => {
    const all = new Set([" ", ...(["letters", "signs"] as const).flatMap((p) => keysOf(p, true).flatMap((k) => [...(k.text ?? "")])), ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]);
    for (const c of all) {
      const k = keyFor(c);
      expect(k, c).not.toBeNull();
      // a real place on the keyboard, or the machine would have to guess
      expect(toKeyboardWireInfo(k!.code, "").scanCode, c).toBeGreaterThan(0);
    }
    for (const code of ["Backspace", "Tab", "Enter", "ShiftLeft"]) expect(toKeyboardWireInfo(code, "").scanCode).toBeGreaterThan(0);
  });
  it("go down and up again, with shift around them", () => {
    const sent: string[] = [];
    const wire = (d: ArrayBuffer) => {
      const v = new DataView(d);
      return sent.push(`${["", "down", "up"][v.getUint8(0)] ?? v.getUint8(0)} ${v.getUint16(1, true).toString(16)}`) > 0;
    };
    const machine = new InputCapture({ send: wire, target: {} as HTMLElement });
    machine.tap("KeyA");
    expect(sent.map((s) => s.split(" ")[1])).toEqual(["41", "41"]);
    const plain = sent.splice(0);
    machine.tap("Digit2", true);
    expect(sent.map((s) => s.split(" ")[1])).toEqual(["a0", "32", "32", "a0"]);
    expect(sent.map((s) => s.split(" ")[0])).toEqual([plain[0], plain[0], plain[1], plain[1]].map((s) => s.split(" ")[0]));
    expect(plain[0]).not.toBe(plain[1]);
  });
  it("need shift only where a real one does", () => {
    expect(keyFor("a")).toEqual({ code: "KeyA", shift: false });
    expect(keyFor("A")).toEqual({ code: "KeyA", shift: true });
    expect(keyFor("@")).toEqual({ code: "Digit2", shift: true });
    expect(keyFor("2")).toEqual({ code: "Digit2", shift: false });
    expect(keyFor("€")).toBeNull();
    expect(keyFor("constructor")).toBeNull();
  });
});
