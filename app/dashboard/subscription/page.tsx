import type { Metadata } from "next";
import { SubscriptionView } from "@/components/dashboard/SubscriptionView";
import { isPlanId, planById } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Subscription — Nimbus",
};

type Props = { searchParams: Promise<{ plan?: string; game?: string }> };

export default async function SubscriptionPage({ searchParams }: Props) {
  const { plan, game } = await searchParams;
  const highlight = isPlanId(plan) ? plan : undefined;
  const reason = game && highlight ? `${game} streams on the ${planById(highlight).name} plan or higher. Pick a plan to start playing.` : undefined;
  return <SubscriptionView highlight={highlight} reason={reason} />;
}
