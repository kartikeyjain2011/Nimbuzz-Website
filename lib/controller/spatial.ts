import type { Direction } from "./pad";

export type Box = { left: number; top: number; right: number; bottom: number };
export type Place<T> = { box: Box; item: T };

/** The same box, turned so that "right" is always the way to go. */
function turned(b: Box, to: Direction): Box {
  if (to === "right") return b;
  if (to === "left") return { left: -b.right, right: -b.left, top: b.top, bottom: b.bottom };
  if (to === "down") return { left: b.top, right: b.bottom, top: b.left, bottom: b.right };
  return { left: -b.bottom, right: -b.top, top: b.left, bottom: b.right };
}

const middle = (a: number, b: number) => (a + b) / 2;

/**
 * What someone means by "the next one to the right": in the same row first and as near as possible. Only when there is nothing
 * in the row, something above or below it. Null = there is nothing in that direction.
 */
export function nextPlace<T>(from: Box, places: Place<T>[], to: Direction): T | null {
  const f = turned(from, to);
  let best: T | null = null;
  let least = Infinity;
  for (const { box, item } of places) {
    const c = turned(box, to);
    // further on with both of its edges: neither what surrounds it nor what lies inside it
    if (c.left <= f.left + 1 || c.right <= f.right + 1 || middle(c.left, c.right) <= middle(f.left, f.right)) continue;
    const ahead = Math.max(0, c.left - f.right);
    const beside = Math.max(0, c.top - f.bottom, f.top - c.bottom);
    const off = Math.abs(middle(c.top, c.bottom) - middle(f.top, f.bottom));
    const cost = ahead + (beside > 0 ? 200 + beside * 3 : 0) + off * 0.3;
    if (cost < least) {
      least = cost;
      best = item;
    }
  }
  return best;
}
