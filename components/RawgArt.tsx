"use client";

import Image, { type ImageProps } from "next/image";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { catalogArt, emptyFeed, feedArt, type RawgFeed } from "@/lib/art";
import type { CloudGame } from "@/lib/gameCatalog";
import { resolveSlug } from "@/lib/gameDetail";
import type { RawgArt } from "@/lib/rawg";

type Ctx = { art: Record<string, RawgArt>; feed: RawgFeed };

const ArtContext = createContext<Ctx>({ art: {}, feed: emptyFeed });

/** The page brings every list once; the table of pictures by title is made from them here, not sent a second time. */
export function RawgArtProvider({ made, feed, games, children }: { made: Ctx["art"]; feed: RawgFeed; games: CloudGame[]; children: ReactNode }) {
  const value = useMemo(() => ({ art: { ...feedArt(feed), ...catalogArt(games), ...made }, feed }), [made, feed, games]);
  return <ArtContext.Provider value={value}>{children}</ArtContext.Provider>;
}

/** next/image that keeps `src` when given, otherwise uses the RAWG cover for `title`. */
export function RawgImage({ title, src, alt, ...props }: Omit<ImageProps, "src"> & { title: string; src?: string }) {
  const { image } = useRawg();
  const url = image(title, src);
  return url ? <Image {...props} alt={alt} src={url} /> : null;
}

export const useRawgData = () => useContext(ArtContext);

/** Live RAWG data for any display title. Local artwork always wins over RAWG. */
export function useRawg() {
  const { art, feed } = useContext(ArtContext);
  const get = useCallback((title: string) => art[resolveSlug(title)], [art]);
  const image = useCallback(<T extends string | undefined>(title: string, local: T): T | string => local || (get(title)?.image ?? local), [get]);
  return { get, image, feed };
}
