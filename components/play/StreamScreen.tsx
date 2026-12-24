"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "../ui";
import { clock, hm, useUsage } from "../useUsage";
import { TRIAL } from "@/lib/plans";
import { mbps, sizeText } from "@/lib/stream/video";
import { useRigStream, type RigStatus } from "./useRigStream";
import { GameOverMark, GameWait } from "./GameWait";
import { StreamSettings } from "./StreamSettings";
import { useScreenHz } from "./useScreenHz";

const icon = (file: string) => `/dashboard-icons/${file}`;

type StreamScreenProps = {
  title: string;
  logo?: string;
  /** Shown until the rig sends its picture. */
  fallbackFrame: string;
  exitHref: string;
  /** Nimbus API session id (from the queue). Without it the screen runs in demo mode. */
  sessionId?: string;
};

function useElapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function StatGroup({ title, rows }: { title: string; rows: { label: string; value: string; accent?: boolean }[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-bold text-white">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-3 text-xs">
          <span className="text-[#D0D0D0]">{r.label}</span>
          <span key={r.value} className={`animate-[fade-in_300ms_ease-out_both] tabular-nums ${r.accent ? "text-brand" : "text-white"}`}>
            {r.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function Tool({ label, file, onClick, active }: { label: string; file: string; onClick: () => void; active: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex items-center gap-1 rounded px-1 py-1 text-xs transition-colors ${active ? "text-brand" : "text-white hover:text-brand"}`}
    >
      <Icon name={icon(file)} className="size-4 transition-transform duration-300 group-hover:scale-110" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

const panel = "overflow-hidden rounded-md bg-[rgba(0,12,29,0.8)] outline-2 -outline-offset-2 outline-white/40 backdrop-blur-md";

const statusCopy: Record<RigStatus, { title: string; body: string } | null> = {
  demo: null,
  streaming: null,
  booting: { title: "Booting your rig", body: "Starting a GPU machine on Nimbus Cloud. This usually takes under a minute." },
  connecting: { title: "Connecting to your rig", body: "Your machine is up. Starting the video stream…" },
  reconnecting: { title: "Reconnecting", body: "Your game is still running. Hold on…" },
  failed: { title: "Couldn't start the stream", body: "Something went wrong starting your machine." },
  ended: { title: "Session ended", body: "Your rig has been shut down." },
};

/** Keyboard Lock (Chrome, Edge): in full screen the game also gets Esc, Alt+Tab and the Windows key. */
const lockKeyboard = () => (navigator as Navigator & { keyboard?: { lock?: () => Promise<void> } }).keyboard?.lock?.();

function saveFrame(video: HTMLVideoElement, name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d")?.drawImage(video, 0, 0);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${name} ${new Date().toLocaleString("sv-SE").replaceAll(":", ".")}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  });
}

export function StreamScreen({ title, logo, fallbackFrame, exitHref, sessionId }: StreamScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  const [overlay, setOverlay] = useState(true);
  const [statsOpen, setStatsOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const escForGame = useRef(false);

  const showToast = useCallback((message: string) => setToast(message), []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const keepKey = (e: KeyboardEvent) => {
    if (settingsOpen || (e.ctrlKey && e.key.toLowerCase() === "i")) return true;
    // a focused button gets its own keys; clicking the picture gives them back to the game
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused !== videoRef.current) return true;
    return e.key === "Escape" && !escForGame.current;
  };
  const rig = useRigStream({ sessionId, videoRef, keepKey, onNotice: showToast });
  const { captured, stats, picture, soundBlocked, game } = rig.view;
  const screenHz = useScreenHz();
  const playing = rig.status === "streaming";
  const usage = useUsage();
  const mine = usage?.active && usage.active.sessionId === sessionId ? usage.active : null;
  // the API ended this session because the month's hours ran out (it's no longer the active one and nothing is left)
  const outOfHours = rig.live && !!usage && !mine && usage.liveRemaining <= 0 && rig.status !== "ended" && rig.status !== "failed";
  const isTrial = usage?.kind === "trial";
  // trials always have < 30 min, so only warn in their last 2 minutes
  const warnFrom = isTrial ? 2 * 60 : 30 * 60;
  const lowWarning = mine && usage && usage.liveRemaining > 0 && usage.liveRemaining <= warnFrom ? usage.liveRemaining : null;
  const trialOver = outOfHours && usage?.lastWasTrial && usage.lastEndReason === "trial_over";
  const noGame = rig.status === "ended" && game?.state === "over";
  const card = trialOver
    ? { title: `Your ${TRIAL.minutes}-minute trial is over`, body: "Hope you enjoyed it! Get a plan for 100 gaming hours every month — founding prices for the first 2,000 members." }
    : outOfHours
      ? { title: "Monthly gaming hours used up", body: `This session ended because your ${Math.round((usage?.limitSeconds ?? 0) / 3600)} hours for this month are used. They reset on ${new Date(usage!.resetsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.` }
      : noGame
        ? { title: "We couldn't find a running game", body: `No game was running on your rig for ${Math.round((game?.allowedSeconds ?? 0) / 60)} minutes, so this session has ended.` }
        : statusCopy[rig.status];
  const leave = useCallback(async () => {
    await rig.end();
    router.push(exitHref);
  }, [rig, router, exitHref]);
  const region = rig.session?.region.name ?? "—";
  const duration = useElapsed();

  const { release } = rig;
  const openSettings = () => {
    release();
    setSettingsOpen(true);
  };
  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    videoRef.current?.focus();
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.getElementById("stream-root")?.requestFullscreen();
        await lockKeyboard()?.then(() => (escForGame.current = true));
      }
    } catch {
      showToast("This browser doesn't allow full screen here");
    }
    videoRef.current?.focus();
  }, [showToast]);

  useEffect(() => {
    const onChange = () => {
      setFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) escForGame.current = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.shiftKey || e.key.toLowerCase() !== "i") return;
      e.preventDefault();
      // the overlay is only useful with a mouse pointer
      if (!overlay) release();
      setOverlay(!overlay);
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [overlay, release]);

  const screenshot = useCallback(() => {
    const video = videoRef.current;
    video?.focus();
    if (!video?.videoWidth) return showToast("There's no picture to save yet");
    saveFrame(video, title);
    setFlash(true);
    setTimeout(() => setFlash(false), 350);
    showToast("Screenshot saved to your downloads");
  }, [showToast, title]);

  return (
    <div id="stream-root" className="relative h-svh w-full overflow-hidden bg-black text-white select-none">
      <Image src={fallbackFrame} alt="" fill priority sizes="100vw" className="object-cover" />
      <video
        ref={videoRef}
        autoPlay
        playsInline
        tabIndex={0}
        onPointerDown={rig.playSound}
        className={`absolute inset-0 size-full bg-black object-contain outline-none transition-opacity duration-700 ${playing ? "opacity-100" : "pointer-events-none opacity-0"}`}
        aria-label={`${title} game stream`}
      />
      {lowWarning !== null && !card && (
        <div role="status" className="absolute top-[72px] left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-xs text-[#facc15] outline outline-1 -outline-offset-1 outline-[#facc15]/40 backdrop-blur">
          {isTrial
            ? `${clock(lowWarning)} of your trial left — the session ends automatically`
            : `${lowWarning <= 5 * 60 ? "Less than 5 minutes" : lowWarning <= 10 * 60 ? "Less than 10 minutes" : "Less than 30 minutes"} of gaming time left this month — save your game`}
        </div>
      )}
      {card && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[380px] animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-md bg-white/[0.04] p-6 text-center outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl">
            {(rig.status === "booting" || rig.status === "connecting" || rig.status === "reconnecting") && (
              <span className="mx-auto mb-4 block size-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            )}
            {noGame && <GameOverMark />}
            <h2 className="text-lg text-white">{card.title}</h2>
            <p className="mt-1.5 text-sm text-[#D0D0D0]">{card.body}</p>
            {rig.detail && <p className="mt-2 font-mono text-[11px] break-all text-[#888]">{rig.detail}</p>}
            {rig.session?.vmName && <p className="mt-1 text-[11px] text-[#888]">Rig: {rig.session.vmName} · {rig.session.region.name}</p>}
            {rig.status === "failed" && rig.session?.status === "running" && (
              <button type="button" onClick={() => window.location.reload()} className="mt-4 h-8 w-full rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                Try again
              </button>
            )}
            {trialOver && (
              <a href="/waitlist" className="mt-4 flex h-9 w-full items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                See plans — from ₹4,719/year
              </a>
            )}
            <button type="button" onClick={leave} className="mt-4 h-8 w-full rounded-md bg-[#ED0C0C] text-xs font-bold text-white">
              {trialOver ? "Back to Nimbus" : rig.status === "ended" || outOfHours ? "Back to game" : "Leave & shut down rig"}
            </button>
          </div>
        </div>
      )}
      <div className={`pointer-events-none absolute inset-0 bg-black/35 transition-opacity duration-500 ${overlay && !captured ? "opacity-100" : "opacity-0"}`} />
      <div aria-hidden className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-300 ${flash ? "opacity-70" : "opacity-0"}`} />

      <div className={`transition-opacity duration-500 ${overlay ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <header className="absolute inset-x-0 top-0 flex h-[60px] items-center justify-between gap-3 bg-[linear-gradient(90deg,rgba(0,0,0,0.8)_0%,rgba(14,14,14,0.8)_100%)] px-4 backdrop-blur-sm sm:px-[21px] animate-[fade-in_500ms_ease-out_both]">
          <Link
            href={exitHref}
            onClick={(e) => {
              if (!rig.live) return;
              e.preventDefault();
              void leave();
            }}
            className="flex items-center gap-[7px]"
            title="Leave stream"
          >
            <Image src="/dasboard-images/nimbus-n.png" alt="" width={26} height={26} className="size-[26px] object-contain" />
            <span className="text-[17px] font-bold tracking-[0.35em] text-white">NIMBUS</span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-6">
            {logo ? <Image src={logo} alt={title} width={110} height={43} className="hidden h-[43px] w-auto object-contain sm:block" /> : <span className="hidden text-sm sm:block">{title}</span>}
            {mine && usage && (
              <span
                title="Connected time this session · gaming hours left this month"
                className={`flex h-8 items-center gap-2 rounded-md px-3.5 text-xs tabular-nums outline outline-1 -outline-offset-1 ${lowWarning ? "bg-[#facc15]/10 text-[#facc15] outline-[#facc15]/40" : "bg-white/[0.03] outline-white/10"}`}
              >
                <span className="font-mono">{clock(usage.liveElapsed)}</span>
                <span className="text-[#888]">·</span>
                <span>{isTrial ? `Trial · ${clock(usage.liveRemaining).slice(3)} left` : `${hm(usage.liveRemaining)} left`}</span>
              </span>
            )}
            {stats && (
              <span className="hidden h-8 items-center rounded-md bg-white/[0.03] px-3.5 text-xs tabular-nums outline outline-1 -outline-offset-1 outline-white/10 sm:flex">
                <span className="mr-2 size-1.5 animate-pulse rounded-full bg-brand" />
                {stats.pingMs} ms · {stats.fps} FPS · {stats.height === 2160 ? "4K" : `${stats.height}P`}
              </span>
            )}
            <button
              type="button"
              onClick={() => setStatsOpen((s) => !s)}
              aria-label="Toggle performance panel"
              className="flex size-[34px] items-center justify-center rounded-full bg-white/10 text-[#888] outline outline-1 -outline-offset-1 outline-[rgba(64,64,64,0.5)] backdrop-blur transition-all duration-500 hover:rotate-90 hover:text-white"
            >
              <Icon name={icon("settings.png")} className="size-[18px]" />
            </button>
          </div>
        </header>

        {statsOpen && (
          <aside className={`absolute top-[93px] right-4 w-[266px] animate-[slide-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] px-6 pt-8 pb-6 sm:right-[21px] ${panel}`}>
            <span aria-hidden className="pointer-events-none absolute -top-32 -right-40 h-[300px] w-[380px] rotate-[156deg] rounded-full bg-[linear-gradient(135deg,rgba(22,163,74,0.8)_25%,rgba(17,78,53,0.8)_93%)] opacity-60 blur-[44px]" />
            <div className="relative flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16.6px] font-medium">Performance</h2>
                <button
                  type="button"
                  onClick={() => setStatsOpen(false)}
                  aria-label="Close performance panel"
                  className="flex size-[19px] items-center justify-center rounded-full bg-[#ED0C0C] transition-transform duration-300 hover:rotate-90"
                >
                  <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
                    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <div className="h-px bg-white/[0.06]" />
              <div className="flex flex-col gap-3 px-1.5 [&>hr]:border-white/[0.06]">
                <StatGroup
                  title="Stream"
                  rows={[
                    { label: "Resolution", value: stats?.width ? sizeText(stats) : "—" },
                    { label: "FPS", value: stats ? `${stats.fps} of ${picture.fps ?? "—"}` : "—" },
                    { label: "Your screen", value: screenHz ? `${screenHz} Hz` : "—" },
                    { label: "Bitrate", value: stats ? mbps(stats.bitrateKbps) : "—" },
                    { label: "Codec", value: stats?.codec || "—" },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Network"
                  rows={[
                    { label: "Ping", value: stats ? `${stats.pingMs} ms` : "—" },
                    { label: "Packet Loss", value: stats ? `${stats.lossPct.toFixed(1)}%` : "—", accent: !!stats && stats.lossPct < 0.5 },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Server"
                  rows={[
                    { label: "Region", value: region },
                    { label: "Rig", value: rig.session?.vmName ?? "—" },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Session"
                  rows={[
                    { label: "Game", value: title.length > 18 ? `${title.slice(0, 17)}…` : title },
                    { label: "Duration", value: duration },
                  ]}
                />
              </div>
            </div>
          </aside>
        )}

        <div className={`absolute right-4 bottom-[86px] w-[266px] animate-[fade-in_500ms_ease-out_300ms_both] p-3 sm:right-[21px] sm:bottom-[31px] ${panel}`}>
          <p className="text-xs font-medium">
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-display">Ctrl+I</kbd>
          </p>
          <p className="mt-1.5 text-xs text-[#D0D0D0]">{captured ? "Press to free your mouse or hide the overlay" : "Press to show or hide the overlay"}</p>
        </div>

        <nav className="absolute bottom-[31px] left-1/2 flex h-[46px] w-[min(436px,calc(100%-32px))] -translate-x-1/2 animate-[fade-in_500ms_ease-out_150ms_both] items-center justify-between overflow-hidden rounded-md bg-white/[0.03] px-3.5 outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-md">
          <span aria-hidden className="pointer-events-none absolute -left-5 top-3 h-[182px] w-[472px] rounded-full bg-brand/20 blur-[100px]" />
          <Tool label={fullscreen ? "Exit Full Screen" : "Full Screen"} file="frame.png" onClick={toggleFullscreen} active={fullscreen} />
          <span aria-hidden className="h-6 w-px bg-white/30" />
          <Tool label="Screenshots" file="camera.png" onClick={screenshot} active={false} />
          <span aria-hidden className="h-6 w-px bg-white/30" />
          <Tool label="Microphone" file="microphone.png" onClick={() => showToast("Voice chat isn't available yet")} active={false} />
          <span aria-hidden className="h-6 w-px bg-white/30" />
          <Tool label="Settings" file="settings.png" onClick={openSettings} active={settingsOpen} />
        </nav>
      </div>

      {playing && game && <GameWait title={title} game={game} small={captured || !overlay} />}

      {playing && !overlay && statsOpen && stats && (
        <p className="pointer-events-none absolute top-3 right-4 z-10 rounded bg-black/60 px-2 py-1 font-mono text-[11px] text-white tabular-nums">
          <span className={picture.fps && stats.fps < picture.fps * 0.9 ? "text-[#facc15]" : "text-brand"}>{stats.fps} FPS</span> · {stats.pingMs} ms
        </p>
      )}

      {playing && !captured && !settingsOpen && (
        <p className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-black/70 px-4 py-2 text-xs outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur">
          {soundBlocked ? "Click to play with sound" : "Click to play with mouse and keyboard"}
        </p>
      )}

      {settingsOpen && <StreamSettings picture={picture} region={region} screenHz={screenHz} onPick={rig.setPicture} onClose={closeSettings} />}

      {toast && (
        <div role="status" className="absolute top-20 left-1/2 -translate-x-1/2 animate-[fade-in_300ms_ease-out_both] rounded-md bg-[rgba(0,12,29,0.9)] px-4 py-2 text-xs outline outline-1 -outline-offset-1 outline-white/30">
          {toast}
        </div>
      )}
    </div>
  );
}
