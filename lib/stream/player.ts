import { inWordsOf, reachedByRelay } from "./compat";
import { AdaptivePicture, initialPicture, type LivePicture } from "./adaptivePicture";
import { DeviceLoad, lightKbps, smaller } from "./deviceLoad";
import { InputCapture } from "./input";
import { delivery } from "./linkBudget";
import type { PictureChoice } from "./pictureControl";
import { between, type StreamQuality, type Totals } from "./quality";
import { createSignaling, type Signaling, type StreamDescriptor } from "./signaling";
import { decode, encodeStats, type GameStatus, type SeatRoom, type Size } from "./video";

export type StreamStats = {
  fps: number;
  pingMs: number;
  lossPct: number;
  jitterMs: number;
  bitrateKbps: number;
  /** Size of the picture that arrives, e.g. 1920 × 1080. */
  width: number;
  height: number;
  codec: string;
  freezes: number;
};

export type PlayerState = {
  phase: "connecting" | "playing" | "reconnecting" | "failed" | "ended";
  /** Why it failed or ended, or what it's waiting for. */
  message: string;
  /** The game has the mouse. */
  captured: boolean;
  gamepad: boolean;
  /** The browser won't play sound until the player clicks. */
  soundBlocked: boolean;
  picture: LivePicture;
  stats: StreamStats | null;
  /** Null until the rig says so: older rigs don't watch for a game. */
  game: GameStatus | null;
  /** Null until the game seat says so: preparing, launcher, in game, or closed. */
  room: SeatRoom | null;
  /** This device can't keep up, and this smaller picture would help. The player decides. */
  offer: Size | null;
};

export const startState: PlayerState = { phase: "connecting", message: "", captured: false, gamepad: false, soundBlocked: false, picture: initialPicture, stats: null, game: null, room: null, offer: null };

type Options = {
  sessionId: string;
  video: HTMLVideoElement;
  /** Asked before every attempt, because a pass works only once and not for long. Null = the session is over. */
  stream: () => Promise<StreamDescriptor | null>;
  picture: () => PictureChoice;
  /** Keys the page keeps for itself instead of sending them to the game. */
  keepKey: (e: KeyboardEvent) => boolean;
  /** May a click give the mouse to the game? Left out = yes. */
  lockMouse?: () => boolean;
  /** Is it the game's turn with the controllers? Left out = always. */
  pads?: () => boolean;
  onChange: (state: PlayerState) => void;
  onNotice: (message: string) => void;
};

/** Agreed channel numbers; the rig opens the same ones. */
const CHANNEL = { control: 0, input: 1 } as const;
const ANSWER_MS = 20_000;
/** Windows on a fresh rig is still starting when the API already says "running". */
const FIRST_CONNECT_MS = 180_000;
const RECONNECT_MS = 60_000;
const STUN: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

/** One play session: connects to the rig, keeps it connected, shows picture and sound, sends input. */
export class StreamPlayer {
  private state = startState;
  private closed = false;
  private link: Link | null = null;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  /** They said no to a smaller picture: not asked again in this session. */
  private refused = false;
  private giveUpAt = Date.now() + FIRST_CONNECT_MS;

  constructor(private readonly opts: Options) {
    void this.connect();
  }

  setPicture(choice: Partial<PictureChoice>) {
    this.link?.picture.request(choice);
  }

  /** Their answer to the offer of a smaller picture. */
  answerOffer(yes: boolean) {
    const { offer } = this.state;
    if (yes && offer) this.setPicture({ size: offer });
    this.refused ||= !yes;
    this.publish({ offer: null });
  }

  /** The device shows clearly fewer frames than it gets: first a lighter stream, and if that isn't enough a smaller picture. */
  private tooMuch(stats: StreamStats) {
    const { picture } = this.state;
    const light = lightKbps(stats.height);
    if (picture.bitrate?.selectedKbps === 0 && picture.bitrate.limitKbps > light && stats.bitrateKbps > light) {
      this.link?.picture.lighten(light);
      return this.opts.onNotice("Your device was falling behind, so we made the stream lighter.");
    }
    const offer = this.refused || this.state.offer ? null : smaller(picture.size, picture.sizes);
    if (offer) this.publish({ offer });
  }

  /** What arrived since the last time this was asked, and the frame rate the rig was set to. Null = nothing measured. */
  takeQuality(): StreamQuality | null {
    const quality = this.link?.takeQuality();
    const targetFps = this.state.picture.fps;
    return quality ? { ...quality, ...(targetFps && { targetFps }) } : null;
  }

  /** What this stream got through the line since the last time this was asked, for the API that sees all streams on it. */
  takeLink() {
    const { picture, stats } = this.state;
    const got = this.link?.takeLink();
    return got && picture.fps && stats?.height ? { ...got, targetFps: Math.round(picture.fps), height: stats.height } : null;
  }

  /** The part of the line this stream may use. Null = it has the line to itself. */
  shareLine(share: { capKbps: number; version: number } | null) {
    this.link?.picture.shareLine(share);
  }

  /** Browsers may refuse sound until the player clicks; the picture then plays without it. */
  async playSound() {
    const { video } = this.opts;
    video.muted = false;
    try {
      await video.play();
    } catch (e) {
      // anything else is a play() replaced by a newer one
      if ((e as Error).name !== "NotAllowedError") return;
      video.muted = true;
      await video.play().catch(() => {});
    }
    this.publish({ soundBlocked: video.muted });
  }

  /** The machine's mouse and keys, for a player who holds a controller or a phone. */
  readonly hand = {
    point: (x: number, y: number) => this.link?.input?.point(x, y),
    press: (down: boolean) => this.link?.input?.press(down),
    wheel: (by: number) => this.link?.input?.wheel(by),
    tap: (code: string, shift: boolean) => this.link?.input?.tap(code, shift),
  };

  /** Gives mouse and keyboard back to the page and lets go of every held key. */
  release() {
    this.link?.input?.release();
  }

  /** The mouse goes to the game, as after a click into it. Browsers only allow that right after a click or a key. */
  capture() {
    this.link?.input?.requestPointerLock();
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    this.link?.close();
    this.link = null;
  }

  private async connect() {
    let stream: StreamDescriptor | null;
    try {
      stream = await this.opts.stream();
    } catch (e) {
      return this.again((e as Error).message);
    }
    if (this.closed) return;
    if (!stream) return this.finish("ended", "");

    const link: Link = new Link(this.opts, stream, {
      change: (patch) => this.link === link && this.publish(patch),
      tooMuch: (stats) => this.link === link && this.tooMuch(stats),
      connected: () => {
        if (this.link !== link) return;
        this.attempt = 0;
        this.giveUpAt = Infinity;
        this.publish({ phase: "playing", message: "" });
        void this.playSound();
      },
      unstable: () => this.link === link && this.publish({ phase: "reconnecting", message: "Your connection is unstable" }),
      lost: (message) => this.link === link && this.again(message),
      over: (phase, message) => this.link === link && this.finish(phase, message),
    });
    this.link = link;
    void link.open();
  }

  private again(message: string) {
    if (this.closed) return;
    this.link?.close();
    this.link = null;
    const wasPlaying = this.giveUpAt === Infinity;
    if (wasPlaying) this.giveUpAt = Date.now() + RECONNECT_MS;
    if (Date.now() > this.giveUpAt) return this.finish("failed", message);
    const phase = wasPlaying || this.state.phase === "reconnecting" ? "reconnecting" : "connecting";
    this.publish({ phase, message, captured: false, gamepad: false, stats: null, picture: initialPicture });
    this.retry = setTimeout(() => void this.connect(), Math.min(5000, 1000 * ++this.attempt));
  }

  private finish(phase: "failed" | "ended", message: string) {
    if (this.closed) return;
    this.close();
    // the page still has to say why: `game` tells a session without a game from any other end
    this.state = { ...startState, phase, message, game: this.state.game, room: this.state.room };
    this.opts.onChange(this.state);
  }

  private publish(patch: Partial<PlayerState>) {
    if (this.closed) return;
    const notice = patch.picture?.notice;
    if (notice && notice !== this.state.picture.notice) this.opts.onNotice(notice);
    this.state = { ...this.state, ...patch };
    this.opts.onChange(this.state);
  }
}

type LinkEvents = {
  change: (patch: Partial<PlayerState>) => void;
  tooMuch: (stats: StreamStats) => void;
  connected: () => void;
  unstable: () => void;
  lost: (message: string) => void;
  over: (phase: "failed" | "ended", message: string) => void;
};

/** A single connection. When it breaks it is thrown away: a dead WebRTC connection can't be resumed. */
class Link {
  readonly picture: AdaptivePicture;
  input: InputCapture | null = null;

  private readonly pc: RTCPeerConnection;
  private readonly relayed: boolean;
  private readonly signaling: Signaling;
  private readonly media = new MediaStream();
  private readonly control: RTCDataChannel;
  private readonly keys: RTCDataChannel;
  /** Sticks, triggers and vibration: a lost packet there doesn't hold back newer ones. */
  private sticks: RTCDataChannel | null = null;
  private audioWorker: Worker | null = null;
  private early: (RTCIceCandidateInit | null)[] = [];
  private statsTimer: ReturnType<typeof setInterval> | undefined;
  private readonly timeout: ReturnType<typeof setTimeout>;
  private last: RTCInboundRtpStreamStats | null = null;
  /** The totals at the last check-in, and the newest ones. */
  private from: Totals | null = null;
  private now: Totals | null = null;
  private readonly load = new DeviceLoad();
  private line = { ms: 0, kbits: 0, lost: 0, packets: 0 };

  constructor(
    private readonly opts: Options,
    stream: StreamDescriptor,
    private readonly on: LinkEvents,
  ) {
    const pc = new RTCPeerConnection({ iceServers: stream.iceServers ?? STUN, iceTransportPolicy: stream.iceTransportPolicy ?? "all", bundlePolicy: "max-bundle" });
    this.pc = pc;
    this.relayed = stream.iceTransportPolicy === "relay";
    this.timeout = setTimeout(() => on.lost("Your rig is running but isn't sending video yet"), ANSWER_MS);

    this.signaling = createSignaling(
      stream,
      { sessionId: opts.sessionId, videoCodecs: videoCodecs(), hdr: supportsHdr() },
      {
        offer: (sdp) => void this.answer(sdp),
        candidate: (c) => this.addCandidate(c),
        ended: (reason) => on.over("ended", reason),
        error: (message, retry) => (retry ? on.lost(message) : on.over("failed", message)),
        dropped: on.lost,
      },
    );

    pc.onicecandidate = (e) => this.signaling.candidate(e.candidate);
    pc.ontrack = (e) => this.addTrack(e);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        clearTimeout(this.timeout);
        this.statsTimer ??= setInterval(() => void this.measure(), 1000);
        on.connected();
      } else if (pc.connectionState === "disconnected") on.unstable();
      else if (pc.connectionState === "failed") on.lost("The connection to your rig was lost");
    };

    this.control = pc.createDataChannel("control", { negotiated: true, id: CHANNEL.control });
    this.control.binaryType = "arraybuffer";
    this.picture = new AdaptivePicture(
      (data) => this.control.readyState === "open" && this.control.send(data),
      (picture) => on.change({ picture }),
      opts.picture,
    );
    this.control.onmessage = (e) => {
      if (!(e.data instanceof ArrayBuffer) || this.picture.receive(e.data)) return;
      const m = decode(e.data);
      if (m?.type === "seat") {
        on.change({ room: m.room });
        if (m.room === "exited") on.over("ended", "The game closed, so this session has ended.");
        return;
      }
      if (m?.type !== "game") return;
      on.change({ game: m.game });
      if (m.game.state === "over") on.over("ended", "");
    };

    this.keys = pc.createDataChannel("hid", { negotiated: true, id: CHANNEL.input });
    this.keys.binaryType = "arraybuffer";
    // "connected" doesn't mean this channel is open yet; starting earlier would lose the first keys
    this.keys.onopen = () => this.startInput();
    this.keys.onmessage = (e) => e.data instanceof ArrayBuffer && this.input?.handleInputResponse(e.data);
    pc.ondatachannel = ({ channel }) => {
      if (channel.label !== "hid-state") return;
      channel.binaryType = "arraybuffer";
      channel.onmessage = (e) => e.data instanceof ArrayBuffer && this.input?.handleStateMessage(e.data);
      this.sticks = channel;
    };
  }

  async open() {
    try {
      await this.signaling.open();
    } catch (e) {
      this.on.lost((e as Error).message);
    }
  }

  close() {
    clearTimeout(this.timeout);
    clearInterval(this.statsTimer);
    this.input?.detach();
    this.input = null;
    this.picture.close();
    this.pc.onconnectionstatechange = null;
    this.pc.close();
    this.signaling.close();
    this.audioWorker?.terminate();
    if (this.opts.video.srcObject === this.media) this.opts.video.srcObject = null;
  }

  takeLink() {
    const { ms, kbits, lost, packets } = this.line;
    if (ms < 900 || packets < 20) return null;
    this.line = { ms: 0, kbits: 0, lost: 0, packets: 0 };
    return { goodputKbps: Math.round((kbits * 1000) / ms), lossPercent: Math.round((lost / packets) * 10_000) / 100 };
  }

  /** What arrived since the last time this was asked. */
  takeQuality(): StreamQuality | null {
    const quality = this.from && this.now && between(this.from, this.now);
    if (quality) this.from = this.now;
    return quality;
  }

  private async answer(sdp: string) {
    try {
      const words = inWordsOf(sdp, received());
      await this.pc.setRemoteDescription({ type: "offer", sdp: words.offer });
      for (const c of this.early.splice(0)) this.addCandidate(c);
      const answer = withStereo((await this.pc.createAnswer()).sdp ?? "");
      await this.pc.setLocalDescription({ type: "answer", sdp: answer });
      this.signaling.answer(words.answer(answer));
    } catch (e) {
      if (this.pc.signalingState !== "closed") this.on.over("failed", `This browser couldn't open the stream (${(e as Error).message})`);
    }
  }

  private addCandidate(c: RTCIceCandidateInit | null) {
    if (this.relayed && !reachedByRelay(c?.candidate ?? "")) return;
    // candidates can arrive before the offer has been applied
    if (!this.pc.remoteDescription) this.early.push(c);
    else void this.pc.addIceCandidate(c ?? { candidate: "" }).catch(() => {});
  }

  private addTrack({ track, receiver }: RTCTrackEvent) {
    if (track.kind === "audio") this.audioWorker = keepAudioLive(receiver);
    // the rig sends picture and sound as separate streams, so both go into one of ours
    this.media.addTrack(track);
    const { video } = this.opts;
    if (video.srcObject !== this.media) video.srcObject = this.media;
    void video.play().catch(() => {});
  }

  private startInput() {
    this.input = new InputCapture({
      target: this.opts.video,
      send: (data) => {
        if (this.keys.readyState !== "open") return false;
        this.keys.send(data);
        return true;
      },
      stateChannel: () => (this.sticks?.readyState === "open" ? this.sticks : null),
      keepKey: this.opts.keepKey,
      lockPointer: this.opts.lockMouse,
      pads: this.opts.pads,
      onPointerLockChange: (captured) => this.on.change({ captured }),
      onGamepadChange: (gamepad) => this.on.change({ gamepad }),
      onGamepadError: this.opts.onNotice,
    });
    this.input.attach();
  }

  private async measure() {
    const report = await this.pc.getStats().catch(() => null);
    if (!report || this.pc.connectionState !== "connected") return;
    const stats: StreamStats = { fps: 0, pingMs: 0, lossPct: 0, jitterMs: 0, bitrateKbps: 0, width: 0, height: 0, codec: "", freezes: 0 };
    let roundTrips = 0;
    let answers = 0;
    let totals: Omit<Totals, "roundTrips" | "answers"> | null = null;
    let tooMuch = false;
    report.forEach((s) => {
      if (s.type === "candidate-pair" && s.state === "succeeded" && s.nominated) {
        stats.pingMs = Math.round((s.currentRoundTripTime ?? 0) * 1000);
        roundTrips = s.totalRoundTripTime ?? 0;
        answers = s.responsesReceived ?? 0;
      }
      if (s.type !== "inbound-rtp" || s.kind !== "video") return;
      const sample = delivery(this.last, s);
      this.last = s;
      stats.fps = sample?.fps ?? Math.round(s.framesPerSecond ?? 0);
      stats.jitterMs = Math.round((s.jitter ?? 0) * 1000);
      stats.freezes = s.freezeCount ?? 0;
      stats.width = s.frameWidth ?? 0;
      stats.height = s.frameHeight ?? 0;
      stats.codec = String(report.get(s.codecId)?.mimeType ?? "").split("/")[1] ?? "";

      if (sample) {
        stats.bitrateKbps = sample.bitrateKbps;
        stats.lossPct = sample.lossPct;
        const l = this.line;
        this.line = { ms: l.ms + sample.elapsedMs, kbits: l.kbits + (sample.bitrateKbps * sample.elapsedMs) / 1000, lost: l.lost + (sample.packets * sample.lossPct) / 100, packets: l.packets + sample.packets };
        if (this.control.readyState === "open") this.picture.observe(sample);
      } else {
        this.from = null;
      }
      tooMuch = this.load.add({ received: s.framesReceived ?? 0, decoded: s.framesDecoded ?? 0, dropped: s.framesDropped ?? 0, lossPct: stats.lossPct, hidden: document.hidden });
      totals = { at: s.timestamp, frames: s.framesDecoded ?? 0, bytes: s.bytesReceived ?? 0, received: s.packetsReceived ?? 0, lost: s.packetsLost ?? 0, freezes: stats.freezes, jitterMs: stats.jitterMs, width: stats.width, height: stats.height, codec: stats.codec };
    });
    if (totals) {
      this.now = { ...(totals as Totals), roundTrips, answers };
      this.from ??= this.now;
    }
    if (this.control.readyState === "open") this.control.send(encodeStats(stats));
    this.on.change({ stats });
    if (tooMuch) this.on.tooMuch(stats);
  }
}

/** Skips stale sound after a network pause (see audioBacklog.ts). Browsers without the API play it late. */
function keepAudioLive(receiver: RTCRtpReceiver): Worker | null {
  if (typeof RTCRtpScriptTransform === "undefined") return null;
  const worker = new Worker(new URL("./audioBacklog.worker.ts", import.meta.url), { type: "module" });
  // attached only while the worker runs; one that failed would swallow the sound
  worker.onmessage = ({ data }) => {
    receiver.transform = data === "ready" ? new RTCRtpScriptTransform(worker) : null;
  };
  return worker;
}

/** RFC 7587: an answer without `stereo` asks for mono, and the rig has to respect that. */
export function withStereo(sdp: string) {
  const pt = /^a=rtpmap:(\d+) opus\/48000\/2\r?$/im.exec(sdp)?.[1];
  if (!pt) return sdp;
  const fmtp = new RegExp(`^(a=fmtp:${pt} )(.*?)(\\r?)$`, "m");
  if (fmtp.test(sdp)) return sdp.replace(fmtp, (line, head: string, params: string, eol: string) => (/(^|;)\s*stereo=/.test(params) ? line : `${head}${params};stereo=1${eol}`));
  return sdp.replace(new RegExp(`^(a=rtpmap:${pt} .*?)(\\r?)$`, "m"), (_line, rtpmap: string, eol: string) => `${rtpmap}${eol}\na=fmtp:${pt} stereo=1${eol}`);
}

const received = () => RTCRtpReceiver.getCapabilities?.("video")?.codecs ?? [];

/** Best first; H.264 plays everywhere. */
function videoCodecs() {
  const has = (re: RegExp) => received().some((c) => re.test(c.mimeType));
  return [...(has(/av1/i) ? ["av1"] : []), ...(has(/h265|hevc/i) ? ["h265"] : []), "h264"];
}

/** Needs both an HDR screen and a 10-bit HEVC decoder. Read at every connect: the window may have moved to another screen. */
const supportsHdr = () =>
  window.matchMedia("(dynamic-range: high)").matches && received().some((c) => /h265|hevc/i.test(c.mimeType) && /(^|;)\s*profile-id=2(;|$)/.test(c.sdpFmtpLine ?? ""));
