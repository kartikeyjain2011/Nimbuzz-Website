import { savedSettings } from "../savedSettings";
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

const store = savedSettings("nimbus-stream-preferences", defaults, readPreferences);
export const getPreferences = store.get;
export const savePreferences = store.save;
export const usePreferences = store.useSettings;

/** The one picture of plans that don't choose. The rig refuses anything above it. */
export const FIXED_PICTURE: PictureChoice = { size: { width: 1920, height: 1080 }, fps: 60, bitrateKbps: 0 };

/** `locked`: what was saved in this browser, maybe by someone on another plan, doesn't count. */
export function preferredPicture(locked = false): PictureChoice {
  if (locked) return FIXED_PICTURE;
  const { size, fps, bitrateKbps } = getPreferences();
  return { size: parseSize(size) ?? screenSize(), fps, bitrateKbps };
}

/** What the session request asks for. The API knows sizes by their usual names; the exact size is set once connected. */
export function sessionPicture() {
  const { size, fps } = preferredPicture();
  // 16:10 has an eighth more lines and is the same size: 1920x1200 is 1080p, 2560x1600 is 1440p
  const height = [720, 1080, 1440, 2160].find((h) => size.height <= h * 1.125) ?? 2160;
  return { resolution: `${height}p`, fps };
}
