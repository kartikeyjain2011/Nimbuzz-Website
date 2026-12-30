/** Messages as the rig builds them (WebRTCServerSessionImpl.cpp), for the tests. */
const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 0xff);
const u16 = (n: number) => le(n, 2);
const u32 = (n: number) => le(n, 4);
const wire = (...parts: (number | number[])[]) => new Uint8Array(parts.flat()).buffer;

export const bytes = (b: ArrayBuffer) => [...new Uint8Array(b)];
export const seqOf = (b: ArrayBuffer) => new DataView(b).getUint32(b.byteLength - 4, true);

type Pair = [number, number];
export const sizeState = (asked: Pair, active: Pair, seq: number, result = 1) => wire(0xcc, 1, result, asked.flatMap(u16), active.flatMap(u16), u32(seq));
export const fpsState = (fps: number, max: number, hz: number, seq: number, result = 1) => wire(0xc9, 1, result, u16(fps), u16(fps), u16(max), u16(hz), u32(seq));
export const bitrateState = (limit: number, seq: number, result = 1) => wire(0xce, 1, result, u32(limit), u32(20_000), u32(1_000), u32(150_000), u32(seq));
export const modes = (...list: [number, number, number[]][]) => wire(0xcf, 2, list.length, ...list.map(([w, h, fps]) => [...u16(w), ...u16(h), fps.length, ...fps.flatMap(u16)]));
export const gameState = (state: number, left: number, allowed = 300) => wire(0xd0, 1, state, u16(left), u16(allowed));
export const seatState = (state: number) => wire(0xca, 1, state);
