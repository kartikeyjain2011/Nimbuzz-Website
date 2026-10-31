"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { dashArt, dashIcon, gamesPageFeatured, storeCollections, storeFeatured, storeGenres, storeUpcoming, type StoreGame } from "@/lib/dashboard";
import { gameHref } from "@/lib/gameDetail";
import { Reveal } from "../Reveal";
import { useRawg } from "../RawgArt";
import { Icon } from "../ui";
import { FeaturedCarousel } from "./FeaturedCarousel";
import { RowHeader } from "./Rows";

const grid = "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-[19px]";

function StoreCard({ game: local, index, upcoming }: { game: StoreGame; index: number; upcoming?: boolean }) {
  const [state, setState] = useState(false);
  const game = { ...local, image: useRawg().image(local.title, local.image) };

  return (
    <div
      style={{ animationDelay: `${index * 70}ms` }}
      className="group relative aspect-[166/259] w-full animate-[fade-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-[11px] bg-card shadow-poster outline outline-[1.39px] -outline-offset-[1.39px] outline-white/80 transition-all duration-500 ease-snap hover:-translate-y-2 hover:outline-brand"
    >
      {game.image ? (
        <Image src={game.image} alt={game.title} fill sizes="(min-width: 768px) 180px, 45vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#3a3a3a,#0b0b0b_70%)]" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.44)_50%,#000_100%)]" />
      <Link href={gameHref(game.title)} aria-label={`View ${game.title}`} className="absolute inset-0" />

      {game.rating && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 flex items-center gap-1 text-[10px] text-white">
          <Image src={dashArt.ratingStar} alt="" width={10} height={10} className="size-2.5" />
          {game.rating}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-2.5 bottom-3 flex flex-col gap-[7px]">
        <p className="line-clamp-2 text-sm leading-tight text-white capitalize sm:text-[16.6px]">{game.title}</p>
        <div className="flex gap-1.5">
          {game.tags.map((t) => (
            <span key={t} className="rounded-full bg-[#1E1E1E] px-1.5 py-0.5 text-[8px] leading-3 text-white">
              {t}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-white">{upcoming ? game.release : game.price}</span>
          {upcoming ? (
            <button
              type="button"
              onClick={() => setState((s) => !s)}
              aria-pressed={state}
              aria-label={state ? `Remove ${game.title} from wishlist` : `Wishlist ${game.title}`}
              className={`pointer-events-auto flex size-6 items-center justify-center rounded-md outline outline-1 -outline-offset-1 transition-all duration-300 hover:scale-110 ${
                state ? "bg-[#F02C2C]/10 outline-[#F02C2C]/50" : "bg-white/[0.03] outline-white/10 hover:outline-white/40"
              }`}
            >
              {state ? (
                <Image src="/dashboard-icons/heart-filled.png" alt="" width={14} height={14} className="size-3.5 animate-[preview-in_300ms_cubic-bezier(0.16,1,0.3,1)_both]" />
              ) : (
                <Icon name={dashIcon("basil_heart-outline")} className="size-3.5 text-[#D9D9D9]" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setState((s) => !s)}
              aria-pressed={state}
              aria-label={state ? `${game.title} added to cart` : `Add ${game.title} to cart`}
              className="pointer-events-auto flex size-6 items-center justify-center rounded-[4.4px] bg-brand text-[#D9D9D9] shadow-[0_0_36px_1.5px_rgba(22,163,74,0.28)] transition-transform duration-300 hover:scale-110"
            >
              {state ? (
                <Icon name={dashIcon("teenyicons_tick-circle-solid")} className="size-3.5 text-white" />
              ) : (
                <Icon name={dashIcon("fluent_shopping-bag-28-regular")} className="size-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function StoreView() {
  const rawg = useRawg();
  const short = (d?: string) => (d ? new Date(d).toLocaleDateString("en-GB").replace(/\//g, ".") : "TBA");
  const featured: StoreGame[] = [
    ...storeFeatured,
    ...rawg.feed.popular.slice(0, 8).map((g) => ({ title: g.title, image: g.image, tags: g.genres.slice(0, 2), rating: g.rating, price: "Included" })),
  ];
  const upcoming: StoreGame[] = [
    ...storeUpcoming,
    ...rawg.feed.upcoming.slice(0, 8).map((g) => ({ title: g.title, image: g.image, tags: g.genres.slice(0, 2), release: short(g.released) })),
  ];
  return (
    <div className="flex flex-col pb-16">
      <FeaturedCarousel slides={gamesPageFeatured} />

      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-10 px-4 pt-6 sm:px-[34px]">
        <Reveal step="first">
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
              {storeCollections.map((c) => (
                <a
                  key={c.title}
                  href="#featured"
                  className="group relative h-[46px] w-[200px] shrink-0 snap-start overflow-hidden rounded-lg bg-[#0B0B0B] outline outline-[0.5px] -outline-offset-[0.5px] outline-white/80 transition-all duration-300 hover:outline-brand sm:w-auto"
                >
                  <Image src={rawg.image(c.game, c.image)} alt="" fill sizes="240px" className="object-cover opacity-80 transition-transform duration-700 ease-snap group-hover:scale-110" />
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,#000_10%,rgba(0,0,0,0)_100%)]" />
                  <div className="relative flex h-full flex-col justify-center px-3">
                    <span className="text-[10px] font-medium text-white">{c.title}</span>
                    <span className="text-[8px] text-[#D0D0D0]">{c.subtitle}</span>
                  </div>
                </a>
              ))}
          </div>
        </Reveal>

        <Reveal step="second" className="flex scroll-mt-20 flex-col gap-4">
          <span id="featured" className="-mt-20 block pt-20" aria-hidden />
          <RowHeader title="Featured Games" />
          <div className={grid}>
            {featured.map((g, i) => (
              <StoreCard key={g.title} game={g} index={i} />
            ))}
          </div>
        </Reveal>

        <Reveal step="second" className="flex flex-col gap-4">
          <RowHeader title="Browse by Genre" href="/dashboard/games" />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
            {storeGenres.map((g) => (
              <Link
                key={g.name}
                href="/dashboard/games"
                className="group relative aspect-[108/87] overflow-hidden rounded-lg bg-[#0B0B0B] outline outline-[0.5px] -outline-offset-[0.5px] outline-white/80 transition-all duration-300 hover:-translate-y-1 hover:outline-brand"
              >
                <Image src={rawg.image(g.game, g.image)} alt="" fill sizes="(min-width: 640px) 130px, 30vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,#000_100%)]" />
                <span className="absolute bottom-2 left-2 text-xs font-medium text-white">{g.name}</span>
              </Link>
            ))}
          </div>
        </Reveal>

        <Reveal step="third" className="flex flex-col gap-4">
          <RowHeader title="Upcoming Games" />
          <div className={grid}>
            {upcoming.map((g, i) => (
              <StoreCard key={g.title} game={g} index={i} upcoming />
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
