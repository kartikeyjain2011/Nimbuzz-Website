"use client";

import { useEffect, useRef } from "react";
import { onPadBack, setPadOwner, type PadOwner } from "@/lib/controller/owner";
import { applySettings, connectedPads, Hold, movePointer, PAD, PadReader, readPad, together, type Point } from "@/lib/controller/pad";
import { getControllerPreferences } from "@/lib/controller/preferences";
import type { View } from "./StoreWindow";

/** The machine's mouse and keys, for someone who has none. x and y are shares of its screen, `code` is a key as browsers name it. */
export type Hand = { point: (x: number, y: number) => void; press: (down: boolean) => void; wheel: (by: number) => void; tap: (code: string, shift: boolean) => void };

type Options = {
  /** `store`: it is the mouse in the store's window. `keys`: it chooses letters, and the right stick is the mouse. `game`: the
   *  game has it. `web`: it moves over this page's own buttons */
  mode: PadOwner;
  /** the part of the machine's screen that can be seen */
  view: View;
  hand: Hand;
  /** this page's buttons are in use although a store or a game is on */
  menu: boolean;
  onMenu: (open: boolean) => void;
  /** the keyboard on the screen is wanted */
  onKeys: () => void;
};

const MENU_MS = 700;
const WHEEL_MS = 90;

/** Passes the controller on to whoever is on the screen, and always leaves a way back to the page's own buttons. */
export function useControllerInStream({ mode, view, hand, menu, onMenu, onKeys }: Options) {
  const now = useRef({ view, hand, onMenu, onKeys });
  useEffect(() => {
    now.current = { view, hand, onMenu, onKeys };
  });

  useEffect(() => {
    setPadOwner(mode);
    return () => setPadOwner("web");
  }, [mode]);

  useEffect(() => {
    if (!menu) return;
    return onPadBack(() => {
      now.current.onMenu(false);
      return true;
    });
  }, [menu]);

  // in a game two buttons, held for a moment, open the session's own menu. Everything else is the game's
  useEffect(() => {
    if (mode !== "game") return;
    const hold = new Hold([PAD.view, PAD.menu], MENU_MS);
    const timer = setInterval(() => {
      if (hold.read(performance.now(), together(connectedPads().map(readPad)))) now.current.onMenu(true);
    }, 80);
    return () => clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (mode !== "store" && mode !== "keys") return;
    const typing = mode === "keys";
    const click = typing ? PAD.rs : PAD.a;
    const reader = new PadReader();
    reader.pause();
    let at: Point | null = null;
    let down = false;
    let before = 0;
    let wheel = 0;
    let loop = requestAnimationFrame(function tick(time) {
      loop = requestAnimationFrame(tick);
      const ms = Math.min(50, time - before);
      before = time;
      const pads = connectedPads();
      if (!pads.length || !document.hasFocus()) return;
      const { view: area, hand: mouse } = now.current;
      const state = applySettings(together(pads.map(readPad)), getControllerPreferences());
      const { pressed, held, move } = reader.read(time, state);
      const [x, y] = typing ? [state.analog[2], state.analog[3]] : state.analog;
      const from: Point = at ?? { x: area.x + area.w / 2, y: area.y + area.h / 2 };
      // the D-pad makes small steps, for the last bit to a small button
      const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
      const byPad = !typing && move && Math.hypot(x, y) < 0.3 ? step[move] : null;
      const to = byPad ? movePointer(from, byPad[0], byPad[1], 22, area) : movePointer(from, x, y, ms, area);
      if (to !== from) {
        at = to;
        mouse.point(to.x, to.y);
      }
      if (held.has(click) !== down) {
        down = !down;
        mouse.point(from.x, from.y);
        mouse.press(down);
      }
      if (typing) return;
      const scroll = state.analog[3];
      if (Math.abs(scroll) > 0.3 && time - wheel > WHEEL_MS) {
        wheel = time;
        mouse.wheel(scroll > 0 ? -1 : 1);
      }
      if (pressed.includes(PAD.menu)) now.current.onMenu(true);
      if (pressed.includes(PAD.y)) now.current.onKeys();
    });
    return () => {
      cancelAnimationFrame(loop);
      if (down) now.current.hand.press(false);
    };
  }, [mode]);
}
