import type { Size, VideoMode } from "./video";

/** Running totals of the picture, as the browser counts them. */
export type Frames = { received: number; decoded: number; dropped: number; lossPct: number; hidden: boolean };

const WATCH = 8;
const ENOUGH = 6;
/** After a change the picture needs a moment before it says anything again. */
const REST = 10;

/**
 * Notices a phone or laptop that can't keep up: the picture arrives whole, but the device shows clearly fewer frames than
 * it gets. One slow second is normal; most of eight in a row isn't. A bad connection looks different and isn't counted.
 */
export class DeviceLoad {
  private last: Frames | null = null;
  private seconds: boolean[] = [];
  private rest = 0;

  /** Once a second. True = it has been too much for a while. */
  add(now: Frames): boolean {
    const was = this.last;
    this.last = now;
    if (!was || now.received < was.received) return this.reset();
    // a tab in the background shows nothing on purpose
    if (now.hidden || was.hidden) return this.reset();
    if (this.rest > 0) {
      this.rest -= 1;
      return false;
    }
    const received = now.received - was.received;
    const missing = Math.max(received - (now.decoded - was.decoded), now.dropped - was.dropped);
    this.seconds = [...this.seconds, received >= 10 && now.lossPct <= 2 && missing / received > 0.15].slice(-WATCH);
    if (this.seconds.filter(Boolean).length < ENOUGH) return false;
    this.seconds = [];
    this.rest = REST;
    return true;
  }

  private reset() {
    this.seconds = [];
    return false;
  }
}

/** A bitrate a slow device copes with at this height, still good to look at. */
export const lightKbps = (height: number) => (height <= 720 ? 6_000 : height <= 1080 ? 10_000 : height <= 1440 ? 16_000 : 25_000);

/** The next smaller picture in the same shape that this rig offers, never below 720 lines. */
export function smaller(size: Size | null, sizes: VideoMode[]): Size | null {
  if (!size) return null;
  const same = (s: Size) => Math.abs(s.width / s.height - size.width / size.height) < 0.02;
  const [next] = sizes.filter((s) => s.height < size.height && s.height >= 720 && same(s)).sort((a, b) => b.height - a.height);
  return next ? { width: next.width, height: next.height } : null;
}
