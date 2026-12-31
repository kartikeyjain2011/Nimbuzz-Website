import type { Metadata } from "next";
import { ExploreGames } from "@/components/dashboard/ExploreGames";
import { FeaturedCarousel } from "@/components/dashboard/FeaturedCarousel";
import { catalog, gamesPageFeatured, genres, type CatalogGame } from "@/lib/dashboard";
import { canStart, filterGenres } from "@/lib/gameCatalog";
import { getCatalog } from "@/lib/gameCatalog.server";
import { slugify } from "@/lib/gameDetail";
import { getArtwork } from "@/lib/rawgArt.server";

export const metadata: Metadata = {
  title: "Games — Nimbus",
};

const toGenres = (names: string[]) => filterGenres(names, genres);

export default async function GamesPage() {
  const [{ feed }, library] = await Promise.all([getArtwork(), getCatalog()]);
  if (library.live) {
    // what can be played first, then what is installed but still waits for something
    const games = [...library.games].sort((a, b) => Number(canStart(b)) - Number(canStart(a)) || b.reviews - a.reviews || a.title.localeCompare(b.title));
    const slides = gamesPageFeatured.filter((f) => canStart(games.find((g) => slugify(g.title).replaceAll("-", "") === slugify(f.title).replaceAll("-", ""))));
    return (
      <>
        {slides.length > 0 && <FeaturedCarousel slides={slides} />}
        <div className={`relative z-10 mx-auto flex max-w-[1100px] flex-col px-4 pb-16 sm:px-[34px] ${slides.length ? "-mt-6 sm:-mt-10" : "pt-10"}`}>
          <ExploreGames games={games.map((g) => ({ title: g.title, image: g.image, rating: g.rating ?? "New", genres: toGenres(g.genres), ready: canStart(g), problem: g.problem }))} />
        </div>
      </>
    );
  }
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
