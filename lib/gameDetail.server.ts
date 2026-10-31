import "server-only";
import { getGameDetail, getOverrides, type GameDetail } from "./gameDetail";
import { getRawgDetails, getRawgDetailsBySlug, type RawgDetails } from "./rawg";

const esrbToAge: Record<string, string> = {
  Everyone: "3",
  "Everyone 10+": "7",
  Teen: "12",
  Mature: "18",
  "Adults Only": "18",
};

const short = (names: string[]) => (names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", "));

const factsFrom = (rawg: RawgDetails): NonNullable<GameDetail["facts"]> =>
  [
    rawg.developers.length ? { label: "Developer", value: short(rawg.developers) } : null,
    rawg.publishers.length ? { label: "Publisher", value: short(rawg.publishers) } : null,
    rawg.release ? { label: "Release date", value: rawg.release } : null,
    rawg.metacritic ? { label: "Metacritic", value: String(rawg.metacritic) } : null,
    rawg.playtime ? { label: "Avg. playtime", value: `${rawg.playtime} hours` } : null,
    rawg.website ? { label: "Website", value: new URL(rawg.website).hostname.replace(/^www\./, ""), href: rawg.website } : null,
  ].filter((f): f is NonNullable<typeof f> => !!f);

const publisherLine = (rawg: RawgDetails) =>
  rawg.publishers.length ? `${rawg.publishers.join(", ")}. All trademarks and copyrights are the property of their respective owners.` : undefined;

const ageFrom = (rawg: RawgDetails) => (rawg.esrb ? { rating: esrbToAge[rawg.esrb] ?? "16", descriptors: `Rated ${rawg.esrb} (ESRB)` } : undefined);

/** Game page for a title that only exists on RAWG. */
async function rawgOnly(slug: string): Promise<GameDetail | undefined> {
  const rawg = await getRawgDetailsBySlug(slug);
  if (!rawg?.backdrop) return undefined;
  const template = getGameDetail("the-last-of-us-part-i")!;

  return {
    slug,
    title: rawg.name,
    backdrop: rawg.backdrop,
    poster: rawg.backdrop,
    tagline: rawg.genres.length ? `${rawg.genres.slice(0, 2).join(" · ")} — stream it instantly on Nimbus.` : "Stream it instantly on Nimbus.",
    genreLine: rawg.genres.slice(0, 3).join(" · ") || "Game",
    rating: rawg.rating ?? "New",
    release: rawg.release ?? "Coming soon",
    platforms: rawg.platforms.slice(0, 5).join(" · ") || "Web · Android · iOS · TV",
    plan: "Basic Plan",
    about: rawg.about ?? `Stream ${rawg.name} on any screen with Nimbus.`,
    tags: [...new Set([...rawg.genres, ...rawg.tags])].slice(0, 8),
    trailer: rawg.trailer,
    trailerTitle: `${rawg.name} Official Trailer`,
    gallery: [rawg.backdrop, ...rawg.screenshots].slice(0, 6),
    publisher: publisherLine(rawg) ?? template.publisher,
    age: ageFrom(rawg) ?? { rating: "16", descriptors: "Rating pending" },
    similar: template.similar,
    mayLike: template.mayLike,
    facts: factsFrom(rawg),
    source: "rawg",
  };
}

/** Local catalog entry enriched with live RAWG data, or a RAWG-only game. Hand-curated data always wins. */
export async function getGameDetailLive(slug: string): Promise<GameDetail | undefined> {
  const base = getGameDetail(slug);
  if (!base) return rawgOnly(slug);

  const rawg = await getRawgDetails(base.title);
  if (!rawg) return base;

  const o = getOverrides(slug);
  const backdrop = o.backdrop ?? rawg.backdrop ?? base.backdrop;

  return {
    ...base,
    backdrop,
    genreLine: o.genreLine ?? (rawg.genres.length ? rawg.genres.slice(0, 3).join(" · ") : base.genreLine),
    rating: o.rating ?? rawg.rating ?? base.rating,
    release: o.release ?? rawg.release ?? base.release,
    platforms: o.platforms ?? (rawg.platforms.length ? rawg.platforms.slice(0, 5).join(" · ") : base.platforms),
    about: o.about ?? rawg.about ?? base.about,
    tags: o.tags ?? (rawg.genres.length || rawg.tags.length ? [...new Set([...rawg.genres, ...rawg.tags])].slice(0, 8) : base.tags),
    trailer: o.trailer ?? rawg.trailer,
    gallery: o.gallery ?? (rawg.screenshots.length ? [backdrop, ...rawg.screenshots].slice(0, 6) : base.gallery),
    publisher: o.publisher ?? publisherLine(rawg) ?? base.publisher,
    age: o.age ?? ageFrom(rawg) ?? base.age,
    facts: factsFrom(rawg),
    source: "rawg",
  };
}
