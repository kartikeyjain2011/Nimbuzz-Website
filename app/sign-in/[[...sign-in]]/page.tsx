import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { waitlistGate } from "@/lib/planGate";
import { inr, plans, priceOf } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Sign in — Nimbus",
};

export default function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle={waitlistGate ? "Sign in, then pick a plan to join the waitlist." : "Sign in, then pick a plan to start streaming."}>
      <SignIn />
      <div className="mt-6 flex w-full max-w-[400px] flex-col gap-3 rounded-md bg-white/[0.03] p-4 outline outline-1 -outline-offset-1 outline-white/10">
        <p className="text-sm text-[#d0d0d0]">
          <span className="font-medium text-white">Step 2 · Choose your plan.</span>{" "}
          {waitlistGate ? "Paying reserves your place on the waitlist. Nimbus isn’t open yet; we’ll email you when your access opens." : "The dashboard unlocks once your subscription is paid."}
        </p>
        <ul className="grid grid-cols-2 gap-2 text-xs">
          {plans.map((p) => (
            <li key={p.id} className="rounded bg-black/40 px-3 py-2 outline outline-1 -outline-offset-1 outline-white/10">
              <span className="block text-white">{p.name}</span>
              <span className="text-[#888]">{inr(priceOf(p.id).total)}/year incl. GST</span>
            </li>
          ))}
        </ul>
      </div>
    </AuthShell>
  );
}
