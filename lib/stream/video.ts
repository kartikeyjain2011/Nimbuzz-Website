/**
 * Picture settings while a game is running: size, frame rate and bitrate.
 *
 * Messages on the reliable "control" DataChannel (id 0), little-endian. The rig answers every
 * request, and sends its state unasked (sequence 0) as soon as the channel opens.
 *
 *   browser → rig  0xC5 [fps f32][loss 0..1 f32][jitter ms f32][freezes u32]          17 B
 *   browser → rig  0xC8 [ver u8][fps u16][seq u32]                                     8 B
 *   rig → browser  0xC9 [ver][result][requested u16][active u16][max u16][display Hz u16][seq u32]  15 B
 *   browser → rig  0xCB [ver][width u16][height u16][seq u32]                         10 B
 *   rig → browser  0xCC [ver][result][requested w,h u16][active w,h u16][seq u32]     15 B
 *   browser → rig  0xCD [ver][limit kbps u32, 0 = automatic][seq u32]                 10 B
 *   rig → browser  0xCE [ver][result][limit][target][min][max u32][seq u32]           23 B
 *   rig → browser  0xCF [ver 2][count u8]{[width u16][height u16][n u8][fps u16 × n]}
 *   rig → browser  0xD0 [ver][state u8][seconds left u16][seconds allowed u16]         7 B, every second
 *   rig → browser  0xCA [ver][state u8]                                                3 B
 *                  state: 1 starting, 2 launcher open, 3 game running, 4 game closed
 */

export type Size = { width: number; height: number };
/** `fps`: the frame rates the rig's display really runs at this size. */
export type VideoMode = Size & { fps: number[] };

const VERSION = 1;
const TAG = { stats: 0xc5, setFps: 0xc8, fps: 0xc9, seat: 0xca, setSize: 0xcb, size: 0xcc, setBitrate: 0xcd, bitrate: 0xce, modes: 0xcf, game: 0xd0 } as const;

export const RESULT = { applied: 1, clamped: 2, unchanged: 3, unsupported: 64, busy: 65, stale: 66, protocol: 67, failed: 68 } as const;

export type RigMessage =
  | { type: "size"; result: number; requested: Size; active: Size; seq: number }
  | { type: "fps"; result: number; requested: number; active: number; max: number; displayHz: number; seq: number }
  | { type: "bitrate"; result: number; limitKbps: number; targetKbps: number; minKbps: number; maxKbps: number; seq: number }
  | { type: "modes"; modes: VideoMode[] }
  | { type: "game"; game: GameStatus }
  | { type: "seat"; room: SeatRoom };

/** Where the session room is. Older rigs never send this. */
export type SeatRoom = "starting" | "launcher" | "playing" | "exited";
const seatRooms: Record<number, SeatRoom> = { 1: "starting", 2: "launcher", 3: "playing", 4: "exited" };

/** Whether the rig sees a game running. Without one, the session ends when the time is up. */
export type GameStatus = { state: "waiting" | "running" | "over"; secondsLeft: number; allowedSeconds: number };
const gameStates: Record<number, GameStatus["state"]> = { 1: "waiting", 2: "running", 3: "over" };

function message(bytes: number, tag: number, write: (v: DataView) => void) {
  const v = new DataView(new ArrayBuffer(bytes));
  v.setUint8(0, tag);
  write(v);
  return v.buffer;
}

export const encodeSize = (s: Size, seq: number) =>
  message(10, TAG.setSize, (v) => {
    v.setUint8(1, VERSION);
    v.setUint16(2, s.width, true);
    v.setUint16(4, s.height, true);
    v.setUint32(6, seq, true);
  });

export const encodeFps = (fps: number, seq: number) =>
  message(8, TAG.setFps, (v) => {
    v.setUint8(1, VERSION);
    v.setUint16(2, fps, true);
    v.setUint32(4, seq, true);
  });

/** `kbps` 0 = let the rig follow the network. */
export const encodeBitrate = (kbps: number, seq: number) =>
  message(10, TAG.setBitrate, (v) => {
    v.setUint8(1, VERSION);
    v.setUint32(2, kbps, true);
    v.setUint32(6, seq, true);
  });

/** What the player sees, so the rig can lower the bitrate before the picture breaks. */
export function encodeStats(s: { fps: number; lossPct: number; jitterMs: number; freezes: number }) {
  // Math.min/max pass NaN through, so it needs its own guard
  const within = (n: number, max: number) => (Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0);
  return message(17, TAG.stats, (v) => {
    v.setFloat32(1, within(s.fps, 480), true);
    v.setFloat32(5, within(s.lossPct / 100, 1), true);
    v.setFloat32(9, within(s.jitterMs, 60_000), true);
    v.setUint32(13, within(s.freezes, 0xffffffff), true);
  });
}

/** Null for anything that isn't a complete message this version knows. */
export function decode(data: ArrayBuffer): RigMessage | null {
  if (data.byteLength < 3) return null;
  const v = new DataView(data);
  const tag = v.getUint8(0);
  if (v.getUint8(1) !== (tag === TAG.modes ? 2 : VERSION)) return null;
  const u16 = (at: number) => v.getUint16(at, true);
  const u32 = (at: number) => v.getUint32(at, true);
  const size = (at: number): Size => ({ width: u16(at), height: u16(at + 2) });
  const result = v.getUint8(2);

  switch (tag) {
    case TAG.size:
      return data.byteLength === 15 ? { type: "size", result, requested: size(3), active: size(7), seq: u32(11) } : null;
    case TAG.fps:
      return data.byteLength === 15 ? { type: "fps", result, requested: u16(3), active: u16(5), max: u16(7), displayHz: u16(9), seq: u32(11) } : null;
    case TAG.bitrate:
      return data.byteLength === 23 ? { type: "bitrate", result, limitKbps: u32(3), targetKbps: u32(7), minKbps: u32(11), maxKbps: u32(15), seq: u32(19) } : null;
    case TAG.modes: {
      const modes: VideoMode[] = [];
      let at = 3;
      for (let i = 0; i < v.getUint8(2); i++) {
        const rates = at + 5 <= data.byteLength ? v.getUint8(at + 4) : -1;
        if (rates < 0 || at + 5 + rates * 2 > data.byteLength) return null;
        modes.push({ ...size(at), fps: Array.from({ length: rates }, (_, n) => u16(at + 5 + n * 2)) });
        at += 5 + rates * 2;
      }
      return at === data.byteLength ? { type: "modes", modes } : null;
    }
    case TAG.game: {
      const state = gameStates[v.getUint8(2)];
      return state && data.byteLength === 7 ? { type: "game", game: { state, secondsLeft: u16(3), allowedSeconds: u16(5) } } : null;
    }
    case TAG.seat: {
      const room = seatRooms[v.getUint8(2)];
      return room && data.byteLength === 3 ? { type: "seat", room } : null;
    }
    default:
      return null;
  }
}

/** Why a pick didn't take effect as asked; null when it did. */
export function explain(result: number, what: "resolution" | "frame rate" | "bitrate"): string | null {
  switch (result) {
    case RESULT.applied:
    case RESULT.unchanged:
      return null;
    case RESULT.clamped:
      return `That ${what} isn't available in this session, so the closest one was used`;
    case RESULT.busy:
    case RESULT.stale:
      return `The ${what} is still changing. Try again in a moment`;
    case RESULT.failed:
      return `Your rig couldn't change the ${what}`;
    default:
      return `This rig can't change the ${what} while you play`;
  }
}

// ─── Choices ─────────────────────────────────────────────────────────────────

const BITRATES_KBPS = [2_000, 5_000, 8_000, 10_000, 15_000, 20_000, 25_000, 35_000, 50_000, 75_000, 100_000, 150_000];

export const sameSize = (a: Size | null | undefined, b: Size | null | undefined) => !!a && !!b && a.width === b.width && a.height === b.height;
export const sizeId = (s: Size) => `${s.width}x${s.height}`;

export function parseSize(id: string): Size | null {
  const m = /^(\d{3,5})x(\d{3,5})$/.exec(id);
  return m && { width: Number(m[1]), height: Number(m[2]) };
}

const names: Record<string, string> = { "1280x720": "720P (HD)", "1920x1080": "1080P (Full HD)", "2560x1440": "1440P (QHD)", "3840x2160": "4K (Ultra HD)" };
export const sizeText = (s: Size) => `${s.width} × ${s.height}`;
export const sizeLabel = (s: Size) => names[sizeId(s)] ?? sizeText(s);

/** Frame rates the plan allows and the rig's display really runs at this size. */
export const frameRates = (max: number | null, size: Size | null, modes: VideoMode[]) => (modes.find((m) => sameSize(m, size))?.fps ?? []).filter((f) => f <= (max ?? 0));

/** The most an automatic stream spends on this picture. The rig has the same table (sdk/video/PictureBitrate.h). */
export function pictureCeiling(size: Size | null, fps: number | null): number {
  const pixels = size ? size.width * size.height : 0;
  if (!pixels) return Infinity;
  const rate = fps ?? 60;
  const qhd = pixels <= 3840 * 1600;
  if (rate > 121) return qhd ? 55_000 : 65_000;
  if (pixels <= 1280 * 800) return rate > 61 ? 25_000 : 15_000;
  if (pixels <= 1920 * 1200) return rate > 61 ? 35_000 : 25_000;
  return qhd ? 35_000 : 45_000;
}

export const bitrates = (minKbps: number, maxKbps: number) => BITRATES_KBPS.filter((b) => b >= minKbps && b <= maxKbps);
export const mbps = (kbps: number) => `${Number((kbps / 1000).toFixed(1))} Mbps`;

/** This screen in physical pixels, long side first: games are landscape even on a phone. */
export function screenSize(): Size {
  const a = Math.round(window.screen.width * window.devicePixelRatio);
  const b = Math.round(window.screen.height * window.devicePixelRatio);
  return { width: Math.max(a, b), height: Math.min(a, b) };
}
