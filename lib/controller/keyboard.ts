import type { Direction } from "./pad";
import { nextPlace, type Box } from "./spatial";

/** The keyboard on the screen, without its looks: which keys there are, how one gets from one to the next, and what a press does. */

export type KeyAction = "shift" | "signs" | "space" | "erase" | "previous" | "next" | "enter" | "close";
export type Key = { /** what it types */ text?: string; does?: KeyAction; /** its place, in units: ten wide, one row high */ x: number; y: number; w: number };
export type KeyboardState = { page: "letters" | "signs"; shift: "off" | "once" | "lock"; at: number };
/** What a press means for the field it types into. */
export type Typed = { text: string } | { does: Exclude<KeyAction, "shift" | "signs" | "space"> };

export const WIDTH = 10;
const pages = {
  letters: ["1234567890", "qwertyuiop", "asdfghjkl@", "zxcvbnm.-_"],
  signs: ["!@#$%^&*()", "1234567890", "-_=+[]{}\\|", ";:'\",.<>/?"],
};

const cache = new Map<string, Key[]>();
/** `fields`: there are other fields to go to, as in a sign-in form. */
export function keysOf(page: KeyboardState["page"], fields: boolean): Key[] {
  const name = `${page}${fields}`;
  const known = cache.get(name);
  if (known) return known;
  const keys: Key[] = pages[page].flatMap((row, y) => [...row].map((text, x) => ({ text, x, y, w: 1 })));
  const row = (y: number, ...all: [KeyAction | string, number][]) => {
    let x = 0;
    for (const [what, w] of all) {
      keys.push({ ...(what.startsWith(".") ? { text: what } : { does: what as KeyAction }), x, y, w });
      x += w;
    }
  };
  row(4, ["shift", 1.5], ["signs", 1.5], ["space", 4], [".com", 1.5], ["erase", 1.5]);
  if (fields) row(5, ["previous", 2.25], ["next", 2.25], ["enter", 3.5], ["close", 2]);
  else row(5, ["close", 3], ["enter", 7]);
  cache.set(name, keys);
  return keys;
}
export const ROWS = 6;

export const startKeyboard = (fields: boolean): KeyboardState => ({ page: "letters", shift: "off", at: keysOf("letters", fields).findIndex((k) => k.text === "g") });

const box = (k: Key): Box => ({ left: k.x * 100, right: (k.x + k.w) * 100, top: k.y * 100, bottom: (k.y + 1) * 100 });

/** One step to the next key. Past the end of a row it goes on at its other side. */
export function moveKey(s: KeyboardState, to: Direction, fields: boolean): KeyboardState {
  const keys = keysOf(s.page, fields);
  const from = keys[s.at];
  const all = keys.map((k, item) => ({ item, box: box(k) }));
  const next = nextPlace(box(from), to === "left" || to === "right" ? all.filter(({ item }) => keys[item].y === from.y) : all, to);
  if (next !== null) return { ...s, at: next };
  if (to === "up" || to === "down") return s;
  const row = all.filter(({ item }) => keys[item].y === from.y);
  return { ...s, at: (to === "right" ? row[0] : row[row.length - 1]).item };
}

export function pressKey(s: KeyboardState, at: number, fields: boolean): { state: KeyboardState; typed: Typed | null } {
  const key = keysOf(s.page, fields)[at];
  const state = { ...s, at };
  if (key.does === "shift") return { state: { ...state, shift: s.shift === "off" ? "once" : s.shift === "once" ? "lock" : "off" }, typed: null };
  if (key.does === "signs") {
    const page = s.page === "letters" ? "signs" : "letters";
    return { state: { ...state, page, at: keysOf(page, fields).findIndex((k) => k.does === "signs") }, typed: null };
  }
  if (key.does && key.does !== "space") return { state, typed: { does: key.does } };
  const text = key.does === "space" ? " " : key.text!;
  // a big letter is mostly wanted once, as on a phone
  return { state: { ...state, shift: s.shift === "once" ? "off" : s.shift }, typed: { text: s.shift === "off" || text.length > 1 ? text : text.toUpperCase() } };
}

/** The key under a finger or a mouse, in the keyboard's own units. */
export const keyAt = (x: number, y: number, s: KeyboardState, fields: boolean) => keysOf(s.page, fields).findIndex((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + 1);
