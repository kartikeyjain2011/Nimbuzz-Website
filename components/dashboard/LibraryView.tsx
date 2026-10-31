"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { dashIcon, libraryContinue, myGames } from "@/lib/dashboard";
import { gameHref, getGameDetail, resolveSlug } from "@/lib/gameDetail";
import { Reveal } from "../Reveal";
import { Icon } from "../ui";
import { useRawg } from "../RawgArt";
import { useLaunch } from "./Launcher";
import { useLibrary } from "./Library";
import { RowHeader } from "./Rows";

const poster =
  "group relative aspect-[166/259] w-full overflow-hidden rounded-[11px] shadow-poster outline outline-[1.39px] -outline-offset-[1.39px] outline-white/80 transition-all duration-500 ease-snap hover:-translate-y-2 hover:outline-brand";

function ContinueTile({ title, image: localImage, hours, progress, index }: (typeof libraryContinue)[number] & { index: number }) {
  const launch = useLaunch();
  const image = useRawg().image(title, localImage);
  return (
    <div style={{ animationDelay: `${index * 70}ms` }} className={`${poster} animate-[fade-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]`}>
      <Image src={image} alt={title} fill sizes="(min-width: 768px) 180px, 45vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.44)_50%,#000_100%)]" />
      <Link href={gameHref(title)} aria-label={`View ${title}`} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-[15px] bottom-3 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <p className="line-clamp-2 flex-1 text-sm leading-tight text-white sm:text-base">{title}</p>
          <button
            type="button"
            onClick={() => launch(title)}
            aria-label={`Resume ${title}`}
            className="pointer-events-auto flex size-6 shrink-0 items-center justify-center rounded-[4.4px] bg-brand text-white shadow-[0_0_36px_1.5px_rgba(22,163,74,0.28)] transition-transform duration-300 group-hover:scale-110"
          >
            <Icon name={dashIcon("at-icons_play")} className="size-3" />
          </button>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-[#333338]">
          <div
            className="h-full origin-left animate-[bar-grow_1.2s_cubic-bezier(0.16,1,0.3,1)_0.4s_both] rounded-full bg-[linear-gradient(90deg,#7C3AED_0%,#A855FF_100%)]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="flex items-center gap-1.5 text-xs">
          <span className="text-[#D0D0D0]">{hours}H played</span>
          <span className="h-3.5 w-px bg-white/60" />
          <span className="text-[#B9B9B9]">{progress}%</span>
        </p>
      </div>
    </div>
  );
}

function MyGameTile({
  title,
  image: localImage,
  favorite,
  onToggle,
  onRemove,
  index,
}: {
  title: string;
  image?: string;
  favorite: boolean;
  onToggle: () => void;
  onRemove?: () => void;
  index: number;
}) {
  const image = useRawg().image(title, localImage ?? getGameDetail(resolveSlug(title))?.poster);
  return (
    <div style={{ animationDelay: `${index * 50}ms` }} className={`${poster} animate-[fade-in_600ms_cubic-bezier(0.16,1,0.3,1)_both]`}>
      {image && <Image src={image} alt={title} fill sizes="(min-width: 768px) 180px, 45vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.44)_50%,#000_100%)]" />
      <Link href={gameHref(title)} aria-label={`View ${title}`} className="absolute inset-0" />
      {onRemove && (
        <>
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-brand px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase shadow-glow-sm">New</span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${title} from library`}
            title="Remove from library"
            className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-black/70 text-sm text-white opacity-0 outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur transition-all duration-300 group-hover:opacity-100 hover:bg-[#ED0C0C] focus-visible:opacity-100"
          >
            ×
          </button>
        </>
      )}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-3 flex items-end justify-between gap-2">
        <p className="line-clamp-2 flex-1 text-sm leading-tight text-white capitalize sm:text-base">{title}</p>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={favorite}
          aria-label={favorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
          className={`pointer-events-auto flex size-6 shrink-0 items-center justify-center rounded-md bg-white/[0.03] outline outline-1 -outline-offset-1 transition-all duration-300 hover:scale-110 ${
            favorite ? "outline-[#F02C2C]/40" : "outline-white/10 hover:outline-white/40"
          }`}
        >
          {favorite ? (
            <Image key="on" src="/dashboard-icons/heart-filled.png" alt="" width={14} height={14} className="size-3.5 animate-[preview-in_300ms_cubic-bezier(0.16,1,0.3,1)_both]" />
          ) : (
            <Icon name={dashIcon("basil_heart-outline")} className="size-3.5 text-[#D9D9D9]" />
          )}
        </button>
      </div>
    </div>
  );
}

const filters = ["All", "Favorites"] as const;

export function LibraryView() {
  const [favorites, setFavorites] = useState(() => new Set(myGames.filter((g) => g.favorite).map((g) => g.title)));
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const toggle = (title: string) =>
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  const library = useLibrary();
  const added = library.games.map((g) => ({ title: g.title, image: g.image, added: true }));
  const addedSlugs = new Set(library.games.map((g) => g.slug));
  const all = [...added, ...myGames.filter((g) => !addedSlugs.has(resolveSlug(g.title))).map((g) => ({ ...g, added: false }))];
  const visible = filter === "All" ? all : all.filter((g) => favorites.has(g.title));

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-10 px-4 pt-10 pb-16 sm:px-[34px]">
      <Reveal step="first" className="flex flex-col gap-4">
        <RowHeader title="Continue Playing" href="/dashboard#continue" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-[19px]">
          {libraryContinue.map((g, i) => (
            <ContinueTile key={g.title} {...g} index={i} />
          ))}
        </div>
      </Reveal>

      <Reveal step="second" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-white">
            My Games <span className="ml-1 text-xs font-normal text-[#888] tabular-nums">{all.length}</span>
          </h2>
          <div role="tablist" aria-label="Filter library" className="flex gap-2">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-0.5 text-xs outline outline-1 -outline-offset-1 transition-all duration-300 ${
                  filter === f ? "bg-brand/15 text-brand outline-brand" : "text-white outline-white/40 hover:outline-white/80"
                }`}
              >
                {f}
                {f === "Favorites" && <span className="ml-1 text-[#888] tabular-nums">{favorites.size}</span>}
              </button>
            ))}
          </div>
        </div>

        <div key={filter} className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-[19px]">
          {visible.map((g, i) => (
            <MyGameTile
              key={g.title}
              title={g.title}
              image={g.image}
              favorite={favorites.has(g.title)}
              onToggle={() => toggle(g.title)}
              onRemove={g.added ? () => library.remove(g.title) : undefined}
              index={i}
            />
          ))}
        </div>
        {visible.length === 0 && <p className="py-12 text-center text-sm text-[#888]">No favorites yet. Tap the heart on any game to add it here.</p>}
      </Reveal>
    </div>
  );
}
