import "server-only";
import { unstable_cache } from "next/cache";
import { emptyFeed, type RawgFeed } from "./art";
import { catalog } from "./dashboard";
import { slugify } from "./gameDetail";
import { getRawgArtMap, getRawgList, type RawgArt } from "./rawg";
import { remember } from "./remember.server";

const getCatalogArt = () => getRawgArtMap(catalog.map((g) => ({ key: slugify(g.title), title: g.title })));

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Live RAWG lists, minus anything already in the local catalog. */
async function getRawgFeed(): Promise<RawgFeed> {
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

type Artwork = { made: Record<string, RawgArt>; feed: RawgFeed };

/**
 * All artwork of the site as one entry. Put together from about 300 answers of RAWG and Steam, so no page may do that itself:
 * it is kept for hours, and while it is renewed everyone gets the last one.
 */
const together = unstable_cache(
  async (): Promise<Artwork> => {
    const [made, feed] = await Promise.all([getCatalogArt(), getRawgFeed()]);
    // no answers at all is a problem over there, not a site without pictures: don't keep that
    if (!Object.keys(made).length && !feed.popular.length) throw new Error("no artwork");
    return { made, feed };
  },
  ["site-artwork", "1"],
  { revalidate: 6 * 60 * 60 },
);

export const getArtwork = (): Promise<Artwork> => remember("artwork", 10 * 60, () => together().catch(() => ({ made: {}, feed: emptyFeed })), (a) => a.feed.popular.length > 0 || Object.keys(a.made).length > 0);
