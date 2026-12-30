"use client";

import Image from "next/image";
import { dashIcon, player } from "@/lib/dashboard";
import { ago } from "@/lib/gameCatalog";
import { Icon } from "../ui";
import { ChevronIcon, CollapseIcon } from "./icons";
import { useLaunch } from "./Launcher";
import { useLibrary } from "./Library";

export function RightPanel({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const launch = useLaunch();
  const { recent, ready } = useLibrary();
  const xpPct = Math.round((player.xp / player.xpGoal) * 100);

  return (
    <>
    <button
      type="button"
      onClick={onToggle}
      aria-label="Open side panel"
      aria-expanded={open}
      className={`fixed top-[74px] right-0 z-30 hidden h-10 w-7 items-center justify-center rounded-l-lg bg-[#0E0E0E]/90 text-[#888] outline outline-1 -outline-offset-1 outline-[#201B1B] backdrop-blur transition-all duration-500 ease-snap hover:w-9 hover:text-brand xl:flex ${
        open ? "pointer-events-none translate-x-full opacity-0" : "translate-x-0 opacity-100 delay-300"
      }`}
    >
      <ChevronIcon className="size-4 rotate-180" />
    </button>
    <aside
      aria-hidden={!open}
      inert={!open}
      className={`sticky top-0 hidden h-svh shrink-0 overflow-hidden border-l border-[#201B1B] transition-[width,opacity] duration-500 ease-snap xl:block ${open ? "w-[242px] opacity-100" : "w-0 border-l-0 opacity-0"}`}
    >
    <div className="no-scrollbar relative flex h-full w-[242px] flex-col gap-4 overflow-y-auto bg-[linear-gradient(90deg,#000_0%,#0E0E0E_100%)] pb-6">
      <span aria-hidden className="pointer-events-none absolute -top-28 left-[121px] h-[182px] w-[472px] rounded-full bg-[rgba(1,218,127,0.53)] blur-[100px]" />

      <button
        type="button"
        onClick={onToggle}
        aria-label="Close side panel"
        title="Close panel"
        className="absolute top-2 right-2 z-10 flex size-7 items-center justify-center rounded-md text-[#888] transition-colors hover:bg-white/5 hover:text-white"
      >
        <CollapseIcon className="size-[18px] -scale-x-100" />
      </button>

      <div className="relative flex h-20 shrink-0 items-center gap-1.5 border-b-[0.5px] border-[#B9B9B9] px-5">
        <span className="flex size-[45px] shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-[0_0_9.6px_rgba(22,163,74,0.28)]">
          <Icon name={dashIcon("ion_trophy")} className="size-6" />
        </span>
        <div className="flex flex-1 flex-col gap-1.5">
          <p className="text-base font-bold text-white">Level {player.level}</p>
          <div className="flex justify-between text-[9px]">
            <span className="text-white">XP Progress</span>
            <span className="text-brand">
              {player.xp.toLocaleString()} / {player.xpGoal.toLocaleString()}
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-[#1F1F1F]">
            <div
              className="h-full origin-left animate-[bar-grow_1.4s_cubic-bezier(0.16,1,0.3,1)_0.3s_both] rounded-full bg-[linear-gradient(90deg,#16A34A_0%,#4ADE80_100%)]"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="relative flex flex-col gap-6 px-4">
        <section className="flex flex-col gap-4">
          <p className="px-2 text-xs text-[#E9E8EB]">Recently Played</p>
          <ul className="flex flex-col gap-3">
            {ready && !recent.length && <li className="px-1.5 text-xs text-[#888]">Games you play show up here.</li>}
            {recent.slice(0, 4).map((game, i) => (
              <li
                key={game.slug}
                style={{ animationDelay: `${200 + i * 90}ms` }}
                className="group flex animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] items-center justify-between rounded-md p-1.5 transition-colors hover:bg-white/5"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="relative size-[45px] shrink-0 overflow-hidden rounded-[3px] bg-white/10">
                    {game.image && <Image src={game.image} alt="" fill sizes="45px" className="object-cover transition-transform duration-500 group-hover:scale-110" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base text-white">{game.title}</p>
                    <p className="text-[10px] leading-5 text-[#888]">Last Played {ago(game.lastPlayed!)}</p>
                  </div>
                </div>
                <button type="button" onClick={() => launch(game.title)} aria-label={`Resume ${game.title}`} className="flex size-6 shrink-0 items-center justify-center rounded-[4.4px] bg-brand text-white shadow-[0_0_36px_1.5px_rgba(22,163,74,0.28)] transition-transform group-hover:scale-110">
                  <Icon name={dashIcon("at-icons_play")} className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
    </aside>
    </>
  );
}
