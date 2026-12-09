import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { gateRedirect, needsPlan } from "@/lib/planGate";

export const metadata: Metadata = {
  title: "Home — Nimbus",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // first load / refresh; client-side navigation is gated in DashboardShell
  const pathname = (await headers()).get("x-pathname") ?? "/dashboard";
  if (needsPlan(pathname)) {
    const user = await currentUser();
    const to = gateRedirect(pathname, user?.publicMetadata as Parameters<typeof gateRedirect>[1]);
    if (to) redirect(to);
  }
  return <DashboardShell>{children}</DashboardShell>;
}
