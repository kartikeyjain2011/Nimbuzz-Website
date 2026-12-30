"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { apiEnabled, useApi } from "@/lib/api";

/** Games the player is known to own, by slug. Null until it's known; empty for visitors. */
export function useOwned(): ReadonlySet<string> | null {
  const { isSignedIn } = useAuth();
  const api = useApi();
  const [owned, setOwned] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!apiEnabled || !isSignedIn) return;
    let on = true;
    api<string[]>("/stores/owned")
      .then((slugs) => on && setOwned(new Set(slugs)))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [api, isSignedIn]);
  return owned;
}
