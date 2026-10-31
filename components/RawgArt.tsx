"use client";

import Image, { type ImageProps } from "next/image";
import { createContext, useCallback, useContext, type ReactNode } from "react";
import { resolveSlug } from "@/lib/gameDetail";
import type { RawgArt } from "@/lib/rawg";
import type { RawgFeed } from "@/lib/rawgArt.server";

type Ctx = { art: Record<string, RawgArt>; feed: RawgFeed };

const empty: RawgFeed = { popular: [], newReleases: [], topRated: [], upcoming: [] };
const ArtContext = createContext<Ctx>({ art: {}, feed: empty });

export function RawgArtProvider({ art, feed, children }: Ctx & { children: ReactNode }) {
  return <ArtContext.Provider value={{ art, feed }}>{children}</ArtContext.Provider>;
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
