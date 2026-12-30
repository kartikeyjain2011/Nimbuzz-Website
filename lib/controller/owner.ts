import { useSyncExternalStore } from "react";
import type { PadFamily } from "./pad";

/**
 * Who gets what the controller does: the website, the store's window on the machine (as its mouse), the keyboard on the screen,
 * the game, or the test on the settings page. Always only one, or a jump in the game would also press a button behind it.
 */
export type PadOwner = "web" | "store" | "keys" | "game" | "test";

let owner: PadOwner = "web";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const padOwner = () => owner;
export function setPadOwner(next: PadOwner) {
  if (next === owner) return;
  owner = next;
  listeners.forEach((l) => l());
}
export const usePadOwner = () => useSyncExternalStore(subscribe, padOwner, () => "web" as const);

let hands: PadFamily | null = null;
const padInHands = () => hands;
/** The controller they are using right now. Null = they have a mouse, a keyboard or the screen under their fingers. */
export function setPadInHands(next: PadFamily | null) {
  if (next === hands) return;
  hands = next;
  listeners.forEach((l) => l());
}
export const usePadInHands = () => useSyncExternalStore(subscribe, padInHands, () => null);

const backs: (() => boolean)[] = [];
/** "Back" goes to the last one who asked for it. True = it was used up. */
export function onPadBack(handler: () => boolean) {
  backs.push(handler);
  return () => void backs.splice(backs.indexOf(handler), 1);
}
export const padBack = () => [...backs].reverse().some((back) => back());
