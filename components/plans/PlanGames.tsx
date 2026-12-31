"use client";

import Image from "next/image";
import { useRawg } from "../RawgArt";
import { useGames } from "../Games";
import { catalog } from "@/lib/dashboard";
import { canStart } from "@/lib/gameCatalog";
import { resolveSlug } from "@/lib/gameDetail";
import { requiredPlan, tier, type PlanId } from "@/lib/plans";

const SHOW = 6;

/** Small game covers on a plan card: what you can play on this plan (plan-exclusive titles first). */
export function PlanGames({ id, compact = false }: { id: PlanId; compact?: boolean }) {
  const rawg = useRawg();
  const library = useGames();
  const all = library.live
    ? library.games.filter(canStart).sort((a, b) => b.reviews - a.reviews).map((g) => ({ title: g.title, image: g.image, need: g.plan as PlanId }))
    : catalog.map((g) => ({ title: g.title, image: g.image, need: requiredPlan(resolveSlug(g.title)) as PlanId }));
  const games = all
    .filter((g) => tier(g.need) <= tier(id))
    .sort((a, b) => Number(b.need === id && id !== "standard") - Number(a.need === id && id !== "standard"));
  const exclusive = id !== "standard" ? games.filter((g) => g.need === id).length : 0;
  const shown = games.slice(0, SHOW);
  const more = games.length - shown.length;
  if (!games.length) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[#9a9a9a]">
        {games.length}{library.live ? "" : "+"} games to play{exclusive ? <span className="text-[#9be3b4]"> · {exclusive} only on this plan</span> : null}
      </p>
      <div className="flex items-center">
        {shown.map((g, i) => {
          const src = rawg.image(g.title, g.image);
          const star = g.need === id && id !== "standard";
          return (
            <span
              key={g.title}
              title={star ? `${g.title} — needs this plan` : g.title}
              style={{ zIndex: SHOW - i }}
              className={`relative -ml-2 shrink-0 overflow-hidden rounded-md bg-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.5)] outline outline-2 first:ml-0 ${compact ? "h-11 w-8" : "h-14 w-10"} ${star ? "outline-brand" : "outline-black"}`}
            >
              {src ? <Image src={src} alt={g.title} fill sizes="40px" className="object-cover" /> : <span className="flex h-full items-center justify-center text-[8px] text-white/70">{g.title.slice(0, 2)}</span>}
            </span>
          );
        })}
        {more > 0 && (
          <span className={`relative -ml-2 flex shrink-0 items-center justify-center rounded-md bg-[#1d1d1d] text-[10px] font-bold text-white outline outline-2 outline-black ${compact ? "h-11 w-8" : "h-14 w-10"}`}>
            +{more}
          </span>
        )}
      </div>
    </div>
  );
}
