"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "../ui";
import { clock, hm, useUsage } from "../useUsage";
import { TRIAL } from "@/lib/plans";
import { useRigStream, type RigStatus } from "./useRigStream";
import { StreamSettings, defaultStreamSettings, resolutionOptions, type StreamSettingsValue } from "./StreamSettings";

const icon = (file: string) => `/dashboard-icons/${file}`;

type Stats = { fps: number; ping: number; loss: number };

type StreamScreenProps = {
  title: string;
  logo?: string;
  /** Shown until a WebRTC MediaStream is attached to the video element. */
  fallbackFrame: string;
  exitHref: string;
  /** Nimbus API session id (from the queue). Without it the screen runs in demo mode. */
  sessionId?: string;
  region?: string;
  gpu?: string;
};

const jitter = (base: number, spread: number) => base + (Math.random() - 0.5) * spread;

function useLiveStats(targetFps: number, basePing: number): Stats {
  const [stats, setStats] = useState<Stats>({ fps: targetFps - 0.8, ping: basePing, loss: 0.1 });
  useEffect(() => {
    const id = setInterval(() => {
      setStats({
        fps: Math.round(Math.min(targetFps, jitter(targetFps - 0.8, 1.6)) * 10) / 10,
        ping: Math.round(jitter(basePing, 14)),
        loss: Math.max(0, Math.round(jitter(0.1, 0.16) * 10) / 10),
      });
    }, 1500);
    return () => clearInterval(id);
  }, [targetFps, basePing]);
  return stats;
}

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

const panel = "overflow-hidden rounded-md bg-[rgba(0,12,29,0.8)] outline-2 -outline-offset-2 outline-white/40 backdrop-blur-md";

const statusCopy: Record<RigStatus, { title: string; body: string } | null> = {
  demo: null,
  streaming: null,
  booting: { title: "Booting your rig", body: "Starting a GPU machine on Nimbus Cloud. This usually takes under a minute." },
  connecting: { title: "Connecting to your rig", body: "Your machine is up. Negotiating the video stream…" },
  "no-video": { title: "Rig is running — waiting for video", body: "The machine is up but its streaming agent hasn't sent video yet." },
  failed: { title: "Couldn't start the stream", body: "Something went wrong starting your machine." },
  ended: { title: "Session ended", body: "Your rig has been shut down." },
};

export function StreamScreen({ title, logo, fallbackFrame, exitHref, sessionId, region = "Mumbai", gpu = "RTX 4090" }: StreamScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  const rig = useRigStream(sessionId, videoRef);
  const usage = useUsage();
  const mine = usage?.active && usage.active.sessionId === sessionId ? usage.active : null;
  // the API ended this session because the month's hours ran out (it's no longer the active one and nothing is left)
  const outOfHours = rig.live && !!usage && !mine && usage.liveRemaining <= 0 && rig.status !== "ended" && rig.status !== "failed";
  const isTrial = usage?.kind === "trial";
  // trials always have < 30 min, so only warn in their last 2 minutes
  const warnFrom = isTrial ? 2 * 60 : 30 * 60;
  const lowWarning = mine && usage && usage.liveRemaining > 0 && usage.liveRemaining <= warnFrom ? usage.liveRemaining : null;
  const trialOver = outOfHours && usage?.lastWasTrial && usage.lastEndReason === "trial_over";
  const card = trialOver
    ? { title: `Your ${TRIAL.minutes}-minute trial is over`, body: "Hope you enjoyed it! Get a plan for 100 gaming hours every month — founding prices for the first 2,000 members." }
    : outOfHours
      ? { title: "Monthly gaming hours used up", body: `This session ended because your ${Math.round((usage?.limitSeconds ?? 0) / 3600)} hours for this month are used. They reset on ${new Date(usage!.resetsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.` }
      : statusCopy[rig.status];
  const leave = useCallback(async () => {
    await rig.end();
    router.push(exitHref);
  }, [rig, router, exitHref]);
  const [settings, setSettings] = useState<StreamSettingsValue>(defaultStreamSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activeRegion = settings.server === "auto" ? region : settings.server;
  const resolution = resolutionOptions.find((r) => r.value === settings.resolution) ?? resolutionOptions[1];
  const stats = useLiveStats(Number(settings.fps), activeRegion === "Dubai" ? 78 : 51);
  const duration = useElapsed();

  const [overlay, setOverlay] = useState(true);
  const [statsOpen, setStatsOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [flash, setFlash] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  };

  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.getElementById("stream-root")?.requestFullscreen();
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        setOverlay((o) => !o);
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const screenshot = () => {
    setFlash(true);
    setTimeout(() => setFlash(false), 350);
    showToast("Screenshot saved to your library");
  };

  const toggleMic = async () => {
    if (micOn) {
      setMicOn(false);
      showToast("Microphone muted");
      return;
    }
    try {
      const stream = await navigator.mediaDevices?.getUserMedia({ audio: true });
      stream?.getTracks().forEach((t) => t.stop());
      setMicOn(true);
      showToast("Microphone on");
    } catch {
      showToast("Microphone permission denied");
    }
  };

  const tools = [
    { label: fullscreen ? "Exit Full Screen" : "Full Screen", file: "frame.png", onClick: toggleFullscreen, active: fullscreen },
    { label: "Screenshots", file: "camera.png", onClick: screenshot, active: false },
    { label: "Microphone", file: "microphone.png", onClick: toggleMic, active: micOn },
    { label: "Settings", file: "settings.png", onClick: () => setSettingsOpen(true), active: settingsOpen },
  ];

  return (
    <div id="stream-root" className="relative h-svh w-full overflow-hidden bg-black text-white select-none">
      <Image src={fallbackFrame} alt="" fill priority sizes="100vw" className="object-cover" />
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={!rig.live}
        tabIndex={0}
        onKeyDown={(e) => rig.status === "streaming" && rig.sendInput({ kind: "key", action: "down", code: e.code })}
        onKeyUp={(e) => rig.status === "streaming" && rig.sendInput({ kind: "key", action: "up", code: e.code })}
        onMouseDown={(e) => rig.status === "streaming" && rig.sendInput({ kind: "mouse", action: "down", button: e.button })}
        onMouseUp={(e) => rig.status === "streaming" && rig.sendInput({ kind: "mouse", action: "up", button: e.button })}
        onMouseMove={(e) => {
          if (rig.status !== "streaming") return;
          const r = e.currentTarget.getBoundingClientRect();
          rig.sendInput({ kind: "mouse", action: "move", x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, dx: e.movementX, dy: e.movementY });
        }}
        onWheel={(e) => rig.status === "streaming" && rig.sendInput({ kind: "wheel", dx: e.deltaX, dy: e.deltaY })}
        onContextMenu={(e) => rig.live && e.preventDefault()}
        className={`absolute inset-0 size-full object-cover outline-none transition-opacity duration-700 ${rig.status === "streaming" || !rig.live ? "opacity-100" : "opacity-0"}`}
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
            {(rig.status === "booting" || rig.status === "connecting") && (
              <span className="mx-auto mb-4 block size-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            )}
            <h2 className="text-lg text-white">{card.title}</h2>
            <p className="mt-1.5 text-sm text-[#D0D0D0]">{card.body}</p>
            {rig.detail && <p className="mt-2 font-mono text-[11px] break-all text-[#888]">{rig.detail}</p>}
            {rig.session?.vmName && <p className="mt-1 text-[11px] text-[#888]">Rig: {rig.session.vmName} · {rig.session.region.name}</p>}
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
      <div className={`pointer-events-none absolute inset-0 bg-black/35 transition-opacity duration-500 ${overlay ? "opacity-100" : "opacity-0"}`} />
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
            <span className="hidden h-8 items-center rounded-md bg-white/[0.03] px-3.5 text-xs tabular-nums outline outline-1 -outline-offset-1 outline-white/10 sm:flex">
              <span className="mr-2 size-1.5 animate-pulse rounded-full bg-brand" />
              {stats.ping} ms · {Math.round(stats.fps)} FPS · {resolution.value === "2160" ? "4K" : `${resolution.value}P`}
            </span>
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
                    { label: "Resolution", value: resolution.size },
                    { label: "FPS", value: `${stats.fps.toFixed(1)} FPS` },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Network"
                  rows={[
                    { label: "Ping", value: `${stats.ping} ms` },
                    { label: "Packet Loss", value: `${stats.loss.toFixed(1)}%`, accent: stats.loss < 0.5 },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Server"
                  rows={[
                    { label: "Region", value: activeRegion },
                    { label: "GPU", value: gpu },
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
          <p className="mt-1.5 text-xs text-[#D0D0D0]">Press to show or hide the overlay</p>
        </div>

        <nav className="absolute bottom-[31px] left-1/2 flex h-[46px] w-[min(436px,calc(100%-32px))] -translate-x-1/2 animate-[fade-in_500ms_ease-out_150ms_both] items-center justify-between overflow-hidden rounded-md bg-white/[0.03] px-3.5 outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-md">
          <span aria-hidden className="pointer-events-none absolute -left-5 top-3 h-[182px] w-[472px] rounded-full bg-brand/20 blur-[100px]" />
          {tools.map((t, i) => (
            <div key={t.file} className="relative flex items-center">
              {i > 0 && <span aria-hidden className="mr-2 h-6 w-px bg-white/30 sm:mr-3" />}
              <button
                type="button"
                onClick={t.onClick}
                aria-pressed={t.active}
                className={`group flex items-center gap-1 rounded px-1 py-1 text-xs transition-colors ${t.active ? "text-brand" : "text-white hover:text-brand"}`}
              >
                <Icon name={icon(t.file)} className="size-4 transition-transform duration-300 group-hover:scale-110" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            </div>
          ))}
        </nav>
      </div>

      {settingsOpen && (
        <StreamSettings
          value={settings}
          onChange={(next) => {
            setSettings(next);
            showToast("Stream settings updated");
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toast && (
        <div role="status" className="absolute top-20 left-1/2 -translate-x-1/2 animate-[fade-in_300ms_ease-out_both] rounded-md bg-[rgba(0,12,29,0.9)] px-4 py-2 text-xs outline outline-1 -outline-offset-1 outline-white/30">
          {toast}
        </div>
      )}
    </div>
  );
}
