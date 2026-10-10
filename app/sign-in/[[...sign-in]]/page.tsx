import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = {
  title: "Sign in — Nimbus",
};

export default function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to pick up right where you left off.">
      <SignIn />
    </AuthShell>
  );
}
