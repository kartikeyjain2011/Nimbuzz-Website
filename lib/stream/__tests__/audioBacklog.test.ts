import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LatenessTracker, skipAudioBacklog, type EncodedAudio } from "../audioBacklog";

interface Packet extends EncodedAudio {
  n: number;
}

const FRAME_MS = 20;
const rtpOf = (n: number, start = 0) => (start + n * FRAME_MS * 48) >>> 0;

/** Feeds packets at the given arrival times and returns the ones that got through. */
async function play(
  arrivals: number[],
  metadata: (n: number) => { rtpTimestamp?: number } = (n) => ({ rtpTimestamp: rtpOf(n) }),
): Promise<number[]> {
  const played: number[] = [];
  let input!: ReadableStreamDefaultController<Packet>;
  const readable = new ReadableStream<Packet>({ start: (controller) => void (input = controller) });
  const writable = new WritableStream<Packet>({ write: (p) => void played.push(p.n) });
  const finished = skipAudioBacklog(readable, writable, () => Date.now());
  const start = Date.now();
  for (const [n, at] of arrivals.entries()) {
    await vi.advanceTimersByTimeAsync(start + at - Date.now());
    input.enqueue({ n, getMetadata: () => metadata(n) });
  }
  await vi.advanceTimersByTimeAsync(1_000);
  input.close();
  await finished;
  return played;
}

const all = (count: number) => Array.from({ length: count }, (_, i) => i);
const onTime = (count: number) => all(count).map((n) => n * FRAME_MS);
/** Nothing arrives before `until`; what was due by then arrives together. */
const paused = (arrivals: number[], from: number, until: number) =>
  arrivals.map((at) => (at >= from && at < until ? until : at));

describe("skipAudioBacklog", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("plays everything on a steady network", async () => {
    expect(await play(onTime(200))).toEqual(all(200));
  });

  it("plays everything through ordinary Wi-Fi jitter", async () => {
    let arrivals = onTime(300);
    for (let at = 200; at < 6_000; at += 200) arrivals = paused(arrivals, at, at + 90);
    expect(await play(arrivals)).toEqual(all(300));
  });

  it("skips to live after a pause", async () => {
    const played = await play(paused(onTime(300), 2_000, 2_500));
    const resumed = played.find((n) => n >= 100)!;
    expect(resumed * FRAME_MS).toBeGreaterThanOrEqual(2_500 - 60);
    expect(played).toEqual([...all(100), ...all(300).slice(resumed)]);
  });

  it("skips to live when a trickle ends in a burst", async () => {
    // One packet every 60 ms from 2 s to 3.5 s, then everything still queued at once.
    const arrivals = onTime(300).map((at, n) => (at < 2_000 || at >= 3_500 ? at : Math.min(3_500, 2_000 + (n - 100) * 60)));
    const played = await play(arrivals);
    const resumed = played.find((n) => n >= 125)!;
    expect(resumed * FRAME_MS).toBeGreaterThanOrEqual(3_500 - 60);
    expect(played.slice(0, 125)).toEqual(all(125));
  });

  it("keeps playing when the path becomes permanently slower", async () => {
    const arrivals = onTime(300).map((at) => (at < 2_000 ? at : at + 150));
    expect(await play(arrivals)).toEqual(all(300));
  });

  it("does not drop packets that arrive in pairs on a congested path", async () => {
    const arrivals = onTime(300).map((at, n) => (at < 2_000 ? at : at + 150 + (n % 2 === 0 ? FRAME_MS : 0)));
    expect(await play(arrivals)).toEqual(all(300));
  });

  it("survives the RTP timestamp wrapping around", async () => {
    const metadata = (n: number) => ({ rtpTimestamp: rtpOf(n, 2 ** 32 - 50 * FRAME_MS * 48) });
    expect(await play(onTime(200), metadata)).toEqual(all(200));
  });

  it("plays everything when the browser gives no RTP timestamp", async () => {
    expect(await play(paused(onTime(200), 1_000, 1_500), () => ({}))).toEqual(all(200));
  });
});

describe("LatenessTracker", () => {
  it("does not mistake clock drift for lateness", () => {
    // The sender's audio clock runs 200 ppm slow for an hour.
    const tracker = new LatenessTracker();
    let worst = 0;
    for (const n of all(180_000)) worst = Math.max(worst, tracker.push(n * FRAME_MS * 1.0002, rtpOf(n)));
    expect(worst).toBeLessThan(5);
  });
});
