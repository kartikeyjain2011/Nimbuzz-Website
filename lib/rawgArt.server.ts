import "server-only";
import { catalog } from "./dashboard";
import type { CloudGame } from "./gameCatalog";
import { slugify } from "./gameDetail";
import { getRawgArtMap, getRawgList, type RawgArt } from "./rawg";

export const getCatalogArt = () => getRawgArtMap(catalog.map((g) => ({ key: slugify(g.title), title: g.title })));

export type RawgFeed = { popular: RawgArt[]; newReleases: RawgArt[]; topRated: RawgArt[]; upcoming: RawgArt[] };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Live RAWG lists, minus anything already in the local catalog. */
export async function getRawgFeed(): Promise<RawgFeed> {
  const now = new Date();
  const yearAhead = new Date(now.getTime() + 365 * 864e5);
  const local = new Set(catalog.map((g) => slugify(g.title)));

  const [popular, newReleases, topRated, upcoming] = await Promise.all([
    getRawgList({ ordering: "-added", dates: `${iso(new Date(now.getTime() - 3 * 365 * 864e5))},${iso(now)}` }),
    getRawgList({ ordering: "-added", dates: `${iso(new Date(now.getTime() - 90 * 864e5))},${iso(now)}` }),
    getRawgList({ ordering: "-metacritic", metacritic: "85,100" }),
    getRawgList({ ordering: "-added", dates: `${iso(now)},${iso(yearAhead)}` }),
  ]);

  const seen = new Set(local);
  const fresh = (list: RawgArt[]) =>
    list.filter((g) => {
      const key = slugify(g.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return { popular: fresh(popular), newReleases: fresh(newReleases), topRated: fresh(topRated), upcoming: fresh(upcoming) };
}

/** Every RAWG feed game, keyed by slugified title so `resolveSlug(title)` finds it. */
export const feedArt = (feed: RawgFeed) =>
  Object.fromEntries([...feed.popular, ...feed.newReleases, ...feed.topRated, ...feed.upcoming].map((g) => [slugify(g.title), g]));

/** Pictures of the installed games in the same shape, so every card finds them by title. */
export const catalogArt = (games: CloudGame[]): Record<string, RawgArt> =>
  Object.fromEntries(games.flatMap((g) => (g.image ? [[g.slug, { slug: g.slug, title: g.title, image: g.image, trailer: g.trailer, screenshots: g.backdrop ? [g.backdrop] : [], rating: g.rating, genres: g.genres }]] : [])));
