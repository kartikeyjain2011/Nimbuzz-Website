import type { Direction } from "./pad";
import { nextPlace, type Place } from "./spatial";

/** What can be chosen on the page with a controller, and how it is done. Everything here looks at the page as it is right now. */

const WINDOWS = '[data-pad-window], [role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="listbox"], [role="menu"]';
const THINGS = "a[href], button, input, select, textarea, summary, [role=button], [tabindex]";
export type Writable = HTMLInputElement | HTMLTextAreaElement;

const unseen = ["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"];
/** Something text goes into. */
export const isWritable = (el: Element | null): el is Writable => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !unseen.includes(el.type));
export const isSlider = (el: Element | null): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === "range";

type Seen = { faded: Map<Element, boolean>; sideways: Map<Element, Element | null | false> };
const look = (): Seen => ({ faded: new Map(), sideways: new Map() });

/** See-through, or inside something that is. Parts of the page that only appear while scrolling count as there. */
function faded(el: Element | null, seen: Seen): boolean {
  if (!el || el === document.body) return false;
  const known = seen.faded.get(el);
  if (known !== undefined) return known;
  const answer = (!el.classList.contains("reveal") && getComputedStyle(el).opacity === "0") || faded(el.parentElement, seen);
  seen.faded.set(el, answer);
  return answer;
}

function shownBox(el: Element, seen: Seen): DOMRect | null {
  const box = el.getBoundingClientRect();
  if (box.width < 4 || box.height < 4) return null;
  if (!(el.checkVisibility?.({ visibilityProperty: true }) ?? true)) return null;
  // a slider lies invisibly over its own drawing
  if (getComputedStyle(el).pointerEvents === "none" || faded(isSlider(el) ? el.parentElement : el, seen)) return null;
  return box;
}

/** The row an element can be scrolled in, when it lies outside of what is visible there. False = it can't be reached at all. */
function hiddenIn(el: Element, box: DOMRect, seen: Seen): Element | null | false {
  for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
    let row = seen.sideways.get(at);
    if (row === undefined) {
      const how = getComputedStyle(at).overflowX;
      row = how === "visible" ? null : at.scrollWidth > at.clientWidth + 4 && (how === "auto" || how === "scroll") ? at : how === "hidden" || how === "clip" ? false : null;
      seen.sideways.set(at, row);
    }
    if (row === null) continue;
    const frame = at.getBoundingClientRect();
    if (box.right > frame.left + 8 && box.left < frame.right - 8) continue;
    return row;
  }
  return box.right <= 0 || box.left >= innerWidth ? false : null;
}

/** The window on top, or the whole page. Whatever lies behind it can't be chosen. */
export function topWindow(): HTMLElement {
  const seen = look();
  const open = [...document.querySelectorAll<HTMLElement>(WINDOWS)].filter((w) => !w.closest("[aria-hidden=true], [inert]") && shownBox(w, seen));
  return open.at(-1) ?? document.body;
}

type Thing = Place<HTMLElement> & { /** the row it has to be scrolled into view in */ row: Element | null };

function things(where: HTMLElement): Thing[] {
  const seen = look();
  const all: Thing[] = [];
  for (const el of where.querySelectorAll<HTMLElement>(THINGS)) {
    if (el.tabIndex < 0 || el instanceof HTMLVideoElement || (el as HTMLButtonElement).disabled || el.closest("[aria-hidden=true], [inert]")) continue;
    const box = shownBox(el, seen);
    if (!box) continue;
    const row = hiddenIn(el, box, seen);
    if (row !== false) all.push({ item: el, box, row });
  }
  return all;
}

export const inView = (box: DOMRect) => box.bottom > 0 && box.top < innerHeight;

/** Where to begin: what is marked for it or chosen already, else the first real thing in the page's main part or in the window. */
export function firstThing(where: HTMLElement): HTMLElement | null {
  const all = things(where).filter((t) => !t.row);
  const marked = all.find((t) => t.item.matches("[data-pad-first], [role=option][aria-selected=true]"));
  if (marked) return marked.item;
  const main = where === document.body ? where.querySelector("main") : null;
  const near = all.filter((t) => (!main || main.contains(t.item)) && inView(t.item.getBoundingClientRect()));
  const useful = near.find((t) => !/^(close|dismiss|mute|unmute|scroll)/i.test(t.item.getAttribute("aria-label") ?? ""));
  return (useful ?? near[0] ?? all[0])?.item ?? null;
}

/** The current one, when it is in this window and can still be seen. */
export function currentThing(where: HTMLElement): HTMLElement | null {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || el === document.body || !where.contains(el) || el instanceof HTMLVideoElement) return null;
  return shownBox(el, look()) ? el : null;
}

/** One step from the current thing. From something scrolled away it starts again with what is on the screen. */
export function stepFrom(where: HTMLElement, from: HTMLElement, to: Direction): HTMLElement | null {
  const box = from.getBoundingClientRect();
  if (!inView(box)) return firstThing(where);
  const sideways = to === "left" || to === "right";
  return nextPlace(
    box,
    things(where).filter((t) => t.item !== from && (!t.row || (sideways && t.row.contains(from)))),
    to,
  );
}

export function choose(el: HTMLElement) {
  el.focus({ preventScroll: true });
  const box = el.getBoundingClientRect();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const free = 96; // room for the bar at the top and the hints at the bottom
  const fits = box.top >= free && box.bottom <= innerHeight - free;
  // rows stop at whole cards by themselves: only the middle is sure to show all of one
  let row = el.parentElement;
  while (row && row !== document.body && !(row.scrollWidth > row.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(row).overflowX))) row = row.parentElement;
  const frame = row && row !== document.body ? row.getBoundingClientRect() : null;
  const cut = !!frame && (box.left < frame.left - 1 || box.right > frame.right + 1);
  el.scrollIntoView({ block: fits || box.height > innerHeight - 2 * free ? "nearest" : "center", inline: cut ? "center" : "nearest", behavior: calm ? "auto" : "smooth" });
}

/** What the right stick scrolls: the list the current thing is in, or the page. */
export function scrollerOf(where: HTMLElement): Element {
  for (let at: Element | null = currentThing(where) ?? where; at && at !== document.body; at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
    if (at === where) break;
  }
  const inside = where === document.body ? null : [...where.querySelectorAll("*")].find((e) => e.scrollHeight > e.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  return inside ?? document.scrollingElement ?? document.documentElement;
}

/** Writes like a keyboard does, so the page notices it. */
export function write(el: Writable, text: string) {
  const kind = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, "value")?.set?.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** One step of a slider: a twentieth of its way. */
export function slide(el: HTMLInputElement, to: "left" | "right") {
  const low = Number(el.min || 0);
  const high = Number(el.max || 100);
  const by = Math.max(Number(el.step) || 1, (high - low) / 20);
  const value = Math.max(low, Math.min(high, Number(el.value) + (to === "right" ? by : -by)));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, String(value));
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Closes the window on top the way Esc does, or with its own button. False = there is none. */
export function closeWindow(): boolean {
  const top = topWindow();
  if (top === document.body) return false;
  (currentThing(top) ?? top).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
  setTimeout(() => {
    if (!top.isConnected || topWindow() !== top) return;
    const buttons = things(top).map((t) => t.item);
    const close = buttons.find((b) => /^(close|dismiss)/i.test(b.getAttribute("aria-label") ?? "")) ?? buttons.find((b) => /^(close|cancel|not now|keep|back)/i.test(b.innerText.trim()));
    close?.click();
  }, 90);
  return true;
}
