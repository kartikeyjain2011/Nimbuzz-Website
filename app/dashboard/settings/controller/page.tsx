import type { Metadata } from "next";
import { ControllerSettings } from "@/components/dashboard/ControllerSettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Controller — Nimbus",
};

export default function ControllerSettingsPage() {
  return (
    <SettingsShell title="Controller" subtitle="See it work, test it, and set it up for the website and your games.">
      <ControllerSettings />
    </SettingsShell>
  );
}
