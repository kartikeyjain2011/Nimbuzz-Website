"use client";

import { useUser } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { gateRedirect, type GateMeta } from "@/lib/planGate";
import { ControllerNav } from "../controller/ControllerNav";
import { useAdminAccess } from "./AdminAccess";
import { LaunchProvider } from "./Launcher";
import { LibraryProvider } from "./Library";
import { RightPanel } from "./RightPanel";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const fullWidthRoutes = ["/dashboard/subscription", "/dashboard/settings"];

/**
 * The server only lets members in (app/dashboard/layout.tsx). Here is what can still change while the page is open: a plan runs out,
 * someone signs out in another tab. Then nothing of the dashboard stays, not even its frame. A game that is being played has an
 * address of its own (/play/...) and is never closed by this.
 */
function useWayOut(): boolean {
  const pathname = usePathname();
  const { user, isLoaded } = useUser();
  const admin = useAdminAccess();
  const to = isLoaded && user ? gateRedirect(pathname, user.publicMetadata as GateMeta, admin) : null;
  const signedOut = isLoaded && !user && pathname.startsWith("/dashboard");

  useEffect(() => {
    if (to) window.location.replace(to);
  }, [to]);
  useEffect(() => {
    if (!signedOut) return;
    // our own button leads to the front page by itself; after another tab has signed out, the server asks for a new sign-in
    const t = setTimeout(() => window.location.reload(), 1500);
    return () => clearTimeout(t);
  }, [signedOut]);

  // "back" can bring up a copy of the page that the browser has kept, from before they signed out or their plan ended: ask the server
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && window.location.reload();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  return !!to || signedOut;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const pathname = usePathname();
  const leaving = useWayOut();
  if (leaving) return null;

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
      <ControllerNav />
    </LaunchProvider>
    </LibraryProvider>
  );
}
