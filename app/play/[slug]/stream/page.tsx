import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePlayAccess } from "@/lib/playGate.server";
import { StreamScreen } from "@/components/play/StreamScreen";
import { gameHref } from "@/lib/gameDetail";
import { getGameDetailLive as getGameDetail } from "@/lib/gameDetail.server";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ session?: string; trial?: string }> };

const streamFrames: Record<string, string> = {
  "the-last-of-us-part-i": "/dasboard-images/tlou-stream.jpg",
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await getGameDetail((await params).slug);
  return { title: game ? `Playing ${game.title} — Nimbus` : "Stream — Nimbus" };
}

export default async function StreamPage({ params, searchParams }: Props) {
  const { session, trial } = await searchParams;
  const { slug } = await params;
  const game = await getGameDetail(slug);
  if (!game) notFound();
  const isTrial = trial === "1";
  await requirePlayAccess(slug, game.title, { trial: isTrial });

  return <StreamScreen title={game.title} logo={game.logo} fallbackFrame={streamFrames[slug] ?? game.backdrop} exitHref={isTrial ? "/trial" : gameHref(game.title)} sessionId={session} />;
}
