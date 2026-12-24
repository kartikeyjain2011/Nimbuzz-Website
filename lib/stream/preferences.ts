import { useSyncExternalStore } from "react";
import type { PictureChoice } from "./pictureControl";
import { parseSize, screenSize } from "./video";

export type StreamPreferences = {
  /** "1920x1080", or "screen" for whatever screen the player is on. */
  size: string;
  fps: number;
  /** 0 = automatic */
  bitrateKbps: number;
  /** City in lower case, as the queue expects it; "auto" = no preference. */
  region: string;
};

export const defaults: StreamPreferences = { size: "1920x1080", fps: 60, bitrateKbps: 0, region: "auto" };

const KEY = "nimbus-stream-preferences";
const listeners = new Set<() => void>();
let current: StreamPreferences | null = null;

export function readPreferences(json: string | null): StreamPreferences {
  let v: Partial<Record<keyof StreamPreferences, unknown>> = {};
  try {
    v = JSON.parse(json ?? "{}") ?? {};
  } catch {}
  const within = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
  return {
    size: typeof v.size === "string" && (v.size === "screen" || parseSize(v.size)) ? v.size : defaults.size,
    fps: within(v.fps, 15, 480) ? v.fps : defaults.fps,
    bitrateKbps: within(v.bitrateKbps, 0, 1_000_000) ? v.bitrateKbps : defaults.bitrateKbps,
    region: typeof v.region === "string" && v.region ? v.region : defaults.region,
  };
}

export function getPreferences(): StreamPreferences {
  if (current) return current;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {}
  return (current = readPreferences(stored));
}

export function savePreferences(patch: Partial<StreamPreferences>) {
  current = { ...getPreferences(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // private window or full storage: still applies until the page closes
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const usePreferences = () => useSyncExternalStore(subscribe, getPreferences, () => defaults);

export function preferredPicture(): PictureChoice {
  const { size, fps, bitrateKbps } = getPreferences();
  return { size: parseSize(size) ?? screenSize(), fps, bitrateKbps };
}

/** What the session request asks for. The API knows sizes by their usual names; the exact size is set once connected. */
export function sessionPicture() {
  const { size, fps } = preferredPicture();
  const height = [720, 1080, 1440, 2160].find((h) => size.height <= h * 1.1) ?? 2160;
  return { resolution: `${height}p`, fps };
}
