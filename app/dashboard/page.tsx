import { FeaturedCarousel } from "@/components/dashboard/FeaturedCarousel";
import { ContinueRow, PosterRow, RankedRow, RecommendedRow } from "@/components/dashboard/Rows";
import { continuePlaying, newGames, popularGames, recommended, trendingNow, type DashGame } from "@/lib/dashboard";
import type { RawgArt } from "@/lib/rawg";
import { getRawgFeed } from "@/lib/rawgArt.server";
import { getInstalledGames } from "@/lib/installedGames.server";

const toRow = (games: RawgArt[]): DashGame[] => games.slice(0, 12).map((g) => ({ title: g.title, image: g.image }));

export default async function DashboardHome() {
  const [feed, installed] = await Promise.all([getRawgFeed(), getInstalledGames()]);

  return (
    <>
      <FeaturedCarousel />
      <div className="relative z-10 mx-auto -mt-6 flex max-w-[1100px] flex-col gap-10 px-4 pb-16 sm:-mt-10 sm:gap-[50px] sm:px-[34px]">
        <div id="continue" className="scroll-mt-20">
          <ContinueRow games={continuePlaying} />
        </div>
        <PosterRow id="on-nimbus" title={installed.live ? "Ready to Play on Nimbus" : "Available on Nimbus"} games={installed.games} />
        <RankedRow id="trending" title="Trending Now" games={trendingNow} />
        <PosterRow id="popular" title="Popular Games" games={popularGames} />
        <PosterRow id="new" title="New Games" games={newGames} />
        <RecommendedRow games={recommended} />
        {feed.popular.length > 0 && <PosterRow id="most-played" title="Most Played Right Now" games={toRow(feed.popular)} />}
        {feed.newReleases.length > 0 && <PosterRow id="just-released" title="Just Released" games={toRow(feed.newReleases)} />}
        {feed.topRated.length > 0 && <PosterRow id="critics-choice" title="Critics' Choice" games={toRow(feed.topRated)} />}
        {feed.upcoming.length > 0 && <PosterRow id="coming-soon" title="Coming Soon" games={toRow(feed.upcoming)} />}
      </div>
    </>
  );
}
