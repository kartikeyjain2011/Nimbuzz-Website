import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminAccessProvider } from "@/components/dashboard/AdminAccess";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getMember } from "@/lib/member.server";
import { gateRedirect } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Home — Nimbus",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // first load / refresh; client-side navigation is gated in DashboardShell
  const pathname = (await headers()).get("x-pathname") ?? "/dashboard";
  const member = await getMember((m) => !gateRedirect(pathname, m.meta, m.admin));
  const admin = !!member?.admin;
  const to = gateRedirect(pathname, member?.meta, admin);
  if (to) redirect(to);
  return (
    <AdminAccessProvider admin={admin}>
      <DashboardShell>{children}</DashboardShell>
    </AdminAccessProvider>
  );
}
