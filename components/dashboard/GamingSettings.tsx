"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui";
import { rowClass, SettingsIconTile } from "./SettingsView";

export type Setting = { id: string; title: string; desc: string; icon: string; options: { value: string; hint?: string }[]; initial: string };

const settings: Setting[] = [
  {
    id: "resolution",
    title: "Resolution",
    desc: "Set the streaming resolution for the best balance of quality and performance.",
    icon: "/dashboard-icons/set-monitor.png",
    options: [{ value: "720P (HD)" }, { value: "1080P (Full HD)" }, { value: "1440P (2K)", hint: "Pro" }, { value: "2160P (4K)", hint: "Premium" }],
    initial: "1080P (Full HD)",
  },
  {
    id: "fps",
    title: "FPS",
    desc: "Choose your preferred frame rate for smoother gameplay.",
    icon: "/dashboard-icons/set-fps.png",
    options: [{ value: "30 FPS" }, { value: "60 FPS" }, { value: "120 FPS", hint: "Pro" }, { value: "240 FPS", hint: "Ultimate" }],
    initial: "60 FPS",
  },
  {
    id: "bitrate",
    title: "Bitrate",
    desc: "Adjust the video quality based on your internet connection.",
    icon: "/dashboard-icons/set-signal.png",
    options: [{ value: "Auto", hint: "Recommended" }, { value: "15 Mbps" }, { value: "25 Mbps" }, { value: "50 Mbps" }, { value: "75 Mbps" }],
    initial: "Auto",
  },
  {
    id: "server",
    title: "Server Preference",
    desc: "Select a preferred server region for lower latency.",
    icon: "/dashboard-icons/set-server.png",
    options: [{ value: "Auto (Best)", hint: "Lowest ping" }, { value: "Mumbai", hint: "18 ms" }, { value: "Chennai", hint: "26 ms" }, { value: "Dubai", hint: "54 ms" }, { value: "Singapore", hint: "72 ms" }],
    initial: "Auto (Best)",
  },
];

export function Dropdown({ setting, value, onChange, open, onOpenChange }: { setting: Setting; value: string; onChange: (v: string) => void; open: boolean; onOpenChange: (o: boolean) => void }) {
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
        onClick={() => onOpenChange(!open)}
        className={`flex h-[42px] w-[148px] items-center justify-between gap-1.5 rounded-[10px] bg-black/5 px-3.5 text-left text-xs text-[#D0D0D0] outline outline-1 -outline-offset-1 transition-colors duration-300 hover:text-white ${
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
          className="absolute top-[calc(100%+6px)] right-0 z-50 w-[190px] animate-[preview-in_220ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-[10px] bg-[#141414]/95 p-1 shadow-card outline outline-1 -outline-offset-1 outline-white/15 backdrop-blur-md"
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
  const [values, setValues] = useState(() => Object.fromEntries(settings.map((s) => [s.id, s.initial])));
  const [open, setOpen] = useState<string | null>(null);

  return (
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
              value={values[s.id]}
              onChange={(v) => setValues((prev) => ({ ...prev, [s.id]: v }))}
              open={open === s.id}
              onOpenChange={(o) => setOpen(o ? s.id : null)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
