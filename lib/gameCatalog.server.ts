import "server-only";
import { cache } from "react";
import type { ApiGame } from "./api";
import { catalog } from "./dashboard";
import { canStart, toCloudGame, type CloudGame } from "./gameCatalog";
import { resolveSlug } from "./gameDetail";
import { remember } from "./remember.server";

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

const own = new Map(catalog.map((g) => [resolveSlug(g.title), g.image]));

export type Catalog = {
  games: CloudGame[];
  /** false = no API, or it has no installed games yet: the site then shows its own list */
  live: boolean;
};

async function read<T>(path: string, seconds: number): Promise<T | null> {
  if (!API) return null;
  try {
    const res = await fetch(`${API}/v1${path}`, { signal: AbortSignal.timeout(6000), next: { revalidate: seconds } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Every game on the disks, from the database, also those that can't be started yet. Installs change rarely; half a minute old is fine. */
export const getCatalog = cache(() => remember("catalog", 20, loadCatalog, (c) => c.games.length > 0));

async function loadCatalog(): Promise<Catalog> {
  const res = await read<{ items: ApiGame[] }>("/games?library=true&take=500", 30);
  // a few games have artwork of their own on this site; it's only used for exactly that game
  const games = (res?.items ?? []).map(toCloudGame).map((g) => ({ ...g, image: g.image ?? own.get(g.slug) }));
  return { games, live: games.some(canStart) };
}

/** One game with its texts and pictures. */
export const getApiGame = cache((slug: string) => read<ApiGame>(`/games/${encodeURIComponent(slug)}`, 60));
