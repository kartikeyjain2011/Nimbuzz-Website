"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Typed } from "@/lib/controller/keyboard";
import { padBack, padOwner, setPadInHands, setPadOwner, usePadInHands, usePadOwner } from "@/lib/controller/owner";
import { applySettings, connectedPads, PAD, padFamily, PadReader, readPad, together, type Direction, type PadFamily } from "@/lib/controller/pad";
import { choose, closeWindow, currentThing, firstThing, isSlider, isWritable, scrollerOf, slide, stepFrom, topWindow, write, type Writable } from "@/lib/controller/page";
import { getControllerPreferences, useControllerPreferences } from "@/lib/controller/preferences";
import { Keyboard } from "./Keyboard";
import { PadButton } from "./PadButton";

/** What LB and RB go through. */
const parts = ["/dashboard", "/dashboard/games", "/dashboard/library", "/dashboard/store", "/dashboard/settings"];

/** The keyboard on the screen for a field of this page. */
function FieldKeyboard({ field, family, swap, onDone }: { field: Writable; family: PadFamily; swap: boolean; onDone: () => void }) {
  const [text, setText] = useState(field.value);
  useEffect(() => {
    const follow = () => setText(field.value);
    field.addEventListener("input", follow);
    return () => field.removeEventListener("input", follow);
  }, [field]);
  const type = (t: Typed) => {
    if ("text" in t) return write(field, field.value + t.text);
    if (t.does === "erase") return write(field, field.value.slice(0, -1));
    if (t.does === "enter") field.form?.requestSubmit();
    onDone();
  };
  const secret = field instanceof HTMLInputElement && field.type === "password";
  const title = field.getAttribute("aria-label") ?? field.labels?.[0]?.innerText ?? field.getAttribute("placeholder") ?? "Text";
  return <Keyboard title={title} text={secret ? "•".repeat(text.length) : text} enter={field.form ? "Enter" : "Done"} family={family} swap={swap} onType={type} />;
}

/**
 * The whole website with a controller: a green frame shows where you are, the D-pad or the left stick moves it, and the usual
 * buttons do the usual things. It sleeps as long as no controller is used, and leaves it to the game while one is played.
 */
export function ControllerNav() {
  const router = useRouter();
  const pathname = usePathname();
  const prefs = useControllerPreferences();
  const owner = usePadOwner();
  const family = usePadInHands();
  const [field, setField] = useState<Writable | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  /** Where they were in a window, for when the one above it closes. */
  const were = useRef(new WeakMap<Element, HTMLElement>());

  const go = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    were.current.set(topWindow(), el);
    choose(el);
    // the frame glides to its new place, but follows without delay while the page scrolls
    if (frame.current) {
      frame.current.style.transition = "transform 130ms ease-out, width 130ms ease-out, height 130ms ease-out, border-radius 130ms";
      const now = frame.current;
      setTimeout(() => (now.style.transition = ""), 150);
    }
  }, []);

  /** Into a window: to where they were in it, or to its first thing. */
  const enter = useCallback(
    (where: HTMLElement) => {
      const before = were.current.get(where);
      go(before?.isConnected && where.contains(before) ? before : firstThing(where));
    },
    [go],
  );
  /** The thing they are at. When there is none yet it only shows where they are: nobody presses what they can't see. */
  const here = useCallback(
    (where: HTMLElement): HTMLElement | null => {
      const now = currentThing(where);
      if (!now) enter(where);
      return now;
    },
    [enter],
  );

  const done = useCallback(() => {
    setField((f) => {
      // a search shows what it found as a list below: that is where they want to go
      if (f) setTimeout(() => go((topWindow() !== document.body && firstThing(topWindow())) || f), 60);
      return null;
    });
  }, [go]);

  const move = useCallback(
    (to: Direction) => {
      const where = topWindow();
      const from = here(where);
      if (!from) return;
      if (isSlider(from) && (to === "left" || to === "right")) return slide(from, to);
      go(stepFrom(where, from, to));
    },
    [go, here],
  );

  const press = useCallback(
    (button: number) => {
      const where = topWindow();
      const inWindow = where !== document.body;
      switch (button) {
        case PAD.a: {
          const at = here(where);
          if (isWritable(at)) setField(at);
          else if (at instanceof HTMLSelectElement) {
            at.selectedIndex = (at.selectedIndex + 1) % at.options.length;
            at.dispatchEvent(new Event("change", { bubbles: true }));
          } else at?.click();
          return;
        }
        case PAD.b:
          // a question on top of the stream is answered before the stream's own menu closes
          if (inWindow && !where.matches("[data-pad-window]") && closeWindow()) return;
          if (padBack() || closeWindow()) return;
          if (pathname !== "/dashboard" && pathname !== "/") router.back();
          return;
        case PAD.y: {
          if (inWindow) return;
          const search = [...document.querySelectorAll<HTMLInputElement>('input[type="search"]')].find((i) => i.checkVisibility?.() ?? true);
          if (!search) return router.push("/dashboard/games");
          go(search);
          setField(search);
          return;
        }
        case PAD.lb:
        case PAD.rb: {
          if (inWindow || !pathname.startsWith("/dashboard")) return;
          const at = parts.findLastIndex((p) => pathname === p || pathname.startsWith(`${p}/`));
          router.push(parts[(at + (button === PAD.rb ? 1 : parts.length - 1)) % parts.length]);
          return;
        }
        case PAD.lt:
        case PAD.rt:
          scrollerOf(where).scrollBy({ top: (button === PAD.rt ? 0.8 : -0.8) * innerHeight, behavior: "smooth" });
          return;
        case PAD.menu: {
          if (inWindow) return;
          const opener = document.querySelector<HTMLElement>('[aria-label="Open menu"]');
          if (opener?.checkVisibility?.()) {
            opener.click();
            setTimeout(() => go(document.querySelector<HTMLElement>("aside nav a")), 520);
          } else go(document.querySelector<HTMLElement>("aside nav a.text-brand") ?? document.querySelector<HTMLElement>("aside nav a") ?? firstThing(document.body));
          return;
        }
        case PAD.guide:
          if (!inWindow) router.push("/dashboard");
      }
    },
    [go, here, pathname, router],
  );

  // always the newest versions, without starting the loop anew
  const now = useRef({ move, press });
  useEffect(() => {
    now.current = { move, press };
  });

  const on = prefs.web;
  useEffect(() => {
    const reader = new PadReader();
    let loop = 0;
    let before = 0;
    const tick = (at: number) => {
      const pads = connectedPads();
      loop = pads.length ? requestAnimationFrame(tick) : 0;
      const ms = Math.min(50, at - before);
      before = at;
      if (document.visibilityState !== "visible" || !document.hasFocus()) return reader.pause();
      const used = pads.find((p) => p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.5));
      if (used) setPadInHands(padFamily(used.id));
      const settings = getControllerPreferences();
      if (padOwner() !== "web" || !settings.web) return reader.pause();
      const state = applySettings(together(pads.map(readPad)), settings);
      const { pressed, move: to } = reader.read(at, state);
      const [, , x, y] = state.analog;
      const scrolls = Math.abs(y) > 0.2 || Math.abs(x) > 0.35;
      if (!pressed.length && !to && !scrolls) return;
      if (scrolls) {
        const where = topWindow();
        scrollerOf(where).scrollBy({ top: Math.abs(y) > 0.2 ? y * Math.abs(y) * ms * 1.9 : 0, behavior: "instant" });
      }
      if (to) now.current.move(to);
      for (const b of pressed) now.current.press(b);
    };
    const wake = () => {
      if (!loop && connectedPads().length) loop = requestAnimationFrame(tick);
    };
    wake();
    window.addEventListener("gamepadconnected", wake);
    return () => {
      window.removeEventListener("gamepadconnected", wake);
      cancelAnimationFrame(loop);
    };
  }, []);

  // the keyboard has the controller to itself
  useEffect(() => {
    if (!field) return;
    setPadOwner("keys");
    return () => setPadOwner("web");
  }, [field]);

  // a mouse, a key or a finger: the frame goes away until the controller is used again
  useEffect(() => {
    if (!family) return;
    const away = (e: Event) => {
      if (!e.isTrusted || (e instanceof MouseEvent && e.type === "mousemove" && Math.hypot(e.movementX, e.movementY) < 4)) return;
      setPadInHands(null);
      setField(null);
    };
    const events = ["mousemove", "pointerdown", "keydown"] as const;
    for (const name of events) window.addEventListener(name, away, true);
    return () => {
      for (const name of events) window.removeEventListener(name, away, true);
    };
  }, [family]);

  // the frame lies over the thing they are at, wherever it goes
  const showing = on && !!family && (owner === "web" || !!field);
  useEffect(() => {
    if (!showing) return;
    let top: HTMLElement | null = null;
    let loop = requestAnimationFrame(function follow() {
      loop = requestAnimationFrame(follow);
      const box = frame.current;
      if (!box) return;
      const where = topWindow();
      if (top && where !== top && !currentThing(where)) enter(where); // one has opened, or the one above it has closed
      top = where;
      const at = currentThing(where);
      if (!at) return void (box.style.opacity = "0");
      const r = at.getBoundingClientRect();
      const gap = 4;
      box.style.opacity = "1";
      box.style.width = `${r.width + 2 * gap}px`;
      box.style.height = `${r.height + 2 * gap}px`;
      box.style.transform = `translate(${r.left - gap}px, ${r.top - gap}px)`;
      const round = parseFloat(getComputedStyle(at).borderRadius) || 6;
      box.style.borderRadius = `${Math.min(round, r.height / 2) + gap}px`;
    });
    return () => cancelAnimationFrame(loop);
  }, [showing, enter]);

  // another page: begin at its first thing, as soon as it is there
  useEffect(() => {
    if (!showing) return;
    let tries = 20;
    const timer = setInterval(() => {
      const main = document.querySelector("main");
      const first = topWindow() === document.body && main && !main.contains(document.activeElement) ? firstThing(document.body) : null;
      if (first && main?.contains(first)) go(first);
      if (first || !--tries) clearInterval(timer);
    }, 150);
    return () => clearInterval(timer);
    // only when the page changes, not when the controller is picked up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!showing) return null;
  const hint = (name: Parameters<typeof PadButton>[0]["name"], text: string) => (
    <span className="flex items-center gap-1.5">
      <PadButton name={name} family={family} swap={prefs.swapFace} />
      {text}
    </span>
  );
  return createPortal(
    <>
      <style>{`:focus { outline: none !important }`}</style>
      <div ref={frame} aria-hidden data-pad-frame className="pointer-events-none fixed top-0 left-0 z-[99] opacity-0 shadow-[0_0_0_3px_#22C55E,0_0_24px_4px_rgba(34,197,94,0.45)]" />
      {field && <FieldKeyboard key={field.name || field.id} field={field} family={family} swap={prefs.swapFace} onDone={done} />}
      {prefs.hints && !field && (
        <p data-pad-hints className="pointer-events-none fixed right-3 bottom-3 z-[97] flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-x-4 gap-y-1.5 rounded-full bg-black/80 px-4 py-2 text-xs text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur-md">
          {hint("a", "Select")}
          {hint("b", "Back")}
          <span className="hidden items-center gap-4 sm:flex">
            {hint("y", "Search")}
            <span className="flex items-center gap-1.5">
              <PadButton name="lb" family={family} />
              <PadButton name="rb" family={family} />
              Sections
            </span>
            {hint("menu", "Menu")}
            {hint("rightStick", "Scroll")}
          </span>
        </p>
      )}
    </>,
    document.body,
  );
}
