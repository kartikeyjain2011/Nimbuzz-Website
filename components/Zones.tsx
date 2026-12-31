"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { zoneOf, type Zone } from "@/lib/security";

/**
 * Keeps the website and the app part on separate pages (lib/security.ts). Links inside a part work as always. From one part to
 * the other the browser loads a new page, so nothing that ran on the website is still there when someone types a password.
 */
export function Zones({ zone }: { zone: Zone }) {
  const pathname = usePathname();

  // the page moved by itself, without a link
  useEffect(() => {
    if (zoneOf(pathname) !== zone) window.location.reload();
  }, [pathname, zone]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.origin !== window.location.origin || link.hasAttribute("download")) return;
      // the router doesn't hear of it, so the browser follows the link by itself
      if (zoneOf(link.pathname) !== zone) e.stopImmediatePropagation();
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [zone]);

  return null;
}
