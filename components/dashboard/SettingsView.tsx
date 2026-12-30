import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { dashIcon } from "@/lib/dashboard";
import { scenes } from "@/lib/media";
import { Reveal } from "../Reveal";
import { Icon } from "../ui";
import { ChevronIcon } from "./icons";

export const settingsSvg = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-[22px]">
    {path}
  </svg>
);

export const rowClass = "group flex w-full items-center gap-2.5 rounded-md bg-[#1E1E1E] p-2.5 text-left transition-all duration-300 hover:bg-[#252525]";

export function SettingsIconTile({ children }: { children: ReactNode }) {
  return (
    <span className="relative flex size-[42px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/[0.03] text-[#D9D9D9] outline outline-1 -outline-offset-1 outline-white/10 transition-colors group-hover:text-brand">
      <span aria-hidden className="absolute -inset-6 bg-brand/20 opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
      <span className="relative">{children}</span>
    </span>
  );
}

export function SettingsShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 -top-[60px] h-[380px] overflow-hidden">
        <Image src={scenes.shadows} alt="" fill priority sizes="100vw" className="animate-[ken-burns_20s_ease-out_both] object-cover opacity-80" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_20%,#000_100%)]" />
      </div>

      <div className="relative mx-auto flex max-w-[1040px] flex-col gap-10 px-4 pt-28 pb-16 sm:px-[34px] sm:pt-[120px]">
        <Reveal step="first" className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-medium text-white sm:text-[30px]">{title}</h1>
          <p className="text-base text-[#D0D0D0]">{subtitle}</p>
        </Reveal>
        <Reveal step="second">{children}</Reveal>
      </div>
    </div>
  );
}

const sections: { title: string; desc: string; icon: ReactNode; href?: string }[] = [
  {
    title: "Account",
    desc: "Update your profile, email, phone, and password.",
    href: "/dashboard/settings/account",
    icon: settingsSvg(
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" />
      </>,
    ),
  },
  {
    title: "Security",
    desc: "Manage login sessions, 2FA, and account security.",
    href: "/dashboard/settings/security",
    icon: settingsSvg(
      <>
        <rect x="4.5" y="10" width="15" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>,
    ),
  },
  { title: "Gaming", desc: "Manage streaming and gaming preferences.", href: "/dashboard/settings/gaming", icon: <Icon name={dashIcon("famicons_game-controller")} className="size-[22px]" /> },
  { title: "Controller", desc: "Test your controller, set up its buttons, sticks and vibration.", href: "/dashboard/settings/controller", icon: <Icon name="/dashboard-icons/famicons_game-controller-outline.svg" className="size-[22px]" /> },
  { title: "Audio", desc: "Adjust game volume, microphone, and voice chat.", href: "/dashboard/settings/audio", icon: <Icon name="/dashboard-icons/microphone.png" className="size-[22px]" /> },
  { title: "Privacy & Notifications", desc: "Manage your privacy and notification preferences.", href: "/dashboard/settings/privacy", icon: <Icon name="/dashboard-icons/bell.png" className="size-[22px]" /> },
];

export function SettingsView() {
  return (
    <SettingsShell title="Settings" subtitle="Manage your account, security, and preferences.">
      <ul className="flex flex-col gap-3">
        {sections.map((s, i) => {
          const inner = (
            <>
              <SettingsIconTile>{s.icon}</SettingsIconTile>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-base leading-4 text-white">{s.title}</span>
                <span className="text-xs leading-5 font-light text-[#D0D0D0]">{s.desc}</span>
              </span>
              <ChevronIcon className="size-[18px] shrink-0 text-white transition-transform duration-300 group-hover:translate-x-1" />
            </>
          );
          const cls = `${rowClass} hover:outline hover:outline-1 hover:-outline-offset-1 hover:outline-brand/50`;
          return (
            <li key={s.title} style={{ animationDelay: `${i * 70}ms` }} className="animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]">
              {s.href ? (
                <Link href={s.href} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" className={cls}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </SettingsShell>
  );
}
