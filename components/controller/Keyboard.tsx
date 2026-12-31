"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { keyAt, keysOf, moveKey, pressKey, ROWS, startKeyboard, WIDTH, type KeyAction, type KeyboardState, type Typed } from "@/lib/controller/keyboard";
import { markOf, type MarkName } from "@/lib/controller/marks";
import { applySettings, connectedPads, PAD, PadReader, readPad, together, type PadFamily } from "@/lib/controller/pad";
import { getControllerPreferences } from "@/lib/controller/preferences";

type Props = {
  /** whose field it types into */
  title: string;
  /** what is there so far. Left out = that isn't ours to see */
  text?: string;
  /** what the big key does, e.g. "Sign in" */
  enter: string;
  /** there are other fields to go to */
  fields?: boolean;
  /** whose buttons to print on the keys. Null = no controller, it's used with a finger or a mouse */
  family: PadFamily | null;
  swap: boolean;
  onType: (typed: Typed) => void;
};

/** The buttons that do the same without going there. */
const shortcuts: Record<KeyAction, MarkName> = { shift: "lt", signs: "rt", space: "y", erase: "x", previous: "lb", next: "rb", enter: "menu", close: "b" };
const byButton: Record<number, KeyAction> = { [PAD.lt]: "shift", [PAD.rt]: "signs", [PAD.y]: "space", [PAD.x]: "erase", [PAD.lb]: "previous", [PAD.rb]: "next", [PAD.menu]: "enter", [PAD.b]: "close" };
const AGAIN_AFTER_MS = 420;
const AGAIN_MS = 70;

/** Tools that record visits would see which keys light up. They stop here, and stay off until the page is loaded anew. */
function stopRecorders() {
  (window as unknown as { clarity?: (what: string) => void }).clarity?.("stop");
}

/**
 * A keyboard on the screen. It is drawn as one picture instead of made of buttons: no element of the page ever says which key
 * was chosen, so nothing that watches the page can read along. What is typed goes on to `onType` letter by letter and isn't kept.
 */
export function Keyboard({ title, text, enter, fields = false, family, swap, onType }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<KeyboardState>(() => startKeyboard(fields));
  const [size, setSize] = useState({ width: 0, height: 0 });
  const now = useRef({ state, onType, fields });
  useEffect(() => {
    now.current = { state, onType, fields };
  });
  useEffect(stopRecorders, []);

  const put = useCallback((next: KeyboardState) => {
    now.current.state = next; // two presses can come before the next drawing
    setState(next);
  }, []);
  const hit = useCallback(
    (at: number) => {
      const { state: s, onType: tell, fields: more } = now.current;
      const { state: next, typed } = pressKey(s, at, more);
      put(next);
      if (typed) tell(typed);
    },
    [put],
  );
  const doIt = useCallback(
    (what: KeyAction) => {
      const { state: s, fields: more } = now.current;
      const at = keysOf(s.page, more).findIndex((k) => k.does === what);
      if (at < 0) return;
      const { state: next, typed } = pressKey(s, at, more);
      // a shortcut leaves them where they are, except when all keys change
      put({ ...next, at: next.page === s.page ? s.at : next.at });
      if (typed) now.current.onType(typed);
    },
    [put],
  );

  // the controller: the D-pad or the left stick chooses, everything else has its own button
  useEffect(() => {
    const reader = new PadReader();
    reader.pause();
    let erasing = 0;
    let last = 0;
    let loop = requestAnimationFrame(function tick(at) {
      loop = requestAnimationFrame(tick);
      const pads = connectedPads();
      if (!pads.length || !document.hasFocus()) return;
      const { pressed, held, move } = reader.read(at, applySettings(together(pads.map(readPad)), getControllerPreferences()));
      if (move) put(moveKey(now.current.state, move, now.current.fields));
      for (const b of pressed) {
        if (b === PAD.a) hit(now.current.state.at);
        else if (byButton[b]) doIt(byButton[b]);
      }
      // held, it goes on deleting like a real one
      if (!held.has(PAD.x)) erasing = 0;
      else if (!erasing) erasing = last = at;
      else if (at - erasing > AGAIN_AFTER_MS && at - last > AGAIN_MS) {
        last = at;
        doIt("erase");
      }
    });
    return () => cancelAnimationFrame(loop);
  }, [doIt, hit, put]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d");
    if (!el || !pen || !size.width) return;
    const sharp = window.devicePixelRatio || 1;
    el.width = Math.round(size.width * sharp);
    el.height = Math.round(size.height * sharp);
    pen.scale(sharp, sharp);
    pen.textBaseline = "middle";
    const face = getComputedStyle(el).fontFamily;
    const unit = size.width / WIDTH;
    const row = size.height / ROWS;
    const words: Record<KeyAction, string> = { shift: "⇧", signs: state.page === "letters" ? "#+=" : "abc", space: "Space", erase: "⌫", previous: "← Field", next: "Field →", enter, close: "Close" };
    keysOf(state.page, fields).forEach((k, i) => {
      const [x, y, w, h] = [k.x * unit + 3, k.y * row + 3, k.w * unit - 6, row - 6];
      const chosen = !!family && i === state.at;
      const on = k.does === "shift" && state.shift !== "off";
      pen.beginPath();
      pen.roundRect(x, y, w, h, 8);
      pen.fillStyle = chosen ? "#16A34A" : k.does === "enter" ? "rgba(22,163,74,0.5)" : on ? "rgba(34,197,94,0.3)" : k.does ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.11)";
      pen.fill();
      if (chosen || on) {
        pen.lineWidth = chosen ? 2.5 : 1.5;
        pen.strokeStyle = chosen ? "#86EFAC" : "#22C55E";
        pen.stroke();
      }
      const word = k.does ? (k.does === "shift" && state.shift === "lock" ? "⇪" : words[k.does]) : k.text!.length === 1 && state.shift !== "off" ? k.text!.toUpperCase() : k.text!;
      const small = unit < 48;
      pen.font = `${k.text?.length === 1 ? 400 : 500} ${k.text?.length === 1 ? (small ? 17 : 20) : small ? 11 : 13}px ${face}`;
      pen.fillStyle = "#FFFFFF";
      const mark = family && k.does ? markOf(family, shortcuts[k.does], swap) : null;
      const long = pen.measureText(word).width;
      if (!mark || w < long + 34) {
        pen.textAlign = "center";
        pen.fillText(word, x + w / 2, y + h / 2 + 1);
        return;
      }
      pen.font = `700 10px ${face}`;
      const wide = Math.max(20, pen.measureText(mark.text).width + 10);
      const from = x + (w - long - 7 - wide) / 2;
      pen.beginPath();
      pen.roundRect(from + long + 7, y + h / 2 - 10, wide, 20, mark.color ? 10 : 5);
      pen.fillStyle = "rgba(0,0,0,0.55)";
      pen.fill();
      pen.lineWidth = 1;
      pen.strokeStyle = pen.fillStyle = mark.color ?? "#E5E5E5";
      pen.stroke();
      pen.textAlign = "center";
      pen.fillText(mark.text, from + long + 7 + wide / 2, y + h / 2 + 0.5);
      pen.textAlign = "left";
      pen.font = `500 ${small ? 11 : 13}px ${face}`;
      pen.fillStyle = "#FFFFFF";
      pen.fillText(word, from, y + h / 2 + 1);
    });
  }, [state, size, fields, family, swap, enter]);

  // a finger or a mouse: the key counts when it goes down, and deleting goes on while it is held
  const again = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stop = () => clearTimeout(again.current);
  useEffect(() => stop, []);
  const touch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const at = keyAt(((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * ROWS, state, fields);
    if (at < 0) return;
    hit(at);
    if (keysOf(state.page, fields)[at].does !== "erase") return;
    const more = () => {
      doIt("erase");
      again.current = setTimeout(more, AGAIN_MS);
    };
    again.current = setTimeout(more, AGAIN_AFTER_MS);
  };

  return (
    <div role="group" aria-label={`Keyboard: ${title}`} data-clarity-mask="true" className="fixed inset-x-0 bottom-0 z-[98] flex justify-center p-2 select-none sm:p-4">
      <div className="w-full max-w-[760px] animate-[slide-in_220ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-2xl bg-[#000C1D]/95 p-2 shadow-2xl outline outline-1 -outline-offset-1 outline-white/25 backdrop-blur-xl sm:p-3">
        <p className="flex h-8 items-center gap-2 overflow-hidden px-1.5 text-sm text-white">
          <span className="shrink-0 text-xs text-[#9BA6B5]">{title}</span>
          {text !== undefined && (
            <>
              <span className="min-w-0 truncate" dir="ltr">
                {text}
              </span>
              <span aria-hidden className="h-4 w-0.5 shrink-0 animate-pulse bg-brand" />
            </>
          )}
        </p>
        <canvas ref={canvas} onPointerDown={touch} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} className="block h-[252px] w-full touch-none font-display sm:h-[288px]" />
      </div>
    </div>
  );
}
