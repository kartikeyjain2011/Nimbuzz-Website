import type { Metadata } from "next";
import { SubscriptionView } from "@/components/dashboard/SubscriptionView";

export const metadata: Metadata = {
  title: "Subscription — Nimbus",
};

export default function SubscriptionPage() {
  return <SubscriptionView />;
}
