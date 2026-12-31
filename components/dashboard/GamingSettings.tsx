"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { choosesPicture } from "@/lib/plans";
import { defaults, FIXED_PICTURE, savePreferences, usePreferences, type StreamPreferences } from "@/lib/stream/preferences";
import { mbps, parseSize, sizeId, sizeLabel } from "@/lib/stream/video";
import { Icon } from "../ui";
import { useSubscription } from "../useSubscription";
import { rowClass, SettingsIconTile } from "./SettingsView";

export type Setting = { id: string; title: string; desc: string; icon: string; options: { value: string; hint?: string }[]; initial: string };

type SavedSetting = Setting & { key: keyof StreamPreferences; choices: { label: string; value: string | number; hint?: string }[] };

const savedSetting = (key: keyof StreamPreferences, title: string, desc: string, icon: string, choices: SavedSetting["choices"]): SavedSetting => ({
  id: key,
  key,
  title,
  desc,
  icon: `/dashboard-icons/${icon}`,
  choices,
  options: choices.map((c) => ({ value: c.label, hint: c.hint })),
  initial: choices.find((c) => c.value === defaults[key])!.label,
});

/** Starting point for every game. While playing, the stream's own settings offer everything the rig can do. */
const settings: SavedSetting[] = [
  savedSetting("size", "Resolution", "Set the streaming resolution for the best balance of quality and performance.", "set-monitor.png", [
    { label: "Fit this screen", value: "screen" },
    { label: "720P (HD)", value: "1280x720" },
    { label: "1080P (Full HD)", value: "1920x1080" },
    { label: "1440P (2K)", value: "2560x1440", hint: "Performance" },
    { label: "2160P (4K)", value: "3840x2160", hint: "Performance" },
    ...["1920x1200", "2560x1600", "2560x1080", "3440x1440"].map((size) => ({ label: sizeLabel(parseSize(size)!), value: size, hint: size === "1920x1200" ? "16:10" : "Performance" })),
  ]),
  savedSetting("fps", "FPS", "Choose your preferred frame rate for smoother gameplay.", "set-fps.png", [
    { label: "30 FPS", value: 30 },
    { label: "60 FPS", value: 60 },
    ...[90, 120, 144, 160, 165, 190, 240].map((fps) => ({ label: `${fps} FPS`, value: fps, hint: "Performance" })),
  ]),
  savedSetting("bitrateKbps", "Bitrate", "The most your connection should use. Auto follows your network.", "set-signal.png", [
    { label: "Auto", value: 0, hint: "Recommended" },
    ...[5, 10, 15, 25, 50, 75, 100].map((m) => ({ label: `${m} Mbps`, value: m * 1000 })),
  ]),
  savedSetting("region", "Server Preference", "Select a preferred server region for lower latency.", "set-server.png", [
    { label: "Auto (Best)", value: "auto" },
    { label: "Mumbai", value: "mumbai" },
    { label: "Dubai", value: "dubai" },
  ]),
];

/** A choice made while playing can be one that isn't in the short list above. */
function currentLabel(s: SavedSetting, value: string | number) {
  const choice = s.choices.find((c) => c.value === value);
  if (choice) return choice.label;
  if (s.key === "fps") return `${value} FPS`;
  if (s.key === "bitrateKbps") return mbps(Number(value));
  return s.key === "size" ? sizeLabel(parseSize(String(value))!) : s.initial;
}

export function Dropdown({ setting, value, onChange, open, onOpenChange, disabled = false }: { setting: Setting; value: string; onChange: (v: string) => void; open: boolean; onOpenChange: (o: boolean) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={ref} className="relative ml-auto shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={setting.title}
        disabled={disabled}
        onClick={() => onOpenChange(!open)}
        className={`flex h-[42px] disabled:pointer-events-none disabled:opacity-50 w-[148px] items-center justify-between gap-1.5 rounded-[10px] bg-black/5 px-3.5 text-left text-xs text-[#D0D0D0] outline outline-1 -outline-offset-1 transition-colors duration-300 hover:text-white ${
          open ? "outline-brand" : "outline-white/80"
        }`}
      >
        <span className="truncate">{value}</span>
        <svg viewBox="0 0 18 18" className={`size-[18px] shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M5 7.5l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={setting.title}
          className="absolute top-[calc(100%+6px)] right-0 z-50 w-[190px] animate-[preview-in_220ms_cubic-bezier(0.16,1,0.3,1)_both] max-h-[320px] overflow-y-auto rounded-[10px] bg-[#141414]/95 p-1 shadow-card outline outline-1 -outline-offset-1 outline-white/15 backdrop-blur-md"
        >
          {setting.options.map((o) => {
            const selected = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(o.value);
                    onOpenChange(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                    selected ? "bg-brand/15 text-brand" : "text-[#D0D0D0] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span>{o.value}</span>
                  <span className="flex items-center gap-1.5 text-[10px] text-[#888]">
                    {o.hint}
                    {selected && <span className="text-brand">✓</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function GamingSettings() {
  const saved = usePreferences();
  const [open, setOpen] = useState<string | null>(null);
  const { plan, isLoaded } = useSubscription();
  // the picture is the plan's: Standard has one, Performance chooses. The region is everyone's own choice
  const fixed: Partial<Record<SavedSetting["key"], string | number>> | null = choosesPicture(plan) ? null : { size: sizeId(FIXED_PICTURE.size), fps: FIXED_PICTURE.fps, bitrateKbps: FIXED_PICTURE.bitrateKbps };

  return (
    <>
    {isLoaded && fixed && (
      <p className="mb-3 text-xs leading-5 text-[#D0D0D0]">
        Your plan plays at 1080P and 60 FPS.{" "}
        <Link href="/dashboard/subscription?plan=performance" className="text-brand hover:underline">Performance</Link> lets you choose the resolution, frame rate and bitrate.
      </p>
    )}
    <ul className="flex flex-col gap-3">
      {settings.map((s, i) => (
        <li
          key={s.id}
          style={{ animationDelay: `${i * 70}ms` }}
          className={`relative animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] ${open === s.id ? "z-40" : "z-0"}`}
        >
          <div className={`${rowClass} flex-wrap sm:flex-nowrap`}>
            <SettingsIconTile>
              <Icon name={s.icon} className="size-[22px]" />
            </SettingsIconTile>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-base leading-4 text-white">{s.title}</span>
              <span className="text-xs leading-5 font-light text-[#D0D0D0]">{s.desc}</span>
            </span>
            <Dropdown
              setting={s}
              value={currentLabel(s, fixed?.[s.key] ?? saved[s.key])}
              disabled={fixed?.[s.key] !== undefined}
              onChange={(v) => savePreferences({ [s.key]: s.choices.find((c) => c.label === v)!.value })}
              open={open === s.id}
              onOpenChange={(o) => setOpen(o ? s.id : null)}
            />
          </div>
        </li>
      ))}
    </ul>
    </>
  );
}
