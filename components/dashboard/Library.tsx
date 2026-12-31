"use client";

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiEnabled, useApi, type ApiLibraryItem } from "@/lib/api";
import { resolveSlug } from "@/lib/gameDetail";

export type LibraryGame = { slug: string; title: string; image?: string; addedAt: number; favorite?: boolean; lastPlayed?: string | null; minutes?: number };

type Ctx = {
  games: LibraryGame[];
  /** played before, the latest first */
  recent: LibraryGame[];
  /** false until the saved games are known */
  ready: boolean;
  has: (title: string) => boolean;
  toggle: (game: { title: string; image?: string }) => void;
  remove: (title: string) => void;
  favorite: (slug: string, on: boolean) => void;
};

const LibraryContext = createContext<Ctx>({ games: [], recent: [], ready: false, has: () => false, toggle: () => {}, remove: () => {}, favorite: () => {} });

export const useLibrary = () => useContext(LibraryContext);

const STORAGE_KEY = "nimbus:library";
/** Saved games from before the library moved to the database were added to it. */
const MOVED_KEY = "nimbus:library-moved";

const onDevice = (): LibraryGame[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as LibraryGame[];
  } catch {
    return [];
  }
};

const fromApi = (i: ApiLibraryItem): LibraryGame => ({
  slug: i.gameSlug,
  title: i.game.title,
  image: i.game.poster ?? undefined,
  addedAt: Date.parse(i.addedAt),
  favorite: i.favorite,
  lastPlayed: i.lastPlayed,
  minutes: i.playtimeMinutes,
});

/** The signed-in player's games, from the Nimbus API. Without an API they stay in this browser and the Clerk account. */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const { user, isLoaded } = useUser();
  const api = useApi();
  const [games, setGames] = useState<LibraryGame[]>([]);
  const [ready, setReady] = useState(false);
  const started = useRef(false);
  const userId = user?.id;

  useEffect(() => {
    if (!isLoaded || started.current) return;
    const saved = new Map<string, LibraryGame>();
    for (const g of [...onDevice(), ...((user?.unsafeMetadata.library as LibraryGame[] | undefined) ?? [])]) saved.set(g.slug, g);
    const byDate = (list: LibraryGame[]) => list.sort((a, b) => b.addedAt - a.addedAt);

    if (!apiEnabled) {
      started.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- what is stored in the browser is only known here
      setGames(byDate([...saved.values()]));
      setReady(true);
      return;
    }
    if (!userId) return;
    started.current = true;
    void (async () => {
      const load = async () => byDate((await api<ApiLibraryItem[]>("/library")).map(fromApi));
      let list = await load();
      if (localStorage.getItem(MOVED_KEY) !== userId) {
        const missing = [...saved.keys()].filter((slug) => !list.some((g) => g.slug === slug));
        await Promise.all(missing.map((slug) => api(`/library/${encodeURIComponent(slug)}`, { method: "PUT" }).catch(() => {})));
        if (missing.length) list = await load();
        localStorage.setItem(MOVED_KEY, userId);
      }
      setGames(list);
      setReady(true);
    })().catch(() => {
      started.current = false; // the next page tries again
    });
  }, [isLoaded, user, userId, api]);

  useEffect(() => {
    if (apiEnabled || !ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
    if (!user) return;
    const t = setTimeout(() => {
      void user.update({ unsafeMetadata: { ...user.unsafeMetadata, library: games } }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [games, ready, user]);

  const has = useCallback((title: string) => games.some((g) => g.slug === resolveSlug(title)), [games]);

  /** Shown at once; put back when the API didn't take it. */
  const change = useCallback(
    (next: (list: LibraryGame[]) => LibraryGame[], path: string, method: string, body?: unknown) => {
      let before: LibraryGame[] = [];
      setGames((list) => {
        before = list;
        return next(list);
      });
      if (apiEnabled) void api(path, { method, body }).catch(() => setGames(before));
    },
    [api],
  );

  const remove = useCallback(
    (title: string) => {
      const slug = resolveSlug(title);
      change((list) => list.filter((g) => g.slug !== slug), `/library/${encodeURIComponent(slug)}`, "DELETE");
    },
    [change],
  );
  const toggle = useCallback(
    (game: { title: string; image?: string }) => {
      const slug = resolveSlug(game.title);
      if (games.some((g) => g.slug === slug)) return remove(game.title);
      change((list) => [{ slug, title: game.title, image: game.image, addedAt: Date.now() }, ...list], `/library/${encodeURIComponent(slug)}`, "PUT");
    },
    [games, remove, change],
  );
  const favorite = useCallback(
    (slug: string, on: boolean) => change((list) => list.map((g) => (g.slug === slug ? { ...g, favorite: on } : g)), `/library/${encodeURIComponent(slug)}`, "PATCH", { favorite: on }),
    [change],
  );

  const recent = useMemo(() => games.filter((g) => g.lastPlayed).sort((a, b) => Date.parse(b.lastPlayed!) - Date.parse(a.lastPlayed!)), [games]);
  const value = useMemo(() => ({ games, recent, ready, has, toggle, remove, favorite }), [games, recent, ready, has, toggle, remove, favorite]);
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
