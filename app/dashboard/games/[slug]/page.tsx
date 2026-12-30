import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameDetailView } from "@/components/dashboard/GameDetailView";
import { allGameSlugs } from "@/lib/gameDetail";
import { getGameDetailLive } from "@/lib/gameDetail.server";
import { getKinguinBuy } from "@/lib/kinguin.server";

type Props = { params: Promise<{ slug: string }> };

// what a game can be started with changes with the library, not once a day
export const revalidate = 60;

export function generateStaticParams() {
  return allGameSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await getGameDetailLive((await params).slug);
  return game ? { title: `${game.title} — Nimbus`, description: game.about.slice(0, 160) } : { title: "Game not found — Nimbus" };
}

export default async function GameDetailPage({ params }: Props) {
  const game = await getGameDetailLive((await params).slug);
  if (!game) notFound();
  const buy = await getKinguinBuy(game.title);
  return <GameDetailView game={{ ...game, buy }} />;
}
