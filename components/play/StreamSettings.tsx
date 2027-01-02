"use client";

import { useEffect, useRef, useState } from "react";
import type { LivePicture as Picture } from "@/lib/stream/adaptivePicture";
import type { PictureChoice } from "@/lib/stream/pictureControl";
import { savePreferences, usePreferences } from "@/lib/stream/preferences";
import { bitrates, frameRates, mbps, parseSize, screenSize, sizeId, sizeLabel } from "@/lib/stream/video";
import { Icon } from "../ui";

const icon = (file: string) => `/dashboard-icons/${file}`;

type Option = { value: string; label: string; hint?: string };

/** What can't be changed here is shown as a value, not as a menu that doesn't open. */
function Fixed({ value, locked }: { value: string; locked: boolean }) {
  return (
    <span title={locked ? "Fixed on your plan" : undefined} className="flex h-[42px] w-full shrink-0 items-center justify-between gap-2 px-3.5 text-xs text-[#D0D0D0] sm:w-[148px]">
      <span className="truncate">{value}</span>
      {locked && (
        <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 text-[#888]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-label="Fixed on your plan" role="img">
          <rect x="3" y="7" width="10" height="7" rx="1.5" />
          <path d="M5 7V5a3 3 0 0 1 6 0v2" />
        </svg>
      )}
    </span>
  );
}

function Select({ value, options, onChange, label }: { value: string; options: readonly Option[]; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative w-full shrink-0 sm:w-[148px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-[42px] w-full disabled:opacity-50 items-center justify-between gap-2 rounded-[10px] bg-black/5 px-3.5 text-xs text-[#D0D0D0] outline outline-1 -outline-offset-1 transition-colors ${open ? "outline-brand" : "outline-white/80 hover:outline-brand/60"}`}
      >
        <span className="truncate">{current?.label ?? "—"}</span>
        <Icon name={icon("set-chevron.png")} className={`size-[18px] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute top-[calc(100%+6px)] right-0 z-50 w-full min-w-[210px] max-h-[252px] animate-[fade-in_200ms_ease-out_both] overflow-y-auto rounded-[10px] bg-[#141414] py-1 shadow-card outline outline-1 -outline-offset-1 outline-white/20">
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition-colors hover:bg-white/5 ${o.value === value ? "text-brand" : "text-[#D0D0D0]"}`}
              >
                {o.label}
                <span className="flex items-center gap-1.5 text-[10px] text-[#888]">
                  {o.hint}
                  {o.value === value && <span className="size-1.5 rounded-full bg-brand shadow-glow-sm" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Row = { title: string; description: string; icon: string; value: string; options: Option[]; onChange?: (v: string) => void };

/** What this rig offers right now, not a fixed list: it depends on the plan and on the rig's display. */
function useRows(picture: Picture, region: string, screenHz: number | null, onPick: (choice: Partial<PictureChoice>) => void): Row[] {
  const saved = usePreferences();
  const { size, sizes, fps, maxFps, bitrate } = picture;
  const limit = String(bitrate?.selectedKbps ?? "");
  const steps = bitrate ? bitrates(bitrate.minKbps, bitrate.maxKbps) : [];
  const activeId = size ? sizeId(size) : "";
  const sizeOptions: Option[] = sizes.length
    ? [{ value: "screen", label: "Fit this screen" }, ...[...sizes].sort((a, b) => a.width * a.height - b.width * b.height).map((m) => ({ value: sizeId(m), label: sizeLabel(m), hint: `${Math.max(...m.fps)} FPS` }))]
    : [];
  if (activeId && !sizeOptions.some((o) => o.value === activeId)) sizeOptions.unshift({ value: activeId, label: sizeLabel(size!) });

  return [
    {
      title: "Resolution",
      description: "The resolution this rig is using. Choosing another one changes the display the game sees.",
      icon: "set-monitor.png",
      value: activeId || saved.size,
      options: sizeOptions,
      onChange: (v) => {
        savePreferences({ size: v });
        onPick({ size: parseSize(v) ?? screenSize() });
      },
    },
    {
      title: "FPS",
      description: `Choose your preferred frame rate for smoother gameplay.${screenHz && fps && fps > screenHz ? ` Your screen shows ${screenHz} of them.` : ""}`,
      icon: "set-fps.png",
      value: String(fps ?? ""),
      options: frameRates(maxFps, size, sizes).map((f) => ({ value: String(f), label: `${f} FPS` })),
      onChange: (v) => {
        savePreferences({ fps: Number(v) });
        onPick({ fps: Number(v) });
      },
    },
    {
      title: "Bitrate",
      description: "The most your connection should use. Auto follows your network.",
      icon: "set-signal.png",
      value: limit,
      options: bitrate
        ? [{ value: "0", label: "Auto", hint: "Recommended" }, ...(bitrate.selectedKbps && !steps.includes(bitrate.selectedKbps) ? [bitrate.selectedKbps] : []).concat(steps).map((k) => ({ value: String(k), label: mbps(k) }))]
        : [],
      onChange: (v) => {
        savePreferences({ bitrateKbps: Number(v) });
        onPick({ bitrateKbps: Number(v) });
      },
    },
    { title: "Server", description: "Where your rig runs. Choose another region when you start your next game.", icon: "set-server.png", value: region, options: [{ value: region, label: region }] },
  ];
}

type StreamSettingsProps = {
  picture: Picture;
  /** The plan has one fixed picture. */
  locked: boolean;
  /** Where a better plan is: in the dashboard, or for someone with a trial among the plans. */
  plans: string;
  region: string;
  /** What the player's own screen can show; null while it isn't known. */
  screenHz: number | null;
  onPick: (choice: Partial<PictureChoice>) => void;
  onClose: () => void;
};

export function StreamSettings({ picture, locked, plans, region, screenHz, onPick, onClose }: StreamSettingsProps) {
  const rows = useRows(picture, region, screenHz, onPick);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="stream-settings-title">
      <button type="button" aria-label="Close settings" onClick={onClose} className="absolute inset-0 animate-[fade-in_250ms_ease-out_both] bg-black/50 backdrop-blur-sm" />

      <section className="relative w-full max-w-[1000px] animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-md bg-white/[0.03] px-3.5 py-3 outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl">
        <span aria-hidden className="pointer-events-none absolute -left-5 top-3 h-[182px] w-[472px] rounded-full bg-brand/20 blur-[100px]" />

        <div className="relative mb-3 flex items-center justify-between px-1">
          <h2 id="stream-settings-title" className="text-base font-medium text-white">
            Stream settings
            <span role="status" className="ml-3 text-xs font-light text-[#888]">
              {locked ? "Your plan plays at 1080P and 60 FPS." : picture.changing.length > 0 ? "Changing…" : picture.fps ? "" : "Available once your rig is connected"}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex size-[19px] items-center justify-center rounded-full bg-[#ED0C0C] text-white transition-transform duration-300 hover:rotate-90"
          >
            <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
              <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {locked && (
          <p className="relative mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-brand/10 px-3.5 py-2.5 text-xs text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-brand/40">
            With Performance you choose the resolution, frame rate and bitrate yourself.
            <a href={plans} target="_blank" rel="noreferrer" className="font-bold text-brand hover:underline">
              See Performance
            </a>
          </p>
        )}
        <div className="relative z-10 flex flex-col gap-3">
          {rows.map((row, i) => (
            <div
              key={row.title}
              style={{ animationDelay: `${80 + i * 70}ms` }}
              className="relative z-0 flex animate-[slide-in_450ms_cubic-bezier(0.16,1,0.3,1)_both] flex-col has-[[aria-expanded=true]]:z-40 gap-3 rounded-md bg-[#1E1E1E] p-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-2.5">
                <span className="relative flex size-[42px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/[0.03] outline outline-1 -outline-offset-1 outline-white/10">
                  <span aria-hidden className="absolute -top-16 -left-52 h-[182px] w-[472px] rounded-full bg-brand/20 blur-[100px]" />
                  <Icon name={icon(row.icon)} className="relative size-[22px] text-[#D9D9D9]" />
                </span>
                <div className="flex flex-col gap-1.5">
                  <p className="text-base leading-4 text-white">{row.title}</p>
                  <p className="text-xs leading-5 font-light text-[#D0D0D0]">{row.description}</p>
                </div>
              </div>
              {row.onChange && !locked && row.options.length > 1 ? (
                <Select label={row.title} value={row.value} options={row.options} onChange={row.onChange} />
              ) : (
                <Fixed value={row.options.find((o) => o.value === row.value)?.label ?? "—"} locked={locked && !!row.onChange} />
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
