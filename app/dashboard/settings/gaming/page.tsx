import type { Metadata } from "next";
import { GamingSettings } from "@/components/dashboard/GamingSettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Gaming — Nimbus",
};

export default function GamingSettingsPage() {
  return (
    <SettingsShell title="Gaming" subtitle="Manage your streaming and gaming preferences.">
      <GamingSettings />
    </SettingsShell>
  );
}
