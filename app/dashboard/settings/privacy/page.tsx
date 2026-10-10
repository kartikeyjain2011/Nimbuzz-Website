import type { Metadata } from "next";
import { PrivacySettings } from "@/components/dashboard/PrivacySettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Privacy & Notifications — Nimbus",
};

export default function PrivacySettingsPage() {
  return (
    <SettingsShell title="Privacy & Notifications" subtitle="Manage your privacy and notification preferences.">
      <PrivacySettings />
    </SettingsShell>
  );
}
