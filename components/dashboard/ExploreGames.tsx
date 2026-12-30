"use client";

import Image from "next/image";
import Link from "next/link";
import { gameHref } from "@/lib/gameDetail";
import { useState } from "react";
import { type CatalogGame, type Genre, dashArt, dashIcon, genres } from "@/lib/dashboard";
import { Reveal } from "../Reveal";
import { Icon } from "../ui";
import { PlusIcon } from "./icons";
import { useRawg } from "../RawgArt";
import { useLaunch } from "./Launcher";
import { useLibrary } from "./Library";
import { useOwned } from "../useOwned";
import { Fallback } from "./Rows";

/** tiles that appear one after the other; everything is there at once, only the pictures load while scrolling */
const WAVE = 12;

function GameTile({ game, index, owned }: { game: CatalogGame; index: number; owned: boolean }) {
  const launch = useLaunch();
  const library = useLibrary();
  const image = useRawg().image(game.title, game.image);
  const saved = library.has(game.title);
  const rating = game.rating;

  return (
    <div
      style={{ animationDelay: `${(index % WAVE) * 60}ms` }}
      className="group relative aspect-[166/259] w-full animate-[fade-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-[11px] shadow-poster outline outline-[1.39px] -outline-offset-[1.39px] outline-white/80 transition-all duration-500 ease-snap hover:-translate-y-2 hover:outline-brand"
    >
      {image && (
        <Image src={image} alt={game.title} fill sizes="(min-width: 768px) 180px, 45vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
      )}
      {!image && <Fallback title={game.title} />}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.44)_50%,#000_100%)]" />
      {game.ready === false && <span className="absolute top-2.5 left-2.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-[#D0D0D0] uppercase outline outline-1 -outline-offset-1 outline-white/20">Not ready yet</span>}
      {owned && game.ready !== false && <span className="absolute top-2.5 left-2.5 rounded bg-brand/90 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase">You own it</span>}
      <Link href={gameHref(game.title)} aria-label={`View ${game.title}`} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-x-2 bottom-3 flex flex-col gap-1.5 [&_button]:pointer-events-auto">
        {game.ready === false && game.problem ? (
          <p className="text-[10px] leading-3.5 text-[#D0D0D0]">{game.problem}</p>
        ) : (
          <p className="flex items-center gap-1 text-[10px] leading-5 text-white">
            <Image src={dashArt.ratingStar} alt="" width={10} height={10} />
            {rating}
          </p>
        )}
        <div className="flex items-end justify-between gap-1.5">
          <p className="line-clamp-2 flex-1 text-sm leading-tight text-white capitalize sm:text-base">{game.title}</p>
          <button
            type="button"
            aria-label={saved ? `Remove ${game.title} from library` : `Add ${game.title} to library`}
            aria-pressed={saved}
            onClick={() => library.toggle({ title: game.title, image })}
            className={`flex size-6 shrink-0 items-center justify-center rounded-md outline outline-1 -outline-offset-1 transition-all duration-300 ${
              saved ? "bg-brand/20 text-brand outline-brand" : "bg-white/[0.03] text-[#D9D9D9] outline-white/10 hover:outline-white/40"
            }`}
          >
            <PlusIcon className={`size-3.5 transition-transform duration-300 ${saved ? "rotate-45" : ""}`} />
          </button>
          <button
            type="button"
            aria-label={`Play ${game.title}`}
            hidden={game.ready === false}
            onClick={() => launch(game.title)}
            className="flex size-6 shrink-0 items-center justify-center rounded-[4.4px] bg-brand text-white shadow-[0_0_36px_1.5px_rgba(22,163,74,0.28)] transition-transform duration-300 group-hover:scale-110"
          >
            <Icon name={dashIcon("at-icons_play")} className="size-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExploreGames({ games }: { games: CatalogGame[] }) {
  const [genre, setGenre] = useState<"All" | Genre>("All");

  const [mine, setMine] = useState(false);
  const owned = useOwned();
  const isMine = (g: CatalogGame) => !!owned?.has(gameHref(g.title).split("/").pop()!);

  const visible = games.filter((g) => (genre === "All" || g.genres.includes(genre)) && (!mine || isMine(g)));
  const waiting = games.filter((g) => g.ready === false).length;

  return (
    <section id="explore" className="flex scroll-mt-20 flex-col gap-4">
      <Reveal step="first" className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-bold text-white">Explore Games</h1>
          <span className="text-xs text-white tabular-nums">{games.length} Games{waiting > 0 && <span className="text-[#888]"> · {games.length - waiting} ready to play</span>}</span>
        </div>
        <p className="text-xs text-[#D0D0D0]">Discover new adventures and challenges waiting for you.</p>
      </Reveal>

      <Reveal step="second" className="relative">
        <span aria-hidden className="pointer-events-none absolute top-2 left-9 size-[90px] rounded-full bg-[rgba(1,218,127,0.53)] blur-[100px]" />
        <div role="tablist" aria-label="Filter by genre" className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
          {!!owned?.size && (
            <button type="button" aria-pressed={mine} onClick={() => setMine((m) => !m)} className={`shrink-0 rounded-full px-3.5 py-1 text-sm leading-5 font-medium outline outline-1 -outline-offset-1 transition-all duration-300 ${mine ? "bg-brand/15 text-brand outline-brand" : "bg-black/5 text-white outline-white/80 hover:outline-brand/60"}`}>
              My games · {games.filter(isMine).length}
            </button>
          )}
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={genre === g}
              onClick={() => setGenre(g)}
              className={`relative shrink-0 overflow-hidden rounded-full bg-black/5 px-3.5 py-1 text-sm leading-5 font-medium outline outline-1 -outline-offset-1 transition-all duration-300 ${
                genre === g ? "text-brand outline-brand" : "text-white outline-white/80 hover:-translate-y-0.5 hover:outline-brand/60"
              }`}
            >
              {genre === g && <span aria-hidden className="absolute inset-0 bg-brand/15" />}
              <span className="relative">{g}</span>
            </button>
          ))}
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-[linear-gradient(270deg,#0A0A0A,rgba(10,10,10,0))]" />
      </Reveal>

      <div key={`${genre}${mine}`} className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-[19px]">
        {visible.map((game, i) => (
          <GameTile key={game.title} game={game} index={i} owned={isMine(game)} />
        ))}
      </div>

      {visible.length === 0 && <p className="py-16 text-center text-sm text-[#888]">No {genre.toLowerCase()} games yet. Check back soon.</p>}
    </section>
  );
}
