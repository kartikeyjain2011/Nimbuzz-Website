import { decode, encodeBitrate, encodeFps, encodeSize, explain, RESULT, sameSize, type Size, type VideoMode } from "./video";

/** What the player wants. `bitrateKbps` 0 = automatic. */
export type PictureChoice = { size: Size; fps: number; bitrateKbps: number };
export type PictureKind = keyof PictureChoice;

/** What the rig is really sending. Null = this rig didn't say, so it can't be changed either. */
export type Picture = {
  size: Size | null;
  sizes: VideoMode[];
  fps: number | null;
  maxFps: number | null;
  displayHz: number | null;
  bitrate: { limitKbps: number; targetKbps: number; minKbps: number; maxKbps: number } | null;
  /** Changes the rig hasn't answered yet. */
  changing: PictureKind[];
  notice: string | null;
};

export const noPicture: Picture = { size: null, sizes: [], fps: null, maxFps: null, displayHz: null, bitrate: null, changing: [], notice: null };

const NAMES = { size: "resolution", fps: "frame rate", bitrateKbps: "bitrate" } as const;
/** A size change restarts the display and the encoder; 4K takes the longest. */
const ANSWER_MS = 12_000;

/**
 * Changes the picture one step at a time. The rig refuses a second change while one is running, and the
 * frame rates it can offer depend on the size, so requests wait their turn: size, frame rate, bitrate.
 */
export class PictureControl {
  private picture = noPicture;
  private waiting: Partial<PictureChoice> = {};
  private asked: { kind: PictureKind; seq: number; timer: ReturnType<typeof setTimeout> } | null = null;
  private seq = 0;
  private restored = false;
  /** Restored choices: the closest match is fine there, so nobody has to hear about it. */
  private quiet = new Set<PictureKind>();

  constructor(
    private readonly send: (data: ArrayBuffer) => void,
    private readonly onChange: (picture: Picture) => void,
    /** Saved choice, applied once per connection: a new connection starts at the rig's own settings. */
    private readonly saved: () => PictureChoice,
  ) {}

  request(choice: Partial<PictureChoice>) {
    for (const kind of Object.keys(choice) as PictureKind[]) this.quiet.delete(kind);
    this.waiting = { ...this.waiting, ...choice };
    this.publish({ notice: null });
    this.next();
  }

  /** True when the message was about the picture. */
  receive(data: ArrayBuffer): boolean {
    const m = decode(data);
    if (!m || m.type === "game" || m.type === "seat") return false;

    if (m.type === "modes") {
      this.publish({ sizes: m.modes });
      return true;
    }

    const kind: PictureKind = m.type === "bitrate" ? "bitrateKbps" : m.type;
    const mine = m.seq !== 0 && this.asked?.kind === kind && this.asked.seq === m.seq;
    // a late answer to something we stopped waiting for
    if (m.seq !== 0 && !mine) return true;
    if (mine) this.settled();

    const silent = this.quiet.has(kind) && m.result === RESULT.clamped;
    const notice = mine ? { notice: silent ? null : explain(m.result, NAMES[kind]) } : {};
    if (m.type === "size") this.publish({ size: m.active, ...notice });
    else if (m.type === "fps") this.publish({ fps: m.active || null, maxFps: m.max || null, displayHz: m.displayHz || null, ...notice });
    else this.publish({ bitrate: { limitKbps: m.limitKbps, targetKbps: m.targetKbps, minKbps: m.minKbps, maxKbps: m.maxKbps }, ...notice });

    // the rig sends its bitrate last when a connection opens, so everything it supports is known by now
    if (m.type === "bitrate" && !this.restored) {
      this.restored = true;
      this.restore();
    }
    this.next();
    return true;
  }

  close() {
    this.settled();
    this.waiting = {};
  }

  private restore() {
    const { size, fps, bitrateKbps } = this.saved();
    const p = this.picture;
    // anything the player picked in the meantime wins; the size can change the frame rate, so that is always sent
    const wanted: Partial<PictureChoice> = {
      ...(p.size && !sameSize(p.size, size) ? { size } : {}),
      ...(p.fps ? { fps } : {}),
      ...(p.bitrate && p.bitrate.limitKbps !== bitrateKbps ? { bitrateKbps } : {}),
    };
    this.quiet = new Set((Object.keys(wanted) as PictureKind[]).filter((k) => this.waiting[k] === undefined));
    this.waiting = { ...wanted, ...this.waiting };
  }

  private next() {
    if (this.asked) return;
    const kind = (["size", "fps", "bitrateKbps"] as const).find((k) => this.waiting[k] !== undefined);
    if (!kind) return this.publish({});
    const seq = ++this.seq;
    const { size, fps, bitrateKbps } = this.waiting;
    delete this.waiting[kind];
    const timer = setTimeout(() => {
      this.asked = null;
      this.publish({ notice: `Your rig didn't answer the ${NAMES[kind]} change` });
      this.next();
    }, ANSWER_MS);
    this.asked = { kind, seq, timer };
    this.send(kind === "size" ? encodeSize(size!, seq) : kind === "fps" ? encodeFps(fps!, seq) : encodeBitrate(bitrateKbps!, seq));
    this.publish({});
  }

  private settled() {
    if (this.asked) clearTimeout(this.asked.timer);
    this.asked = null;
  }

  private publish(patch: Partial<Picture>) {
    const changing = [...(this.asked ? [this.asked.kind] : []), ...(Object.keys(this.waiting) as PictureKind[])];
    this.picture = { ...this.picture, ...patch, changing };
    this.onChange(this.picture);
  }
}
