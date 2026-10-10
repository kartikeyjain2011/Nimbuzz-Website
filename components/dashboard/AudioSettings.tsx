"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "../ui";
import { Switch } from "./PrivacySettings";
import { rowClass, SettingsIconTile, settingsSvg } from "./SettingsView";

function VolumeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2.5">
      <div className="group/slider relative h-4 w-[164px]">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#333338]" />
        <div className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,#7C3AED_0%,#A855FF_100%)]" style={{ width: `${value}%` }} />
        <div
          className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white shadow-[0_0_10px_rgba(168,85,255,0.7)] transition-transform duration-200 group-focus-within/slider:scale-100 group-hover/slider:scale-100"
          style={{ left: `${value}%` }}
        />
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Game volume"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <span className="w-8 text-xs text-[#D0D0D0] tabular-nums">{value}%</span>
    </div>
  );
}

export function AudioSettings() {
  const [volume, setVolume] = useState(30);
  const [mic, setMic] = useState(true);
  const [voice, setVoice] = useState(true);

  const rows: { id: string; title: string; desc: string; icon: ReactNode; control: ReactNode }[] = [
    {
      id: "volume",
      title: "Game Volume",
      desc: "Control the volume of in-game audio.",
      icon: settingsSvg(
        volume === 0 ? (
          <>
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            <path d="M16 9.5l5 5M21 9.5l-5 5" />
          </>
        ) : (
          <>
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            {volume > 50 && <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />}
          </>
        ),
      ),
      control: <VolumeSlider value={volume} onChange={setVolume} />,
    },
    {
      id: "mic",
      title: "Microphone",
      desc: "Manage your microphone settings.",
      icon: <Icon name="/dashboard-icons/microphone.png" className="size-[22px]" />,
      control: <Switch checked={mic} onChange={() => setMic((v) => !v)} label="Microphone" />,
    },
    {
      id: "voice",
      title: "Voice Chat",
      desc: "Configure your voice chat preferences.",
      icon: settingsSvg(
        <>
          <path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z" />
          <path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01" strokeWidth="2.2" />
        </>,
      ),
      control: <Switch checked={voice} onChange={() => setVoice((v) => !v)} label="Voice chat" />,
    },
  ];

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <li key={r.id} style={{ animationDelay: `${i * 70}ms` }} className="animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]">
          <div className={`${rowClass} flex-wrap sm:flex-nowrap`}>
            <SettingsIconTile>{r.icon}</SettingsIconTile>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-base leading-4 text-white">{r.title}</span>
              <span className="text-xs leading-5 font-light text-[#D0D0D0]">{r.desc}</span>
            </span>
            {r.control}
          </div>
        </li>
      ))}
    </ul>
  );
}
