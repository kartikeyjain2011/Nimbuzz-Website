import type { Metadata } from "next";
import { ExploreGames } from "@/components/dashboard/ExploreGames";
import { FeaturedCarousel } from "@/components/dashboard/FeaturedCarousel";
import { catalog, gamesPageFeatured, genres, type CatalogGame, type Genre } from "@/lib/dashboard";
import { slugify } from "@/lib/gameDetail";
import { getRawgFeed } from "@/lib/rawgArt.server";

export const metadata: Metadata = {
  title: "Games — Nimbus",
};

const genreAlias: Record<string, Genre> = { "Massively Multiplayer": "Multiplayer", Racing: "Sports" };
const known = new Set<string>(genres.filter((g) => g !== "All"));

const toGenres = (names: string[]) => [...new Set(names.map((n) => genreAlias[n] ?? n).filter((n): n is Genre => known.has(n)))];

export default async function GamesPage() {
  const feed = await getRawgFeed();
  const seen = new Set(catalog.map((g) => slugify(g.title)));
  const more: CatalogGame[] = [...feed.popular, ...feed.topRated, ...feed.newReleases, ...feed.upcoming]
    .filter((g) => !seen.has(slugify(g.title)) && seen.add(slugify(g.title)))
    .map((g) => ({ title: g.title, image: g.image, rating: g.rating ?? "New", genres: toGenres(g.genres) }));

  return (
    <>
      <FeaturedCarousel slides={gamesPageFeatured} />
      <div className="relative z-10 mx-auto -mt-6 flex max-w-[1100px] flex-col px-4 pb-16 sm:-mt-10 sm:px-[34px]">
        <ExploreGames games={[...catalog, ...more]} />
      </div>
    </>
  );
}
