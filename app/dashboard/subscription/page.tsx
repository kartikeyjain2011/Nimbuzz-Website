import type { Metadata } from "next";
import { SubscriptionView } from "@/components/dashboard/SubscriptionView";
import { waitlistGate } from "@/lib/planGate";
import { isPlanId, planById } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Subscription — Nimbus",
};

type Props = { searchParams: Promise<{ plan?: string; game?: string; welcome?: string }> };

export default async function SubscriptionPage({ searchParams }: Props) {
  const { plan, game, welcome } = await searchParams;
  const highlight = isPlanId(plan) ? plan : welcome ? "pro" : undefined;
  const reason =
    game && highlight
      ? `${game} streams on the ${planById(highlight).name} plan or higher. Pick a plan to start playing.`
      : welcome
        ? waitlistGate
          ? "Welcome to Nimbus! Choose a plan to reserve your place on the waitlist."
          : "Welcome to Nimbus! Choose a plan to unlock your dashboard and start streaming — your games, library and stats open up as soon as the payment goes through."
        : undefined;
  return <SubscriptionView highlight={highlight} reason={reason} next={welcome ? "/dashboard" : undefined} />;
}
