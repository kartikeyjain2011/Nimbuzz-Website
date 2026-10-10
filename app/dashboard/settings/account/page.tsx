import type { Metadata } from "next";
import { AccountSettings } from "@/components/dashboard/AccountSettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Account Details — Nimbus",
};

export default function AccountSettingsPage() {
  return (
    <SettingsShell title="Account Details" subtitle="Manage your personal information and account details.">
      <AccountSettings />
    </SettingsShell>
  );
}
