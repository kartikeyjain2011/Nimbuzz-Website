"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dashIcon } from "@/lib/dashboard";
import { canStart, searchGames } from "@/lib/gameCatalog";
import { useGames } from "../Games";
import { Icon } from "../ui";

const href = (slug: string) => `/dashboard/games/${slug}`;

/** The search box in the top bar: games of the library, forgiving about spelling. */
export function GameSearch({ className }: { className: string }) {
  const { games } = useGames();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const hits = searchGames(games, q);

  useEffect(() => {
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const done = () => {
    setOpen(false);
    setQ("");
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (!hits.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAt((i) => (i + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === "Enter") {
      router.push(href(hits[Math.min(at, hits.length - 1)].slug));
      done();
    }
  };

  return (
    <div ref={box} className="relative">
      <label className={`group flex h-8 w-[180px] items-center gap-1.5 rounded-[20px] px-2.5 transition-[width] duration-500 ease-snap focus-within:w-[260px] sm:w-[220px] ${className}`}>
        <Icon name={dashIcon("boxicons_search")} className="size-[18px] shrink-0 text-[#888] transition-colors group-focus-within:text-brand" />
        <input
          type="search"
          role="combobox"
          aria-label="Search games"
          aria-expanded={open && q.trim() !== ""}
          aria-controls="game-search"
          aria-activedescendant={open && hits.length ? `game-search-${Math.min(at, hits.length - 1)}` : undefined}
          autoComplete="off"
          placeholder="Search..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className="w-full bg-transparent text-xs font-medium text-white placeholder:text-[#888] focus:outline-none"
        />
      </label>
      {open && q.trim() !== "" && (
        <ul id="game-search" role="listbox" aria-label="Games" className="no-scrollbar absolute top-10 right-0 z-40 max-h-[70vh] w-[min(320px,calc(100vw-32px))] animate-[fade-in_200ms_ease-out_both] overflow-y-auto rounded-xl bg-[#0E0E0E]/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)] outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl">
          {hits.map((g, i) => (
            <li key={g.slug} id={`game-search-${i}`} role="option" aria-selected={i === at}>
              <Link href={href(g.slug)} onClick={done} onMouseEnter={() => setAt(i)} className={`flex items-center gap-2.5 rounded-lg p-1.5 ${i === at ? "bg-white/[0.07]" : ""}`}>
                <span className="relative flex h-12 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-white/10 text-xs font-bold text-white/30">{g.image ? <Image src={g.image} alt="" fill sizes="32px" className="object-cover" /> : g.title.charAt(0)}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm text-white">{g.title}</span>
                  <span className="truncate text-[11px] text-[#888]">{canStart(g) ? g.launchers.map((l) => l.name).join(" · ") : (g.problem ?? "Not ready yet")}</span>
                </span>
              </Link>
            </li>
          ))}
          {!hits.length && <li className="px-2.5 py-3 text-xs text-[#888]">No game called “{q.trim()}” on Nimbus.</li>}
        </ul>
      )}
    </div>
  );
}
