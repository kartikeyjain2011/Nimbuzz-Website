import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = {
  title: "Create account — Nimbus",
};

export default function SignUpPage() {
  return (
    <AuthShell title="Start streaming" subtitle="Create your Nimbus account. No downloads, no gaming rig.">
      <SignUp />
    </AuthShell>
  );
}
