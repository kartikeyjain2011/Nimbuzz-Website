"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "../ui";
import { Dropdown, type Setting } from "./GamingSettings";
import { rowClass, SettingsIconTile, settingsSvg } from "./SettingsView";

const notifyOptions = [{ value: "Recent Activites" }, { value: "All updates" }, { value: "Important only" }, { value: "Weekly digest" }, { value: "Off" }];

const visibility: Setting = {
  id: "visibility",
  title: "Profile Visibility",
  desc: "Choose who can see your profile and activity.",
  icon: "",
  options: [{ value: "Public", hint: "Everyone" }, { value: "Friends Only" }, { value: "Private", hint: "Only you" }],
  initial: "Private",
};

const subscription: Setting = { id: "subscription", title: "Subscription & Payments", desc: "Updates about your subscription, payments, and billing.", icon: "", options: notifyOptions, initial: "Recent Activites" };
const promotions: Setting = { id: "promotions", title: "Promotions", desc: "Receive updates about new games, offers, and events.", icon: "", options: notifyOptions, initial: "Recent Activites" };

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`ml-auto flex h-5 w-10 shrink-0 items-center rounded-full p-0.5 transition-all duration-300 ${checked ? "bg-brand shadow-[0_0_50px_2px_rgba(22,163,74,0.28)]" : "bg-[#333338]"}`}
    >
      <span className={`size-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-snap ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}

export function PrivacySettings() {
  const [values, setValues] = useState<Record<string, string>>({ visibility: visibility.initial, subscription: subscription.initial, promotions: promotions.initial });
  const [gamingNotifs, setGamingNotifs] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  const dropdown = (s: Setting) => (
    <Dropdown setting={s} value={values[s.id]} onChange={(v) => setValues((p) => ({ ...p, [s.id]: v }))} open={open === s.id} onOpenChange={(o) => setOpen(o ? s.id : null)} />
  );

  const rows: { id: string; title: string; desc: string; icon: ReactNode; control: ReactNode }[] = [
    {
      id: visibility.id,
      title: visibility.title,
      desc: visibility.desc,
      icon: settingsSvg(
        <>
          <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="2.8" />
        </>,
      ),
      control: dropdown(visibility),
    },
    {
      id: "gaming",
      title: "Gaming Notifications",
      desc: "Updates about your games, activity, and friends.",
      icon: <Icon name="/dashboard-icons/bell.png" className="size-[22px]" />,
      control: <Switch checked={gamingNotifs} onChange={() => setGamingNotifs((v) => !v)} label="Gaming notifications" />,
    },
    {
      id: subscription.id,
      title: subscription.title,
      desc: subscription.desc,
      icon: settingsSvg(
        <>
          <rect x="2.5" y="5" width="19" height="14" rx="2" />
          <path d="M2.5 10h19M6.5 15h4" />
        </>,
      ),
      control: dropdown(subscription),
    },
    {
      id: promotions.id,
      title: promotions.title,
      desc: promotions.desc,
      icon: settingsSvg(
        <>
          <path d="M20.5 12.5l-8 8a1.5 1.5 0 0 1-2.1 0l-6.9-6.9a1.5 1.5 0 0 1-.4-1.1V4.5a1 1 0 0 1 1-1h8a1.5 1.5 0 0 1 1.1.4l7.3 7.3a1 1 0 0 1 0 1.3z" />
          <circle cx="8" cy="8" r="1.4" />
        </>,
      ),
      control: dropdown(promotions),
    },
  ];

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <li key={r.id} style={{ animationDelay: `${i * 70}ms` }} className={`relative animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] ${open === r.id ? "z-40" : "z-0"}`}>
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
