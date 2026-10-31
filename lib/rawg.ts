import "server-only";

const API = "https://api.rawg.io/api";
const DAY = 60 * 60 * 24;

type Named = { name: string };

type RawgSearchResult = { id: number; slug: string; name: string };

type RawgGame = RawgSearchResult & {
  description_raw?: string;
  released?: string | null;
  tba?: boolean;
  rating?: number;
  ratings_count?: number;
  metacritic?: number | null;
  playtime?: number;
  website?: string;
  background_image?: string | null;
  background_image_additional?: string | null;
  genres?: Named[];
  tags?: (Named & { language?: string })[];
  platforms?: { platform: Named }[];
  publishers?: Named[];
  developers?: Named[];
  esrb_rating?: Named | null;
};

export type RawgDetails = {
  id: number;
  name: string;
  about?: string;
  release?: string;
  rating?: string;
  metacritic?: number;
  playtime?: number;
  website?: string;
  backdrop?: string;
  genres: string[];
  tags: string[];
  platforms: string[];
  publishers: string[];
  developers: string[];
  esrb?: string;
  screenshots: string[];
  trailer?: string;
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(the|of|a)\b/g, "")
    .replace(/\bpart (1|one)\b/g, "part i")
    .replace(/[^a-z0-9]+/g, "");

/** Catalog titles whose RAWG listing uses a different name. */
const searchAs: Record<string, string> = {
  "Assassin's Creed Black Flag Resynced": "Assassin's Creed Back Flag Resynced",
  "Resident Evil Requiem": "Resident Evil 9: Requiem",
  "Call of Duty MW: 3": "Call of Duty: Modern Warfare III",
};

const isSameGame = (wanted: string, found: string) => {
  const a = normalize(wanted);
  const b = normalize(found);
  return a === b || b.startsWith(a);
};

async function rawg<T>(path: string, params: Record<string, string> = {}): Promise<T | null> {
  const key = process.env.RAWG_API_KEY;
  if (!key) return null;
  const qs = new URLSearchParams({ key, ...params });
  try {
    const res = await fetch(`${API}${path}?${qs}`, { next: { revalidate: DAY } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type SteamMovie = { highlight?: boolean; hls_h264?: string; mp4?: { max?: string; 480?: string } };

/** Official trailer for a RAWG game: Steam's store trailer when the game is on Steam, else RAWG's own clip. */
export async function findTrailer(rawgId: number): Promise<string | undefined> {
  const stores = await rawg<{ results: { store_id: number; url: string }[] }>(`/games/${rawgId}/stores`);
  const appId = stores?.results.find((s) => s.store_id === 1)?.url.match(/\/app\/(\d+)/)?.[1];

  if (appId) {
    try {
      const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appId}&filters=movies`, { next: { revalidate: DAY } });
      const json = (await res.json()) as Record<string, { success: boolean; data?: { movies?: SteamMovie[] } }>;
      const movies = json[appId]?.data?.movies ?? [];
      const m = movies.find((x) => x.highlight) ?? movies[0];
      const src = m?.mp4?.max ?? m?.mp4?.[480] ?? m?.hls_h264;
      if (src) return src.replace(/^http:/, "https:");
    } catch {
      /* fall through to RAWG */
    }
  }

  const movies = await rawg<{ results: { data: { max?: string; 480?: string } }[] }>(`/games/${rawgId}/movies`);
  return movies?.results[0]?.data.max ?? movies?.results[0]?.data[480];
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export type RawgArt = { slug: string; title: string; image: string; trailer?: string; screenshots: string[]; rating?: string; genres: string[]; released?: string };

type RawgListItem = RawgSearchResult & {
  background_image?: string | null;
  rating?: number;
  ratings_count?: number;
  released?: string | null;
  genres?: Named[];
  short_screenshots?: { image: string }[];
};

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact" }).format(n);

const toArt = (m: RawgListItem): RawgArt | null =>
  m.background_image
    ? {
        slug: m.slug,
        title: m.name,
        image: m.background_image,
        screenshots: (m.short_screenshots ?? []).map((s) => s.image).filter((s) => s !== m.background_image),
        rating: m.rating ? `${m.rating.toFixed(1)} (${compact(m.ratings_count ?? 0)})` : undefined,
        genres: (m.genres ?? []).map((g) => g.name),
        released: m.released ? formatDate(m.released) : undefined,
      }
    : null;

/** RAWG cover art + quick stats for a list of titles, keyed by the key you pass in. */
export async function getRawgArtMap(entries: { key: string; title: string }[]): Promise<Record<string, RawgArt>> {
  const pairs = await Promise.all(
    entries.map(async ({ key, title }) => {
      const query = searchAs[title] ?? title;
      const res = await rawg<{ results: RawgListItem[] }>("/games", { search: query, search_precise: "true", page_size: "5" });
      const m = res?.results.find((r) => isSameGame(query, r.name));
      const art = m && toArt(m);
      return art ? ([key, { ...art, trailer: await findTrailer(m.id) }] as const) : null;
    }),
  );
  return Object.fromEntries(pairs.filter((p): p is NonNullable<typeof p> => !!p));
}

/** A RAWG game list (e.g. popular, upcoming). Skips entries without artwork. */
export async function getRawgList(params: Record<string, string>): Promise<RawgArt[]> {
  const res = await rawg<{ results: RawgListItem[] }>("/games", { page_size: "20", exclude_additions: "true", ...params });
  const items = (res?.results ?? []).filter((m) => m.background_image);
  return Promise.all(items.map(async (m) => ({ ...toArt(m)!, trailer: await findTrailer(m.id) })));
}

/** Full details for a game addressed by its RAWG slug (for games outside the local catalog). */
export async function getRawgDetailsBySlug(slug: string): Promise<RawgDetails | null> {
  const game = await rawg<RawgGame>(`/games/${slug}`);
  return getRawgDetails(game?.name ?? slug.replace(/-/g, " "));
}

/** Looks a game up on RAWG by title. Returns null when RAWG has no confident match. */
export async function getRawgDetails(title: string): Promise<RawgDetails | null> {
  const query = searchAs[title] ?? title;
  const search = await rawg<{ results: RawgSearchResult[] }>("/games", { search: query, search_precise: "true", page_size: "5" });
  const match = search?.results.find((r) => isSameGame(query, r.name));
  if (!match) return null;

  const [game, shots, trailer] = await Promise.all([
    rawg<RawgGame>(`/games/${match.id}`),
    rawg<{ results: { image: string }[] }>(`/games/${match.id}/screenshots`, { page_size: "6" }),
    findTrailer(match.id),
  ]);
  if (!game) return null;

  return {
    id: game.id,
    name: game.name,
    about: game.description_raw?.split(/\n\s*\n/).slice(0, 2).join("\n\n").trim() || undefined,
    release: game.tba ? "TBA" : game.released ? formatDate(game.released) : undefined,
    rating: game.rating ? `${game.rating.toFixed(1)} (${Intl.NumberFormat("en", { notation: "compact" }).format(game.ratings_count ?? 0)})` : undefined,
    metacritic: game.metacritic ?? undefined,
    playtime: game.playtime || undefined,
    website: game.website || undefined,
    backdrop: game.background_image ?? undefined,
    genres: (game.genres ?? []).map((g) => g.name),
    tags: (game.tags ?? []).filter((t) => !t.language || t.language === "eng").slice(0, 6).map((t) => t.name),
    platforms: (game.platforms ?? []).map((p) => p.platform.name),
    publishers: (game.publishers ?? []).map((p) => p.name),
    developers: (game.developers ?? []).map((d) => d.name),
    esrb: game.esrb_rating?.name,
    screenshots: (shots?.results ?? []).map((s) => s.image),
    trailer,
  };
}
