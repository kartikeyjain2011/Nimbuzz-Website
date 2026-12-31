import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminAccessProvider } from "@/components/dashboard/AdminAccess";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { isAdmin } from "@/lib/admin.server";
import { gateRedirect, type GateMeta } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Home — Nimbus",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // first load / refresh; client-side navigation is gated in DashboardShell
  const pathname = (await headers()).get("x-pathname") ?? "/dashboard";
  const user = await currentUser();
  const admin = isAdmin(user?.id);
  const to = gateRedirect(pathname, user?.publicMetadata as GateMeta, admin);
  if (to) redirect(to);
  return (
    <AdminAccessProvider admin={admin}>
      <DashboardShell>{children}</DashboardShell>
    </AdminAccessProvider>
  );
}
