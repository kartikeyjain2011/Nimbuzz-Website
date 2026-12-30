"use client";

import { useEffect, useState } from "react";
import { apiEnabled, apiGet } from "@/lib/api";
import { usePreferences } from "@/lib/stream/preferences";

export type Region = { id: string; name: string; status: "available" | "busy" | "full" | "unavailable"; waiting: number };

/** The place the player chose in the settings while it is open, otherwise the first one that is. */
export function pickRegion(regions: Region[], preferred: string) {
  const open = regions.filter((r) => r.status !== "unavailable");
  return (open.find((r) => r.id === preferred) ?? open.find((r) => r.status === "available") ?? open[0])?.id ?? "mumbai";
}

/** Null until it is known. An answer that doesn't come doesn't stop anyone: the queue says it when a place is closed. */
export function useRegion() {
  const { region } = usePreferences();
  const [regions, setRegions] = useState<Region[] | null>(null);
  useEffect(() => {
    let on = true;
    (apiEnabled ? apiGet<Region[]>("/regions") : Promise.resolve([])).catch(() => []).then((r) => on && setRegions(r));
    return () => {
      on = false;
    };
  }, []);
  return regions && pickRegion(regions, region);
}
