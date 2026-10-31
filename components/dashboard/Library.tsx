"use client";

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { resolveSlug } from "@/lib/gameDetail";

export type LibraryGame = { slug: string; title: string; image?: string; addedAt: number };

type Ctx = {
  games: LibraryGame[];
  has: (title: string) => boolean;
  toggle: (game: { title: string; image?: string }) => void;
  remove: (title: string) => void;
};

const LibraryContext = createContext<Ctx>({ games: [], has: () => false, toggle: () => {}, remove: () => {} });

export const useLibrary = () => useContext(LibraryContext);

const STORAGE_KEY = "nimbus:library";

/** The user's saved games — mirrored to localStorage and their Clerk account so it follows them across devices. */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const { user, isLoaded } = useUser();
  const [games, setGames] = useState<LibraryGame[]>([]);
  const ready = useRef(false);

  useEffect(() => {
    if (!isLoaded || ready.current) return;
    const fromAccount = user?.unsafeMetadata.library as LibraryGame[] | undefined;
    let fromDevice: LibraryGame[] = [];
    try {
      fromDevice = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    } catch {}
    const merged = new Map<string, LibraryGame>();
    for (const g of [...fromDevice, ...(fromAccount ?? [])]) merged.set(g.slug, g);
    setGames([...merged.values()].sort((a, b) => b.addedAt - a.addedAt));
    ready.current = true;
  }, [isLoaded, user]);

  useEffect(() => {
    if (!ready.current) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
    if (!user) return;
    const t = setTimeout(() => {
      void user.update({ unsafeMetadata: { ...user.unsafeMetadata, library: games } }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [games, user]);

  const has = useCallback((title: string) => games.some((g) => g.slug === resolveSlug(title)), [games]);

  const toggle = useCallback((game: { title: string; image?: string }) => {
    const slug = resolveSlug(game.title);
    setGames((prev) => (prev.some((g) => g.slug === slug) ? prev.filter((g) => g.slug !== slug) : [{ slug, title: game.title, image: game.image, addedAt: Date.now() }, ...prev]));
  }, []);

  const remove = useCallback((title: string) => {
    const slug = resolveSlug(title);
    setGames((prev) => prev.filter((g) => g.slug !== slug));
  }, []);

  const value = useMemo(() => ({ games, has, toggle, remove }), [games, has, toggle, remove]);
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
