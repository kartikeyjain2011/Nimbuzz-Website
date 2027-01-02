import type { Metadata } from "next";
import { SteamBack } from "@/components/dashboard/SteamBack";

export const metadata: Metadata = {
  title: "Linking Steam — Nimbus",
};

/** Steam's answer for someone who may not see the dashboard, e.g. with a trial (gateRedirect in lib/planGate.ts sends them here). */
export default function AccountSteamPage() {
  return <SteamBack settings="/account#stores" />;
}
