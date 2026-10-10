"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { getGameDetail, resolveSlug } from "@/lib/gameDetail";
import { LaunchModal } from "./LaunchModal";

type Launch = (title: string) => void;

const LaunchContext = createContext<Launch>(() => {});

export const useLaunch = () => useContext(LaunchContext);

export function LaunchProvider({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const game = slug ? getGameDetail(slug) : undefined;

  const launch = useCallback<Launch>((title) => {
    setSlug(resolveSlug(title));
    setOpen(true);
  }, []);

  return (
    <LaunchContext.Provider value={launch}>
      {children}
      {game && <LaunchModal key={game.slug} open={open} onClose={() => setOpen(false)} title={game.title} poster={game.poster} backdrop={game.backdrop} playHref={`/play/${game.slug}`} />}
    </LaunchContext.Provider>
  );
}
