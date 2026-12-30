import type { ControllerPreferences } from "./preferences";

/** Places of the buttons in the browser's standard layout, by the names of an Xbox controller. */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15, guide: 16 } as const;
export type PadButtonName = keyof typeof PAD;

/** Left stick x and y, right stick x and y (-1 to 1, down and right are positive), left and right trigger (0 to 1). */
export type PadAnalog = [number, number, number, number, number, number];
export type PadState = { buttons: boolean[]; analog: PadAnalog };
export const padAtRest: PadState = { buttons: [], analog: [0, 0, 0, 0, 0, 0] };

export type PadFamily = "xbox" | "playstation" | "nintendo";
/** Whose letters stand on the buttons. An unknown controller is shown like an Xbox one, as most of them copy it. */
export function padFamily(id: string): PadFamily {
  if (/\b054c\b|dual\s?sense|dual\s?shock|playstation|\bps[345]\b/i.test(id)) return "playstation";
  if (/\b057e\b|nintendo|joy-?con|switch pro|\bpro controller\b/i.test(id)) return "nintendo";
  return "xbox";
}
export const familyName: Record<PadFamily, string> = { xbox: "Xbox", playstation: "PlayStation", nintendo: "Nintendo" };

const between = (v: number, low: number, high: number) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : 0);

/** What the browser says, brought into one form. Only controllers with the standard layout can be read reliably. */
export function readPad(pad: Pick<Gamepad, "buttons" | "axes">): PadState {
  const trigger = (i: number) => {
    const b = pad.buttons[i];
    return b ? between(b.value || (b.pressed ? 1 : 0), 0, 1) : 0;
  };
  return {
    buttons: Array.from(pad.buttons, (b) => b.pressed),
    analog: [between(pad.axes[0], -1, 1), between(pad.axes[1], -1, 1), between(pad.axes[2], -1, 1), between(pad.axes[3], -1, 1), trigger(PAD.lt), trigger(PAD.rt)],
  };
}

/** All controllers that can be read: those with the standard layout. */
export const connectedPads = () => Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected && p.mapping === "standard");

/** Nothing until the edge of the zone, and from there on the whole way, without a jump. */
function withDeadZone(x: number, y: number, zone: number): [number, number] {
  const far = Math.hypot(x, y);
  if (far <= zone) return [0, 0];
  const by = Math.min(1, (far - zone) / (1 - zone)) / far;
  return [x * by, y * by];
}

/** The same controller after the player's own settings: on the website, in the test and in the game. */
export function applySettings(s: PadState, p: ControllerPreferences): PadState {
  if (!p.swapFace && !p.swapShoulders && !p.swapSticks && !p.invertLook && !p.deadZone) return s;
  const buttons = [...s.buttons];
  const analog: PadAnalog = [...s.analog];
  const swap = (a: number, b: number) => ([buttons[a], buttons[b]] = [buttons[b], buttons[a]]);
  if (p.swapFace) {
    swap(PAD.a, PAD.b);
    swap(PAD.x, PAD.y);
  }
  if (p.swapShoulders) {
    // a trigger is a way, a button is not: half of the way counts as pressed
    for (const [upper, lower, at] of [[PAD.lb, PAD.lt, 4], [PAD.rb, PAD.rt, 5]] as const) {
      const pulled = analog[at] > 0.5;
      analog[at] = buttons[upper] ? 1 : 0;
      buttons[lower] = buttons[upper];
      buttons[upper] = pulled;
    }
  }
  if (p.swapSticks) {
    [analog[0], analog[1], analog[2], analog[3]] = [analog[2], analog[3], analog[0], analog[1]];
    swap(PAD.ls, PAD.rs);
  }
  if (p.deadZone) {
    [analog[0], analog[1]] = withDeadZone(analog[0], analog[1], p.deadZone / 100);
    [analog[2], analog[3]] = withDeadZone(analog[2], analog[3], p.deadZone / 100);
  }
  if (p.invertLook) analog[3] = -analog[3] || 0;
  return { buttons, analog };
}

/** Several controllers steer the website together: it doesn't matter who picks the game. */
export function together(states: PadState[]): PadState {
  if (states.length < 2) return states[0] ?? padAtRest;
  const furthest = (i: number) => states.reduce((most, s) => (Math.abs(s.analog[i]) > Math.abs(most) ? s.analog[i] : most), 0);
  const count = Math.max(...states.map((s) => s.buttons.length));
  return { buttons: Array.from({ length: count }, (_, i) => states.some((s) => s.buttons[i])), analog: [furthest(0), furthest(1), furthest(2), furthest(3), furthest(4), furthest(5)] };
}

export type Direction = "up" | "down" | "left" | "right";
const TILT = 0.55;

/** Where the D-pad or the left stick points. Between two directions the stronger one counts. */
export function directionOf(s: PadState): Direction | null {
  if (s.buttons[PAD.up]) return "up";
  if (s.buttons[PAD.down]) return "down";
  if (s.buttons[PAD.left]) return "left";
  if (s.buttons[PAD.right]) return "right";
  const [x, y] = s.analog;
  if (Math.max(Math.abs(x), Math.abs(y)) < TILT) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
}

const FIRST_MS = 380;
const AGAIN_MS = 105;

export type PadMoves = { /** buttons that went down since the last look */ pressed: number[]; /** all that are down */ held: ReadonlySet<number>; /** one step, repeated while the direction is held */ move: Direction | null };

/** Turns "is held" into "was pressed", and a held direction into steps, first one and after a moment many. */
export class PadReader {
  private held = new Set<number>();
  private direction: Direction | null = null;
  private since = 0;
  private last = 0;
  private waiting = false;

  /** What is held now belonged to someone else, e.g. the game: it only counts again once it was let go. */
  pause() {
    this.waiting = true;
    this.held = new Set();
    this.direction = null;
  }

  read(now: number, s: PadState): PadMoves {
    const down = new Set<number>();
    s.buttons.forEach((pressed, i) => pressed && i !== PAD.lt && i !== PAD.rt && down.add(i));
    if (s.analog[4] > 0.5) down.add(PAD.lt);
    if (s.analog[5] > 0.5) down.add(PAD.rt);
    const to = directionOf(s);
    if (this.waiting) {
      if (down.size || to) return { pressed: [], held: new Set(), move: null };
      this.waiting = false;
    }
    const pressed = [...down].filter((i) => !this.held.has(i));
    this.held = down;
    let move: Direction | null = null;
    if (to !== this.direction) {
      this.direction = move = to;
      this.since = this.last = now;
    } else if (to && now - this.since >= FIRST_MS && now - this.last >= AGAIN_MS) {
      this.last = now;
      move = to;
    }
    return { pressed, held: down, move };
  }
}

/** True once these buttons have been held together for a while; once per hold. */
export class Hold {
  private since: number | null = null;
  private done = false;
  constructor(
    private readonly buttons: readonly number[],
    private readonly ms: number,
  ) {}

  read(now: number, s: PadState): boolean {
    if (!this.buttons.every((b) => s.buttons[b])) {
      this.since = null;
      this.done = false;
      return false;
    }
    this.since ??= now;
    if (this.done || now - this.since < this.ms) return false;
    return (this.done = true);
  }
}

export type Point = { x: number; y: number };
/** The stick as a mouse: slow near the middle, for small buttons, and across the whole picture in about a second. */
export function movePointer(at: Point, x: number, y: number, ms: number, area: { x: number; y: number; w: number; h: number }): Point {
  const far = Math.min(1, Math.hypot(x, y));
  if (far < 0.12) return at;
  const by = (far * far * ms) / 1000 / far;
  // the area is as wide as it is on a 16:9 screen, so both ways feel the same
  return {
    x: Math.max(area.x, Math.min(area.x + area.w, at.x + x * by * area.w)),
    y: Math.max(area.y, Math.min(area.y + area.h, at.y + ((y * by * area.w) / 9) * 16)),
  };
}
