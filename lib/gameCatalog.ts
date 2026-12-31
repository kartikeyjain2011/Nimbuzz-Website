import type { ApiGame } from "./api";
import type { Genre } from "./dashboard";
import type { ActivePlanId } from "./plans";

/** A launcher a game can be started with right now; `needs` = programs it hands over to, with their own sign-in. */
export type LauncherOption = { id: string; name: string; needs: string[] };

/** A game from the Nimbus library, as the database knows it. */
export type CloudGame = {
  slug: string;
  title: string;
  image?: string;
  backdrop?: string;
  trailer?: string;
  genres: string[];
  rating?: string;
  /** for sorting: 0–5, number of reviews, release time */
  score: number;
  reviews: number;
  releasedAt: number;
  plan: ActivePlanId;
  /** empty = it can't be played right now */
  launchers: LauncherOption[];
  /** why it can't be started yet */
  problem?: string;
  installed: boolean;
};

export const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact" }).format(n);
const ratingText = (g: ApiGame) => (g.rating ? `${g.rating.toFixed(1)}${g.ratingsCount ? ` (${compact(g.ratingsCount)})` : ""}` : undefined);

/** Store labels that say nothing about what a game is like. */
const noise = new Set(["Indie", "Casual", "Free To Play", "Violent", "Gore", "Early Access", "Nudity", "Sexual Content"]);
export const realGenres = (names: string[]) => names.filter((n) => !noise.has(n));

export const toCloudGame = (g: ApiGame): CloudGame => ({
  slug: g.slug,
  title: g.title,
  image: g.poster ?? undefined,
  backdrop: g.backdrop ?? undefined,
  trailer: g.trailer ?? undefined,
  genres: realGenres(g.genres),
  rating: ratingText(g),
  score: g.rating ?? 0,
  reviews: g.ratingsCount ?? 0,
  releasedAt: g.releasedAt ? Date.parse(g.releasedAt) || 0 : 0,
  plan: g.plan ?? "standard",
  launchers: g.launchers ?? [],
  problem: g.problem ?? undefined,
  installed: g.installed,
});

export const canStart = (g: Pick<CloudGame, "launchers"> | undefined | null) => !!g?.launchers.length;

const siteGenre: Record<string, Genre> = { "Massively Multiplayer": "Multiplayer", Racing: "Sports" };
/** Genres as the site's filter names them. */
export const filterGenres = (names: string[], known: readonly string[]) => [...new Set(names.map((n) => siteGenre[n] ?? n).filter((n): n is Genre => known.includes(n)))];

/* ---------- search ---------- */

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** At most one letter wrong, missing, extra: "rider" finds "raider". */
export function almost(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const [x, y] = a.length >= b.length ? [a, b] : [b, a];
  return x.slice(i + 1) === (x.length === y.length ? y.slice(i + 1) : y.slice(i));
}

/** Games whose title has every word that was typed, spelled roughly right. Better matches and playable games first. */
export function searchGames<T extends Pick<CloudGame, "title" | "launchers" | "reviews">>(games: readonly T[], query: string, limit = 8): T[] {
  const typed = words(query);
  if (!typed.length) return [];
  const hits = games.flatMap((g) => {
    const title = words(g.title);
    let score = 0;
    for (const w of typed) {
      const s = title.includes(w) ? 3 : title.some((t) => t.startsWith(w)) ? 2 : title.some((t) => almost(w, t)) ? 1 : title.join("").includes(w) ? 1 : 0;
      if (!s) return [];
      score += s;
    }
    return [{ g, score: score + (title[0] === typed[0] ? 1 : 0) }];
  });
  return hits.sort((a, b) => b.score - a.score || Number(canStart(b.g)) - Number(canStart(a.g)) || b.g.reviews - a.g.reviews).slice(0, limit).map((h) => h.g);
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "12 Dec" */
export function ago(iso: string, now = Date.now()): string {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  if (min < 48 * 60) return "yesterday";
  if (min < 7 * 24 * 60) return `${Math.floor(min / 1440)} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

/** 90 → "1.5H", 45 → "45M" */
export const playedText = (minutes: number) => (minutes < 60 ? `${minutes}M` : `${Math.round(minutes / 6) / 10}H`);
