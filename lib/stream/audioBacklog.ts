/**
 * Skips audio that is already stale when it arrives.
 *
 * A network pause delivers all of its audio at once. The browser plays every
 * packet, so sound stays late by the length of the pause until it has caught up:
 * 12-15 s after a 500 ms pause (Chrome 159). Video skips its own backlog, so the
 * two come apart. Dropping the backlog before the decoder keeps sound live; the
 * browser has already concealed the pause by then.
 */

/** Late enough to be a pause and not jitter, which the browser's own buffer absorbs. */
const MAX_LATE_MS = 100;
/** A backlog has been passed once audio is this close to live. */
const LIVE_MS = 40;
/** Skipping less than this is not worth a gap in the sound. */
const MIN_SKIP_MS = 60;
/**
 * A backlog arrives faster than real time (20 ms per packet). A late packet with
 * nothing right behind it means the path itself got slower, so it is played.
 */
const BACKLOG_GAP_MS = 10;
/** The path's normal delay is the smallest seen over the last one to two of these. */
const BASELINE_WINDOW_MS = 5_000;
const RTP_TICKS_PER_MS = 48;

export interface EncodedAudio {
  readonly timestamp?: number;
  getMetadata(): { rtpTimestamp?: number };
}

/** How late each packet is compared with the path's normal delay. */
export class LatenessTracker {
  private lastRtp: number | null = null;
  private mediaMs = 0;
  private windowStart = 0;
  private windowMin = Infinity;
  private previousMin = Infinity;

  push(arrivalMs: number, rtpTimestamp: number): number {
    // The difference survives the 32-bit timestamp wrapping around.
    if (this.lastRtp !== null) this.mediaMs += ((rtpTimestamp - this.lastRtp) | 0) / RTP_TICKS_PER_MS;
    this.lastRtp = rtpTimestamp;

    if (arrivalMs - this.windowStart >= BASELINE_WINDOW_MS) {
      this.previousMin = this.windowMin;
      this.windowMin = Infinity;
      this.windowStart = arrivalMs;
    }
    const transit = arrivalMs - this.mediaMs;
    this.windowMin = Math.min(this.windowMin, transit);
    return transit - Math.min(this.windowMin, this.previousMin);
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function skipAudioBacklog<T extends EncodedAudio>(
  readable: ReadableStream<T>,
  writable: WritableStream<T>,
  now: () => number = () => performance.now(),
): Promise<void> {
  const reader = readable.getReader();
  const writer = writable.getWriter();
  const tracker = new LatenessTracker();

  const read = async () => {
    const { value: frame, done } = await reader.read();
    if (done) return null;
    const rtp = frame.getMetadata().rtpTimestamp ?? frame.timestamp;
    return { frame, late: rtp === undefined ? 0 : tracker.push(now(), rtp) };
  };

  let next = read();
  let burst: { frame: T; late: number }[] = [];
  for (let current = await next; current; current = await next) {
    next = read();
    const live = current.late <= (burst.length > 0 ? LIVE_MS : MAX_LATE_MS);
    burst.push(current);
    if (!live && (await Promise.race([next.then(() => true), sleep(BACKLOG_GAP_MS).then(() => false)]))) continue;

    const skip = burst[0].late - current.late >= MIN_SKIP_MS;
    for (const { frame } of skip ? [current] : burst) await writer.write(frame);
    burst = [];
  }
}
