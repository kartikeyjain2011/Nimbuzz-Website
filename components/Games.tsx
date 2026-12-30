"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { CloudGame } from "@/lib/gameCatalog";
import type { Catalog } from "@/lib/gameCatalog.server";
import { resolveSlug } from "@/lib/gameDetail";
import { requiredPlan, type ActivePlanId } from "@/lib/plans";
import { dashIcon } from "@/lib/dashboard";
import { Icon } from "./ui";

type Games = Catalog & {
  /** by slug, or by any title the site uses for it */
  find: (slugOrTitle: string) => CloudGame | undefined;
  /** the plan a game needs: the database decides, the site's own list only without one */
  planFor: (slugOrTitle: string) => ActivePlanId;
};

const GamesContext = createContext<Games>({ games: [], live: false, find: () => undefined, planFor: (s) => requiredPlan(resolveSlug(s)) });
export const useGames = () => useContext(GamesContext);

export function GamesProvider({ games, live, children }: Catalog & { children: ReactNode }) {
  const value = useMemo<Games>(() => {
    const bySlug = new Map(games.map((g) => [g.slug, g]));
    const find = (s: string) => bySlug.get(s) ?? bySlug.get(resolveSlug(s));
    return { games, live, find, planFor: (s) => find(s)?.plan ?? requiredPlan(resolveSlug(s)) };
  }, [games, live]);
  return <GamesContext.Provider value={value}>{children}</GamesContext.Provider>;
}

const marks: Record<string, string> = { epic: "EPIC", ubisoft: "UBI", ea: "EA" };

/** A launcher's sign, in the size of an icon. */
export function LauncherMark({ id, className = "size-[18px]" }: { id: string; className?: string }) {
  if (id === "steam") return <Icon name={dashIcon("bi_steam")} className={className} />;
  return (
    <span aria-hidden className={`flex items-center justify-center text-[8px] leading-none font-bold tracking-tight ${className}`}>
      {marks[id] ?? id.slice(0, 3).toUpperCase()}
    </span>
  );
}
