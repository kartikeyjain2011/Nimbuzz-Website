import type { Metadata } from "next";
import { SecuritySettings } from "@/components/dashboard/SecuritySettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Security — Nimbus",
};

export default function SecurityPage() {
  return (
    <SettingsShell title="Security" subtitle="Keep your account safe and secure.">
      <SecuritySettings />
    </SettingsShell>
  );
}
