/** The stream's picture as 32 × 18 brightness values, 0 to 255: enough to see whether something is there and whether it changed. */
export const LOOK = { width: 32, height: 18 } as const;

export function brightness(rgba: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) out.push(0.3 * rgba[i] + 0.59 * rgba[i + 1] + 0.11 * rgba[i + 2]);
  return out;
}

const mean = (v: number[]) => v.reduce((sum, n) => sum + n, 0) / (v.length || 1);
const apart = (a: number[], b: number[]) => mean(a.map((n, i) => Math.abs(n - (b[i] ?? 0))));

/** Black, or the machine's own waiting screen with one line of text on it (measured: 0.1). A white logo on 1% of a black screen has 2.6. */
const DARK = 2;
/** Closer than this is still the store's window, perhaps with a small message on it. */
const SAME = 8;
/** One bright frame between two windows isn't the game. */
const SURE_MS = 600;
/** The game was there before we looked, or it really is that dark: then it's shown as it is. */
const SAME_MS = 8_000;
const DARK_MS = 30_000;

/**
 * Is the game's own picture on the screen? Between the store's yes and the game there are the store's window, black screens
 * and changes of the display. Nobody should have to look at those, or wonder whether anything is happening.
 */
export class FirstPicture {
  private before: number[] | null = null;
  private startedAt: number | null = null;
  private since: number | null = null;

  /** `started`: the game's program is there. Until then this only remembers what the screen looks like without it. */
  look(now: number, picture: number[], started: boolean): boolean {
    if (!started) {
      this.before = picture;
      this.startedAt = this.since = null;
      return false;
    }
    this.startedAt ??= now;
    const waited = now - this.startedAt;
    const dark = mean(picture) < DARK;
    if (dark || (this.before && apart(picture, this.before) < SAME)) {
      this.since = null;
      return waited >= (dark ? DARK_MS : SAME_MS);
    }
    this.since ??= now;
    return now - this.since >= SURE_MS;
  }
}
