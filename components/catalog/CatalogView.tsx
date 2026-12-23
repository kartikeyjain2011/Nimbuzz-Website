"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackConversion } from "@/lib/conversions";
import { useRawg } from "../RawgArt";
import { Highlight } from "../ui";
import { catalog, type DashGame } from "@/lib/dashboard";
import { resolveSlug } from "@/lib/gameDetail";
import { planById, requiredPlan } from "@/lib/plans";

type Card = { title: string; image?: string; genres: string[]; rating?: string; released?: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function GameCard({ g }: { g: Card }) {
  const rawg = useRawg();
  const image = rawg.image(g.title, g.image);
  const plan = planById(requiredPlan(resolveSlug(g.title)));
  return (
    <Link
      href={`/waitlist?game=${encodeURIComponent(g.title)}`}
      className="group flex flex-col gap-2.5 outline-none"
      title={`${g.title} — join the waitlist to play`}
    >
      <span className="relative block aspect-[166/259] overflow-hidden rounded-[11px] bg-white/[0.04] shadow-poster outline outline-1 -outline-offset-1 outline-white/60 transition-all duration-500 ease-snap group-hover:-translate-y-1.5 group-hover:outline-brand group-focus-visible:outline-brand">
        {image ? (
          <Image src={image} alt={g.title} fill sizes="(min-width:1280px) 180px, (min-width:768px) 22vw, 45vw" className="object-cover transition-transform duration-700 ease-snap group-hover:scale-110" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm text-white/70">{g.title}</span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,0.85))] p-2.5 pt-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="block rounded-md bg-brand py-1.5 text-center text-xs font-bold text-white shadow-glow">Join the waitlist</span>
        </span>
        {plan.id === "performance" && (
          <span className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-[#9be3b4] backdrop-blur">Performance</span>
        )}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="line-clamp-1 text-sm text-white">{g.title}</span>
        <span className="line-clamp-1 text-xs text-[#888]">{[g.genres.slice(0, 2).join(" · "), g.rating && `★ ${g.rating}`].filter(Boolean).join("  ·  ")}</span>
      </span>
    </Link>
  );
}

function Row({ id, title, note, games }: { id: string; title: string; note?: string; games: Card[] }) {
  if (!games.length) return null;
  return (
    <section id={id} className="flex scroll-mt-32 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-2xl font-medium text-white md:text-[28px]">{title}</h2>
        {note && <p className="text-sm text-[#888]">{note}</p>}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {games.map((g) => (
          <GameCard key={g.title} g={g} />
        ))}
      </div>
    </section>
  );
}

/** Public game catalog (/games): search + genre filter over the Nimbus catalog, games on our rigs, and live RAWG feeds. */
export function CatalogView({ installed }: { installed: DashGame[] }) {
  const { feed, get } = useRawg();
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<"All" | string>("All");
  const lastSearch = useRef("");

  // one Search per settled query, not per keystroke
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || term === lastSearch.current) return;
    const t = setTimeout(() => {
      lastSearch.current = term;
      void trackConversion("search", { search_term: term });
    }, 1000);
    return () => clearTimeout(t);
  }, [q]);

  const rows = useMemo(() => {
    const fromCatalog: Card[] = catalog.map((g) => ({ title: g.title, image: g.image, genres: g.genres, rating: g.rating.split(" ")[0] }));
    const fromFeed = (list: typeof feed.popular): Card[] => list.map((g) => ({ title: g.title, image: g.image, genres: g.genres, rating: g.rating, released: g.released }));
    const onRigs: Card[] = installed.map((g) => ({ title: g.title, image: g.image, genres: get(g.title)?.genres ?? g.genres ?? [], rating: get(g.title)?.rating }));
    return [
      { id: "on-nimbus", title: "Ready to play on Nimbus", note: "Installed on our cloud rigs", games: onRigs },
      { id: "catalog", title: "Nimbus catalog", note: "Bring your own Steam, Epic or GOG copy", games: fromCatalog },
      { id: "popular", title: "Popular right now", games: fromFeed(feed.popular) },
      { id: "new", title: "New releases", games: fromFeed(feed.newReleases) },
      { id: "top-rated", title: "Critics' choice", games: fromFeed(feed.topRated) },
    ];
  }, [feed, installed, get]);

  const allGenres = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.games.forEach((g) => g.genres.forEach((x) => set.add(x))));
    const preferred: string[] = ["Action", "Adventure", "RPG", "Shooter", "Sports", "Racing", "Horror", "Survival", "Strategy"];
    return ["All", ...preferred.filter((p) => set.has(p)), ...[...set].filter((x) => !preferred.includes(x)).sort().slice(0, 6)];
  }, [rows]);

  const filtering = q.trim() !== "" || genre !== "All";
  const visible = useMemo(() => {
    const term = norm(q);
    const keep = (g: Card) => (!term || norm(g.title).includes(term)) && (genre === "All" || g.genres.includes(genre));
    if (!filtering) return rows;
    // when searching, show one de-duplicated list of matches
    const seen = new Set<string>();
    const matches = rows.flatMap((r) => r.games).filter((g) => keep(g) && !seen.has(resolveSlug(g.title)) && (seen.add(resolveSlug(g.title)), true));
    return [{ id: "results", title: matches.length ? `${matches.length} game${matches.length === 1 ? "" : "s"} found` : "No games match", games: matches }];
  }, [rows, q, genre, filtering]);

  return (
    <div className="flex flex-col gap-12">
      <div className="flex max-w-[760px] flex-col gap-4">
        <p className="text-sm tracking-[0.3em] text-brand uppercase">Game catalog</p>
        <h1 className="text-4xl leading-tight font-medium text-white md:text-6xl">
          Find your next <Highlight>world.</Highlight>
        </h1>
        <p className="text-lg text-dim">
          Stream the games you own on Steam, Epic Games and GOG — on any screen, no gaming rig needed. Game access may require a separate purchase or linked account.
        </p>
      </div>

      <div className="sticky top-[100px] z-20 -mx-4 flex flex-col gap-3 bg-black/80 px-4 py-3 backdrop-blur-md md:top-[128px] md:mx-0 md:rounded-xl md:px-4">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search games…"
          aria-label="Search games"
          className="h-11 w-full rounded-md bg-white/[0.05] px-4 text-sm text-white outline outline-1 -outline-offset-1 outline-white/15 placeholder:text-[#777] focus:outline-brand md:max-w-[420px]"
        />
        <div role="tablist" aria-label="Genre" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {allGenres.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={genre === g}
              onClick={() => setGenre(g)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs transition-colors outline outline-1 -outline-offset-1 ${genre === g ? "bg-brand text-white outline-brand" : "text-[#d0d0d0] outline-white/20 hover:outline-white/50"}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {visible.map((r) => (
        <Row key={r.id} id={r.id} title={r.title} note={"note" in r ? r.note : undefined} games={r.games} />
      ))}

      <div className="flex flex-col items-center gap-3 rounded-2xl bg-white/[0.03] px-6 py-10 text-center outline outline-1 -outline-offset-1 outline-white/10">
        <p className="text-2xl text-white">Ready to play?</p>
        <p className="max-w-[520px] text-sm text-[#bdbdbd]">Founding members get a full year of cloud gaming for a one-time price. Reserve your spot now.</p>
        <Link href="/waitlist" className="mt-2 flex h-11 items-center justify-center rounded-md bg-brand px-6 font-bold text-white shadow-glow">
          Join the waitlist
        </Link>
      </div>
    </div>
  );
}
