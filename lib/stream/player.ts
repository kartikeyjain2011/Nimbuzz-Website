import { InputCapture } from "./input";
import { noPicture, PictureControl, type Picture, type PictureChoice } from "./pictureControl";
import { createSignaling, type Signaling, type StreamDescriptor } from "./signaling";
import { decode, encodeStats, type GameStatus } from "./video";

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
  picture: Picture;
  stats: StreamStats | null;
  /** Null until the rig says so: older rigs don't watch for a game. */
  game: GameStatus | null;
};

export const startState: PlayerState = { phase: "connecting", message: "", captured: false, gamepad: false, soundBlocked: false, picture: noPicture, stats: null, game: null };

type Options = {
  sessionId: string;
  video: HTMLVideoElement;
  /** Asked before every attempt, because a pass works only once and not for long. Null = the session is over. */
  stream: () => Promise<StreamDescriptor | null>;
  picture: () => PictureChoice;
  /** Keys the page keeps for itself instead of sending them to the game. */
  keepKey: (e: KeyboardEvent) => boolean;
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
  private giveUpAt = Date.now() + FIRST_CONNECT_MS;

  constructor(private readonly opts: Options) {
    void this.connect();
  }

  setPicture(choice: Partial<PictureChoice>) {
    this.link?.picture.request(choice);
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

  /** Gives mouse and keyboard back to the page and lets go of every held key. */
  release() {
    this.link?.input?.release();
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
    this.publish({ phase, message, captured: false, gamepad: false, stats: null, picture: noPicture });
    this.retry = setTimeout(() => void this.connect(), Math.min(5000, 1000 * ++this.attempt));
  }

  private finish(phase: "failed" | "ended", message: string) {
    if (this.closed) return;
    this.close();
    // the page still has to say why: `game` tells a session without a game from any other end
    this.state = { ...startState, phase, message, game: this.state.game };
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
  connected: () => void;
  unstable: () => void;
  lost: (message: string) => void;
  over: (phase: "failed" | "ended", message: string) => void;
};

/** A single connection. When it breaks it is thrown away: a dead WebRTC connection can't be resumed. */
class Link {
  readonly picture: PictureControl;
  input: InputCapture | null = null;

  private readonly pc: RTCPeerConnection;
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
  private last = { bytes: 0, at: 0, lost: 0, received: 0 };

  constructor(
    private readonly opts: Options,
    stream: StreamDescriptor,
    private readonly on: LinkEvents,
  ) {
    const pc = new RTCPeerConnection({ iceServers: stream.iceServers ?? STUN, iceTransportPolicy: stream.iceTransportPolicy ?? "all", bundlePolicy: "max-bundle" });
    this.pc = pc;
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
    this.picture = new PictureControl(
      (data) => this.control.readyState === "open" && this.control.send(data),
      (picture) => on.change({ picture }),
      opts.picture,
    );
    this.control.onmessage = (e) => {
      if (!(e.data instanceof ArrayBuffer) || this.picture.receive(e.data)) return;
      const m = decode(e.data);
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

  private async answer(sdp: string) {
    try {
      await this.pc.setRemoteDescription({ type: "offer", sdp });
      for (const c of this.early.splice(0)) this.addCandidate(c);
      const answer = withStereo((await this.pc.createAnswer()).sdp ?? "");
      await this.pc.setLocalDescription({ type: "answer", sdp: answer });
      this.signaling.answer(answer);
    } catch (e) {
      if (this.pc.signalingState !== "closed") this.on.over("failed", `This browser couldn't open the stream (${(e as Error).message})`);
    }
  }

  private addCandidate(c: RTCIceCandidateInit | null) {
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
    report.forEach((s) => {
      if (s.type === "candidate-pair" && s.state === "succeeded" && s.nominated) stats.pingMs = Math.round((s.currentRoundTripTime ?? 0) * 1000);
      if (s.type !== "inbound-rtp" || s.kind !== "video") return;
      stats.fps = Math.round(s.framesPerSecond ?? 0);
      stats.jitterMs = Math.round((s.jitter ?? 0) * 1000);
      stats.freezes = s.freezeCount ?? 0;
      stats.width = s.frameWidth ?? 0;
      stats.height = s.frameHeight ?? 0;
      stats.codec = String(report.get(s.codecId)?.mimeType ?? "").split("/")[1] ?? "";

      const now = { bytes: s.bytesReceived ?? 0, at: s.timestamp, lost: s.packetsLost ?? 0, received: s.packetsReceived ?? 0 };
      if (this.last.at && now.at > this.last.at) {
        stats.bitrateKbps = Math.round(((now.bytes - this.last.bytes) * 8) / (now.at - this.last.at));
        // over the last second: an average since the start would hide a burst that just began
        const lost = Math.max(0, now.lost - this.last.lost);
        const total = lost + Math.max(0, now.received - this.last.received);
        stats.lossPct = total ? (lost / total) * 100 : 0;
      }
      this.last = now;
    });
    if (this.control.readyState === "open") this.control.send(encodeStats(stats));
    this.on.change({ stats });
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
