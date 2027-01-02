import type { Metadata } from "next";
import { SubscriptionView } from "@/components/dashboard/SubscriptionView";
import { planReason } from "@/lib/planGate";
import { isPlanId } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Subscription — Nimbus",
};

type Props = { searchParams: Promise<{ plan?: string; game?: string }> };

/** A member's own plan, and a bigger one. Whoever has no plan buys one on /plans. */
export default async function SubscriptionPage({ searchParams }: Props) {
  const { plan, game } = await searchParams;
  const wanted = isPlanId(plan) ? plan : undefined;
  return <SubscriptionView wanted={wanted} reason={planReason(wanted, typeof game === "string" ? game : undefined)} />;
}
