"use client";

import { useUser } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { gateRedirect } from "@/lib/planGate";
import { useAdminAccess } from "./AdminAccess";
import { LaunchProvider } from "./Launcher";
import { LibraryProvider } from "./Library";
import { RightPanel } from "./RightPanel";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const fullWidthRoutes = ["/dashboard/subscription", "/dashboard/settings"];

export function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const admin = useAdminAccess();
  const redirectTo = isLoaded ? gateRedirect(pathname, user?.publicMetadata as Parameters<typeof gateRedirect>[1], admin) : null;
  const locked = redirectTo !== null;

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  return (
    <LibraryProvider>
    <LaunchProvider>
      <div className="flex min-h-svh bg-black text-white">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMenu={() => setMobileOpen(true)} />
          <main className="min-w-0 flex-1">{locked ? null : children}</main>
        </div>
        {!fullWidthRoutes.some((r) => pathname.startsWith(r)) && <RightPanel open={panelOpen} onToggle={() => setPanelOpen((o) => !o)} />}
      </div>
    </LaunchProvider>
    </LibraryProvider>
  );
}
