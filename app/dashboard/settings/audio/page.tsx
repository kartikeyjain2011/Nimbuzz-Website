import type { Metadata } from "next";
import { AudioSettings } from "@/components/dashboard/AudioSettings";
import { SettingsShell } from "@/components/dashboard/SettingsView";

export const metadata: Metadata = {
  title: "Audio — Nimbus",
};

export default function AudioSettingsPage() {
  return (
    <SettingsShell title="Audio" subtitle="Adjust your game audio, microphone, and voice chat.">
      <AudioSettings />
    </SettingsShell>
  );
}
