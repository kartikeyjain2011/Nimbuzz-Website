import "server-only";
import type { ApiGame } from "./api";
import { canStart, realGenres, toCloudGame } from "./gameCatalog";
import { getApiGame, getCatalog } from "./gameCatalog.server";
import { getGameDetail, getOverrides, type GameDetail } from "./gameDetail";
import { planById } from "./plans";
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

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Other playable games that share the most genres with this one. */
async function alike(g: { slug: string; genres: string[] }) {
  const { games, live } = await getCatalog();
  if (!live) return null;
  const others = games.filter((x) => x.slug !== g.slug && canStart(x));
  const shared = (x: (typeof others)[number]) => x.genres.filter((n) => g.genres.includes(n)).length;
  const similar = others.filter(shared).sort((a, b) => shared(b) - shared(a) || b.reviews - a.reviews).slice(0, 12);
  const mayLike = others.filter((x) => !similar.includes(x)).sort((a, b) => b.score - a.score || b.reviews - a.reviews).slice(0, 12);
  const card = (x: (typeof others)[number]) => ({ title: x.title, image: x.image });
  return { similar: similar.map(card), mayLike: mayLike.map(card) };
}

/** A game page from the database. What the site has made by hand for a title (artwork, tagline) stays in front. */
async function fromDatabase(g: ApiGame): Promise<GameDetail> {
  const own = getGameDetail(g.slug);
  const o = getOverrides(g.slug);
  const c = toCloudGame(g);
  const genres = realGenres(g.genres);
  const backdrop = o.backdrop ?? c.backdrop ?? own?.backdrop ?? c.image ?? "/dashboard-icons/plain-backdrop.svg";
  const shots = g.screenshots ?? [];
  const facts: NonNullable<GameDetail["facts"]> = [
    g.developers?.length ? { label: "Developer", value: short(g.developers) } : null,
    g.publishers?.length ? { label: "Publisher", value: short(g.publishers) } : null,
    g.releasedAt ? { label: "Release date", value: day(g.releasedAt) } : null,
    g.metacritic ? { label: "Metacritic", value: String(g.metacritic) } : null,
    g.installBytes ? { label: "Size", value: `${Math.round(g.installBytes / 1e9)} GB, already installed` } : null,
  ].filter((f): f is NonNullable<typeof f> => !!f);
  const more = await alike({ slug: g.slug, genres });
  return {
    slug: g.slug,
    title: g.title,
    backdrop,
    poster: own?.poster ?? c.image ?? "/dashboard-icons/plain-backdrop.svg",
    logo: o.logo ?? g.logo ?? undefined,
    tagline: o.tagline ?? (genres.length ? `${genres.slice(0, 2).join(" · ")} — stream it instantly on Nimbus.` : "Stream it instantly on Nimbus."),
    genreLine: o.genreLine ?? (genres.slice(0, 3).join(" · ") || own?.genreLine || "Game"),
    rating: o.rating ?? c.rating ?? own?.rating ?? "New",
    release: o.release ?? (g.releasedAt ? day(g.releasedAt) : (own?.release ?? "Available now")),
    platforms: "Web · Android · iOS · TV",
    plan: `${planById(c.plan).name} Plan`,
    about: o.about ?? g.about ?? own?.about ?? `Stream ${g.title} on any screen with Nimbus. No downloads, no installs, just press play.`,
    tags: o.tags ?? (genres.length ? genres.slice(0, 8) : (own?.tags ?? [])),
    trailer: o.trailer ?? c.trailer,
    trailerTitle: `${g.title} Official Trailer`,
    gallery: o.gallery ?? (shots.length ? [backdrop, ...shots].slice(0, 6) : (own?.gallery ?? [backdrop])),
    publisherLogo: o.publisherLogo,
    publisher: o.publisher ?? (g.publishers?.length ? `${g.publishers.join(", ")}. All trademarks and copyrights are the property of their respective owners.` : "All trademarks and copyrights are the property of their respective owners."),
    age: o.age ?? (g.esrb ? { rating: esrbToAge[g.esrb] ?? "16", descriptors: `Rated ${g.esrb} (ESRB)` } : (own?.age ?? { rating: "16", descriptors: "Rating pending" })),
    similar: more?.similar ?? own?.similar ?? [],
    mayLike: more?.mayLike ?? own?.mayLike ?? [],
    facts,
  };
}

/** The game as our database knows it; without one, the site's own entry enriched with RAWG data, or a RAWG-only game. */
export async function getGameDetailLive(slug: string): Promise<GameDetail | undefined> {
  const known = await getApiGame(slug);
  if (known) return fromDatabase(known);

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
