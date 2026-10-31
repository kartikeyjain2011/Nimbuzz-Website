import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { player, profile } from "@/lib/dashboard";
import { gameHref } from "@/lib/gameDetail";
import { Reveal } from "../Reveal";
import { RawgImage } from "../RawgArt";
import { ProfileHeader } from "./ProfileHeader";
import { RowHeader } from "./Rows";

const panel = "rounded-xl bg-[#0E0E0E] outline outline-1 -outline-offset-1 outline-[#201B1B]";

const tierStyles: Record<string, string> = {
  Gold: "bg-brand/[0.13] text-brand",
  Silver: "bg-[#888822] text-[#BBBB33]",
  Bronze: "bg-[rgba(170,85,0,0.13)] text-[#FF8800]",
  Plat: "bg-brand/[0.13] text-brand",
};

function SidePanel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${panel} flex flex-col gap-3 p-3.5`}>
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-white">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function ProfileView() {
  const xpPct = Math.round((player.xp / player.xpGoal) * 100);

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 -top-[60px] h-[420px] overflow-hidden">
        <Image src={profile.banner} alt="" fill priority sizes="(min-width: 1024px) 800px, 100vw" className="animate-[ken-burns_20s_ease-out_both] object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(0,0,0,0.8)_60%,#000_100%)]" />
      </div>

      <div className="relative mx-auto flex max-w-[1100px] flex-col gap-6 px-4 pt-32 pb-16 sm:px-[34px] sm:pt-[180px]">
        <Reveal step="first">
          <ProfileHeader />
        </Reveal>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_184px]">
          <div className="flex min-w-0 flex-col gap-5">
            <Reveal step="second" className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Gaming Stats</h2>
                <span className="text-xs text-white">Updated 2 hours ago</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {profile.stats.map((s) => (
                  <div key={s.label} className={`${panel} flex flex-col gap-1.5 p-3.5 transition-colors hover:outline-brand/50`}>
                    <span className="flex items-center gap-1.5 text-[10px] font-medium text-[#888]">
                      <span className="text-lg">{s.icon}</span>
                      {s.label}
                    </span>
                    <span className="text-lg font-bold text-white sm:text-[22px]">{s.value}</span>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal step="second" className="flex flex-col gap-3">
              <RowHeader title="Favorite Games" href="/dashboard/library" />
              <div className="relative">
                <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:gap-[19px] sm:px-0">
                  {profile.favorites.map((g, i) => (
                    <Link
                      key={g.title}
                      href={gameHref(g.title)}
                      style={{ animationDelay: `${i * 60}ms` }}
                      className="group relative aspect-[166/259] w-[140px] shrink-0 animate-[fade-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] snap-start overflow-hidden rounded-[11px] shadow-poster outline outline-[1.39px] -outline-offset-[1.39px] outline-white/80 transition-all duration-500 ease-snap hover:-translate-y-1.5 hover:outline-brand sm:w-[166px]"
                    >
                      <RawgImage title={g.title} src={g.image} alt={g.title} fill sizes="166px" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.44)_50%,#000_100%)]" />
                      <span className="absolute inset-x-2.5 bottom-3 line-clamp-3 text-sm leading-tight text-white capitalize sm:text-[16.6px]">{g.title}</span>
                    </Link>
                  ))}
                </div>
                <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-12 bg-[linear-gradient(270deg,#0A0A0A_0%,rgba(10,10,10,0)_100%)] sm:block" />
              </div>
            </Reveal>

            <Reveal step="third" className="flex flex-col gap-3">
              <RowHeader title="Achievements & Badges" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {profile.achievements.map((a) => (
                  <div key={a.title} className={`${panel} flex flex-col gap-2 rounded-[10px] p-3 transition-all duration-300 hover:-translate-y-1 hover:outline-brand/50`}>
                    <div className="flex items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-brand/[0.13] text-base">{a.icon}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[9px] ${tierStyles[a.tier]}`}>{a.tier}</span>
                    </div>
                    <p className="text-[11px] font-bold text-white">{a.title}</p>
                    <p className="text-[9px] text-[#888]">{a.desc}</p>
                    <div className="h-[3px] overflow-hidden rounded-full bg-[#333338]">
                      <div className="h-full origin-left animate-[bar-grow_1.2s_cubic-bezier(0.16,1,0.3,1)_0.5s_both] rounded-full bg-brand" style={{ width: `${a.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal step="third" className="grid gap-4 sm:grid-cols-3 lg:flex lg:flex-col">
            <SidePanel title="Level & Badges">
              <div className="flex items-center gap-2">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-white shadow-[0_0_12px_rgba(22,163,74,0.28)]">{player.level}</span>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-white">Level {player.level}</span>
                  <span className="text-[9px] text-[#888]">{profile.rank}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[9px]">
                  <span className="text-[#888]">XP Progress</span>
                  <span className="text-brand">
                    {player.xp.toLocaleString("en-US")} / {player.xpGoal.toLocaleString("en-US")}
                  </span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#1F1F1F]">
                  <div className="h-full origin-left animate-[bar-grow_1.2s_cubic-bezier(0.16,1,0.3,1)_0.5s_both] rounded-full bg-[linear-gradient(90deg,#16A34A_0%,#4ADE80_100%)]" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
              <span className="text-xs font-bold text-white">Recent Badges</span>
              <div className="flex flex-wrap gap-2">
                {profile.badges.map((b) => (
                  <span key={b.icon} className="flex size-[30px] items-center justify-center rounded-lg text-base transition-transform hover:scale-110" style={{ background: b.bg }}>
                    {b.icon}
                  </span>
                ))}
              </div>
            </SidePanel>

            <SidePanel title="Gaming Streak" aside={<span className="rounded-full bg-brand/[0.13] px-1.5 py-0.5 text-[10px] font-bold text-brand">{profile.streak.days} Days 🔥</span>}>
              <div className="flex justify-between">
                {profile.streak.week.map((d, i) => {
                  const done = i < profile.streak.done;
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <span className="text-[8px] text-[#888]">{d}</span>
                      <span
                        style={{ animationDelay: `${i * 60}ms` }}
                        className={`flex size-[18px] animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] items-center justify-center rounded-full text-[9px] ${
                          done ? "bg-brand text-black" : "bg-brand/20 text-[#888]"
                        }`}
                      >
                        {done ? "✓" : "-"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </SidePanel>

            <SidePanel title="Devices">
              {profile.devices.map((d) => (
                <div key={d.name} className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-brand/[0.07] text-lg">{d.icon}</span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-bold text-white">{d.name}</span>
                    <span className={`text-[9px] ${d.active ? "text-brand" : "text-[#888]"}`}>{d.status}</span>
                  </div>
                </div>
              ))}
            </SidePanel>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
