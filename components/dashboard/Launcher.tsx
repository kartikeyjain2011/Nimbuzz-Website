"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { getGameDetail, resolveSlug } from "@/lib/gameDetail";
import { canPlay, requiredPlan } from "@/lib/plans";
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

  const local = slug ? getGameDetail(slug) : undefined;
  const remote = slug && !local ? art[slug] : undefined;
  const game = local ?? (slug && remote ? { slug, title: remote.title, poster: remote.image, backdrop: remote.screenshots[0] ?? remote.image } : undefined);

  const launch = useCallback<Launch>(
    (title) => {
      const s = resolveSlug(title);
      setSlug(s);
      setMode(canPlay(subscription, s) ? "launch" : "upgrade");
    },
    [subscription],
  );

  const close = useCallback(() => setMode("closed"), []);

  return (
    <LaunchContext.Provider value={launch}>
      {children}
      {game && slug && (
        <LaunchModal key={game.slug} open={mode === "launch"} onClose={close} title={game.title} poster={game.poster} backdrop={game.backdrop} playHref={`/play/${game.slug}`} />
      )}
      {game && mode === "upgrade" && <UpgradePrompt title={game.title} image={game.backdrop} required={requiredPlan(game.slug)} current={plan} onClose={close} />}
    </LaunchContext.Provider>
  );
}
