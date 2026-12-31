import { FeaturedCarousel } from "@/components/dashboard/FeaturedCarousel";
import { ContinueRow, PosterRow, RankedRow, RecommendedRow } from "@/components/dashboard/Rows";
import { featured, genres, newGames, popularGames, recommended, trendingNow, type DashGame, type FeaturedGame } from "@/lib/dashboard";
import { canStart, filterGenres, type CloudGame } from "@/lib/gameCatalog";
import { getCatalog } from "@/lib/gameCatalog.server";
import { slugify } from "@/lib/gameDetail";
import type { RawgArt } from "@/lib/rawg";
import { getArtwork } from "@/lib/rawgArt.server";

const toRow = (games: RawgArt[]): DashGame[] => games.slice(0, 12).map((g) => ({ title: g.title, image: g.image }));
const card = (g: CloudGame): DashGame => ({ title: g.title, image: g.image, genres: filterGenres(g.genres, genres) });

/** The hand-made slides of games that can be played, filled up with the best rated ones that have a wide picture. */
function slides(games: CloudGame[]): FeaturedGame[] {
  const made = featured.filter((f) => games.some((g) => g.slug === slugify(f.title) || slugify(g.title).replaceAll("-", "") === slugify(f.title).replaceAll("-", "")));
  const best = [...games].sort((a, b) => b.reviews * b.score - a.reviews * a.score);
  const more = best
    .filter((g) => g.backdrop && g.rating && !made.some((f) => slugify(f.title) === g.slug))
    .map((g): FeaturedGame => ({
      title: g.title,
      backdrop: g.backdrop!,
      tagline: "Ready to play on Nimbus.",
      genres: g.genres.slice(0, 3).join(" · "),
      rating: g.rating!,
      release: g.releasedAt ? new Date(g.releasedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Available now",
      trailer: g.trailer,
    }));
  return [...made, ...more].slice(0, 4);
}

export default async function DashboardHome() {
  const [{ feed }, catalog] = await Promise.all([getArtwork(), getCatalog()]);
  const games = catalog.games.filter(canStart);
  const by = (value: (g: CloudGame) => number, n: number) => [...games].sort((a, b) => value(b) - value(a)).slice(0, n).map(card);

  return (
    <>
      <FeaturedCarousel slides={catalog.live ? slides(games) : undefined} />
      <div className="relative z-10 mx-auto -mt-6 flex max-w-[1100px] flex-col gap-10 px-4 pb-16 sm:-mt-10 sm:gap-[50px] sm:px-[34px]">
        <ContinueRow />
        {catalog.live ? (
          <>
            <PosterRow id="on-nimbus" title="Ready to Play on Nimbus" games={[...games].sort((a, b) => a.title.localeCompare(b.title)).map(card)} />
            <RankedRow id="trending" title="Most Popular" games={by((g) => g.reviews, 6)} />
            <PosterRow id="popular" title="Top Rated" games={by((g) => (g.reviews > 500 ? g.score : 0), 16)} />
            <PosterRow id="new" title="New Games" games={by((g) => g.releasedAt, 16)} />
            <RecommendedRow games={by((g) => g.reviews * g.score, games.length)} />
          </>
        ) : (
          <>
            <PosterRow id="on-nimbus" title="Available on Nimbus" games={popularGames} />
            <RankedRow id="trending" title="Trending Now" games={trendingNow} />
            <PosterRow id="popular" title="Popular Games" games={popularGames} />
            <PosterRow id="new" title="New Games" games={newGames} />
            <RecommendedRow games={recommended} />
          </>
        )}
        {feed.popular.length > 0 && <PosterRow id="most-played" title="Most Played Right Now" games={toRow(feed.popular)} />}
        {feed.newReleases.length > 0 && <PosterRow id="just-released" title="Just Released" games={toRow(feed.newReleases)} />}
        {feed.topRated.length > 0 && <PosterRow id="critics-choice" title="Critics' Choice" games={toRow(feed.topRated)} />}
        {feed.upcoming.length > 0 && <PosterRow id="coming-soon" title="Coming Soon" games={toRow(feed.upcoming)} />}
      </div>
    </>
  );
}
