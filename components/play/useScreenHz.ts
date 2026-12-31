"use client";

import { useEffect, useState } from "react";

const COMMON = [60, 75, 90, 100, 120, 144, 160, 165, 180, 190, 200, 240, 280, 360, 480];

/** From the time between two drawn frames: the usual rate it's closest to, or the plain number. */
export function screenHz(gapsMs: number[]): number | null {
  if (gapsMs.length < 10) return null;
  const middle = [...gapsMs].sort((a, b) => a - b)[Math.floor(gapsMs.length / 2)];
  const hz = 1000 / middle;
  return COMMON.find((c) => Math.abs(c - hz) / c < 0.02) ?? Math.round(hz);
}

/** How many frames a second the player's own screen shows; browsers don't tell, so it's measured once. */
export function useScreenHz() {
  const [hz, setHz] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const gaps: number[] = [];
    const tick = (now: number) => {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 90) frame = requestAnimationFrame(tick);
      else setHz(screenHz(gaps));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return hz;
}
