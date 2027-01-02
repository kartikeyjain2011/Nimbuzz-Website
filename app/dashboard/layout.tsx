import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminAccessProvider } from "@/components/dashboard/AdminAccess";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getMember } from "@/lib/member.server";
import { gateRedirect, mayEnter } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Home — Nimbus",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // first load / refresh; what changes while the page is open is handled in DashboardShell
  const member = await getMember((m) => mayEnter(m.meta, m.admin));
  const admin = !!member?.admin;
  const asked = (await headers()).get("x-asked") ?? "";
  // whatever the address says: this is the dashboard, and only members get past here
  const to = gateRedirect(asked.startsWith("/dashboard") ? asked : "/dashboard", member?.meta, admin);
  if (to) redirect(to);
  return (
    <AdminAccessProvider admin={admin}>
      <DashboardShell>{children}</DashboardShell>
    </AdminAccessProvider>
  );
}
