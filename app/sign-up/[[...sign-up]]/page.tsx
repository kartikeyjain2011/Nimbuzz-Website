import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { waitlistGate } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Create account — Nimbus",
};

export default function SignUpPage() {
  return (
    <AuthShell
      title={waitlistGate ? "Create your account" : "Start streaming"}
      subtitle={waitlistGate ? "Next, pick a plan to join the waitlist. Nimbus isn’t open yet." : "Create your Nimbus account. No downloads, no gaming rig."}
    >
      <SignUp />
    </AuthShell>
  );
}
