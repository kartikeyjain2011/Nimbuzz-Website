"use client";

import { useState, type ReactNode } from "react";
import { rowClass, SettingsIconTile, settingsSvg } from "./SettingsView";

type Session = { device: string; location: string; seen: string; current?: boolean };

const initialSessions: Session[] = [
  { device: "Windows · Chrome", location: "Mumbai, IN", seen: "Active now", current: true },
  { device: "MacBook Pro · Safari", location: "Mumbai, IN", seen: "2 hours ago" },
  { device: "iPhone 14 Pro · Nimbus app", location: "Pune, IN", seen: "3 hours ago" },
];

const activity = [
  { label: "Signed in from Windows · Chrome", time: "Today, 10:42 AM", ok: true },
  { label: "Password changed", time: "12 Sep 2026, 6:15 PM", ok: true },
  { label: "2FA enabled with authenticator app", time: "02 Sep 2026, 9:03 PM", ok: true },
  { label: "Blocked sign-in attempt from Frankfurt, DE", time: "28 Aug 2026, 3:21 AM", ok: false },
];

const inputClass =
  "h-10 w-full rounded-lg bg-black/40 px-3 text-sm text-white outline outline-1 -outline-offset-1 outline-white/15 transition-[outline-color] placeholder:text-[#666] focus:outline-brand";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

const strengthLabel = ["Too weak", "Weak", "Fair", "Good", "Strong"];
const strengthColor = ["bg-[#EA3232]", "bg-[#EA3232]", "bg-[#FF8800]", "bg-[#BBBB33]", "bg-brand"];

function PasswordPanel() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saved, setSaved] = useState(false);
  const score = strength(pw);
  const mismatch = confirm.length > 0 && confirm !== pw;
  const canSave = score >= 3 && !mismatch && confirm.length > 0;

  return (
    <form
      className="grid gap-3 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSave) return;
        setSaved(true);
        setPw("");
        setConfirm("");
      }}
    >
      <input type="password" placeholder="Current password" autoComplete="current-password" className={inputClass} onChange={() => setSaved(false)} />
      <div className="flex flex-col gap-1.5">
        <input type="password" placeholder="New password" autoComplete="new-password" value={pw} onChange={(e) => (setPw(e.target.value), setSaved(false))} className={inputClass} />
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < score ? strengthColor[score] : "bg-[#333338]"}`} />
            ))}
          </div>
          <span className="w-14 text-right text-[10px] text-[#888]">{pw ? strengthLabel[score] : ""}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <input type="password" placeholder="Confirm new password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        <span className="h-3.5 text-[10px] text-[#EA3232]">{mismatch && "Passwords don't match"}</span>
      </div>
      <div className="flex items-center justify-between gap-3 sm:col-span-3">
        <span className={`text-xs text-brand transition-opacity ${saved ? "opacity-100" : "opacity-0"}`}>✓ Password updated</span>
        <button type="submit" disabled={!canSave} className="h-9 rounded-md bg-brand px-4 text-xs font-bold text-white shadow-glow transition-all hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-40 disabled:shadow-none">
          Update Password
        </button>
      </div>
    </form>
  );
}

function SessionsPanel() {
  const [sessions, setSessions] = useState(initialSessions);
  const others = sessions.filter((s) => !s.current);

  return (
    <div className="flex flex-col gap-2">
      {sessions.map((s) => (
        <div key={s.device} className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm text-white">
              {s.device}
              {s.current && <span className="ml-2 rounded bg-brand/15 px-1.5 py-0.5 text-[10px] text-brand">This device</span>}
            </p>
            <p className="text-[11px] text-[#888]">
              {s.location} · {s.seen}
            </p>
          </div>
          {!s.current && (
            <button type="button" onClick={() => setSessions((prev) => prev.filter((p) => p.device !== s.device))} className="shrink-0 text-xs text-[#EA3232] transition-opacity hover:opacity-80">
              Sign out
            </button>
          )}
        </div>
      ))}
      {others.length > 0 && (
        <button type="button" onClick={() => setSessions((prev) => prev.filter((p) => p.current))} className="self-end text-xs text-[#D0D0D0] underline-offset-2 hover:text-white hover:underline">
          Sign out of all other devices
        </button>
      )}
    </div>
  );
}

function TwoFactorPanel({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg bg-black/30 px-3 py-3">
      <div>
        <p className="text-sm text-white">Authenticator app</p>
        <p className="text-[11px] text-[#888]">{enabled ? "Codes from your authenticator app are required at sign-in." : "Turn on to require a one-time code when you sign in."}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Two-factor authentication"
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${enabled ? "bg-brand shadow-glow-sm" : "bg-[#333338]"}`}
      >
        <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform duration-300 ease-snap ${enabled ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

function ActivityPanel() {
  return (
    <ul className="flex flex-col gap-2">
      {activity.map((a) => (
        <li key={a.label} className="flex items-center gap-3 rounded-lg bg-black/30 px-3 py-2.5">
          <span className={`size-2 shrink-0 rounded-full ${a.ok ? "bg-brand" : "bg-[#EA3232]"}`} />
          <span className="min-w-0 flex-1 truncate text-sm text-white">{a.label}</span>
          <span className="shrink-0 text-[11px] text-[#888]">{a.time}</span>
        </li>
      ))}
    </ul>
  );
}

export function SecuritySettings() {
  const [open, setOpen] = useState<string | null>(null);
  const [twoFactor, setTwoFactor] = useState(true);

  const rows: { id: string; title: string; desc: string; pill: string; icon: ReactNode; panel: ReactNode }[] = [
    {
      id: "password",
      title: "Password",
      desc: "Keep your account secure by choosing a strong, unique password.",
      pill: "Window (This Device)",
      icon: settingsSvg(
        <>
          <rect x="3" y="7" width="18" height="10" rx="2" />
          <path d="M7 12h.01M11 12h.01M15 12h.01" strokeWidth="2.4" />
        </>,
      ),
      panel: <PasswordPanel />,
    },
    {
      id: "sessions",
      title: "Login Sessions",
      desc: "View and manage devices signed in to your account.",
      pill: "Window (This Device)",
      icon: settingsSvg(
        <>
          <rect x="2.5" y="4" width="19" height="13" rx="1.5" />
          <path d="M8 21h8M12 17v4" />
        </>,
      ),
      panel: <SessionsPanel />,
    },
    {
      id: "2fa",
      title: "Two-Factor Authentication",
      desc: "Add an extra layer of protection to your account.",
      pill: twoFactor ? "2FA Activated" : "2FA Off",
      icon: settingsSvg(
        <>
          <rect x="13" y="3" width="8" height="17" rx="1.5" />
          <path d="M3 13h8M7 9.5V6.5a2 2 0 0 1 4 0v3M5 13v5h4" />
        </>,
      ),
      panel: <TwoFactorPanel enabled={twoFactor} onToggle={() => setTwoFactor((v) => !v)} />,
    },
    {
      id: "activity",
      title: "Account Security",
      desc: "Review your security settings and account activity.",
      pill: "Recent Activites",
      icon: settingsSvg(
        <>
          <circle cx="12" cy="7" r="3.5" />
          <path d="M5.5 20.5c.8-4 3.4-6 6.5-6s5.7 2 6.5 6" />
        </>,
      ),
      panel: <ActivityPanel />,
    },
  ];

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r, i) => {
        const isOpen = open === r.id;
        return (
          <li key={r.id} style={{ animationDelay: `${i * 70}ms` }} className="animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]">
            <div className={`overflow-hidden rounded-md bg-[#1E1E1E] outline outline-1 -outline-offset-1 transition-[outline-color] duration-300 ${isOpen ? "outline-brand/50" : "outline-transparent"}`}>
              <div className={`${rowClass} flex-wrap sm:flex-nowrap`}>
                <SettingsIconTile>{r.icon}</SettingsIconTile>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-base leading-4 text-white">{r.title}</span>
                  <span className="text-xs leading-5 font-light text-[#D0D0D0]">{r.desc}</span>
                </span>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`panel-${r.id}`}
                  onClick={() => setOpen(isOpen ? null : r.id)}
                  className={`ml-auto flex h-[42px] w-[148px] shrink-0 items-center justify-between gap-1.5 rounded-[10px] bg-black/5 px-3.5 text-left text-xs leading-tight text-[#D0D0D0] outline outline-1 -outline-offset-1 transition-colors duration-300 hover:text-white ${
                    isOpen ? "outline-brand" : "outline-white/80"
                  }`}
                >
                  {r.pill}
                  <svg viewBox="0 0 18 18" className={`size-[18px] shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M5 7.5l4 4 4-4" />
                  </svg>
                </button>
              </div>
              <div id={`panel-${r.id}`} className={`grid transition-[grid-template-rows] duration-500 ease-snap ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="overflow-hidden">
                  <div className="border-t border-white/5 p-3 sm:pl-[62px]">{r.panel}</div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
