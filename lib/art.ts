import type { CloudGame } from "./gameCatalog";
import { slugify } from "./gameDetail";
import type { RawgArt } from "./rawg";

export type RawgFeed = { popular: RawgArt[]; newReleases: RawgArt[]; topRated: RawgArt[]; upcoming: RawgArt[] };
export const emptyFeed: RawgFeed = { popular: [], newReleases: [], topRated: [], upcoming: [] };

/** Every RAWG feed game, keyed by slugified title so `resolveSlug(title)` finds it. */
export const feedArt = (feed: RawgFeed): Record<string, RawgArt> =>
  Object.fromEntries([...feed.popular, ...feed.newReleases, ...feed.topRated, ...feed.upcoming].map((g) => [slugify(g.title), g]));

/** Pictures of the installed games in the same shape, so every card finds them by title. */
export const catalogArt = (games: CloudGame[]): Record<string, RawgArt> =>
  Object.fromEntries(games.flatMap((g) => (g.image ? [[g.slug, { slug: g.slug, title: g.title, image: g.image, trailer: g.trailer, screenshots: g.backdrop ? [g.backdrop] : [], rating: g.rating, genres: g.genres }]] : [])));
