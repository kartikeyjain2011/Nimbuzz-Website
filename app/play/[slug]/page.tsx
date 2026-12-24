import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePlayAccess } from "@/lib/playGate.server";
import { QueueScreen } from "@/components/play/QueueScreen";
import { gameHref } from "@/lib/gameDetail";
import { getGameDetailLive as getGameDetail } from "@/lib/gameDetail.server";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ region?: string; launcher?: string; trial?: string }> };

const queueBackdrops: Record<string, string> = {
  "the-last-of-us-part-i": "/dasboard-images/tlou-queue.jpg",
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await getGameDetail((await params).slug);
  return { title: game ? `Queue · ${game.title} — Nimbus` : "Queue — Nimbus" };
}

export default async function QueuePage({ params, searchParams }: Props) {
  const { region, launcher, trial } = await searchParams;
  const { slug } = await params;
  const game = await getGameDetail(slug);
  if (!game) notFound();
  const isTrial = trial === "1";
  await requirePlayAccess(slug, game.title, { trial: isTrial });

  return (
    <QueueScreen
      title={game.title}
      logo={game.logo}
      backdrop={queueBackdrops[slug] ?? game.backdrop}
      backHref={isTrial ? "/trial" : gameHref(game.title)}
      streamHref={`/play/${slug}/stream`}
      slug={slug}
      region={region}
      launcher={launcher}
      trial={isTrial}
    />
  );
}
