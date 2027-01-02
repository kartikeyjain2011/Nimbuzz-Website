import { SignOutButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/dashboard/AccountSettings";
import { LinkedStores } from "@/components/dashboard/LinkedStores";
import { SettingsShell } from "@/components/dashboard/SettingsView";
import { Invoices } from "@/components/plans/Invoices";
import { getMember } from "@/lib/member.server";
import { homeFor } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Your account — Nimbus",
};

const back: Record<string, { href: string; label: string }> = {
  "/plans": { href: "/plans", label: "Back to the plans" },
  "/waitlist": { href: "/waitlist", label: "Back to your spot" },
  trial: { href: "/trial", label: "Back to your trial" },
};

/**
 * What stays with someone who has no plan (any more): their details, their invoices, and the stores they have linked. Members have
 * the same in their dashboard.
 */
export default async function AccountPage() {
  const member = await getMember(() => false);
  if (!member) redirect("/sign-in");
  const home = homeFor(member.meta, member.admin);
  if (home === "/dashboard") redirect("/dashboard/settings/account");
  const { href, label } = back[["unused", "active"].includes(member.meta.trial?.status ?? "") ? "trial" : home];
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <header className="relative z-10 mx-auto flex h-[60px] max-w-[1040px] items-center justify-between px-4 text-sm text-[#D0D0D0] sm:px-[34px]">
        <Link href={href} className="hover:text-white">
          ← {label}
        </Link>
        <SignOutButton redirectUrl="/">
          <button type="button" className="hover:text-white">
            Sign out
          </button>
        </SignOutButton>
      </header>
      <main>
        <SettingsShell title="Your account" subtitle="Your details, your invoices and the stores you have linked.">
          <AccountSettings />
          <div id="invoices" className="scroll-mt-8">
            <Invoices title="Your invoices" className="mt-4 flex-wrap items-center rounded-md bg-white/[0.03] p-4 outline outline-1 -outline-offset-1 outline-white/10" />
          </div>
          <div className="mt-4">
            <LinkedStores />
          </div>
        </SettingsShell>
      </main>
    </div>
  );
}
