"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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
          <main className="min-w-0 flex-1">{children}</main>
        </div>
        {!fullWidthRoutes.some((r) => pathname.startsWith(r)) && <RightPanel open={panelOpen} onToggle={() => setPanelOpen((o) => !o)} />}
      </div>
    </LaunchProvider>
    </LibraryProvider>
  );
}
