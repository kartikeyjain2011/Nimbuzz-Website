"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { getGameDetail, resolveSlug } from "@/lib/gameDetail";
import { canStart } from "@/lib/gameCatalog";
import { canPlay } from "@/lib/plans";
import { useGames } from "../Games";
import { useRawgData } from "../RawgArt";
import { useSubscription } from "../useSubscription";
import { LaunchModal } from "./LaunchModal";
import { UpgradePrompt } from "./UpgradePrompt";

type Launch = (title: string) => void;

const LaunchContext = createContext<Launch>(() => {});

export const useLaunch = () => useContext(LaunchContext);

export function LaunchProvider({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [mode, setMode] = useState<"closed" | "launch" | "upgrade">("closed");
  const { art } = useRawgData();
  const { subscription, plan } = useSubscription();

  const { find, planFor, live } = useGames();
  const known = slug ? find(slug) : undefined;
  const local = slug ? getGameDetail(slug) : undefined;
  const remote = slug ? art[slug] : undefined;
  const title = known?.title ?? local?.title ?? remote?.title;
  const game = slug && title ? { slug, title, poster: local?.poster ?? known?.image ?? remote?.image, backdrop: local?.backdrop ?? known?.backdrop ?? remote?.screenshots[0] ?? remote?.image } : undefined;

  const launch = useCallback<Launch>(
    (wanted) => {
      const s = find(wanted)?.slug ?? resolveSlug(wanted);
      setSlug(s);
      // a game that isn't there can't be bought into with a better plan either
      setMode((live && !canStart(find(s))) || canPlay(subscription, s, planFor(s)) ? "launch" : "upgrade");
    },
    [subscription, find, planFor, live],
  );

  const close = useCallback(() => setMode("closed"), []);

  return (
    <LaunchContext.Provider value={launch}>
      {children}
      {game && slug && (
        <LaunchModal key={game.slug} open={mode === "launch"} onClose={close} title={game.title} poster={game.poster} backdrop={game.backdrop} playHref={`/play/${game.slug}`} launchers={live ? (known?.launchers ?? []) : undefined} problem={known?.problem} />
      )}
      {game && mode === "upgrade" && <UpgradePrompt title={game.title} image={game.backdrop} required={planFor(game.slug)} current={plan} onClose={close} />}
    </LaunchContext.Provider>
  );
}
