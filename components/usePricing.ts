"use client";

import { useEffect, useState } from "react";
import { FOUNDING_LIMIT, priceOf, type PlanId } from "@/lib/plans";

type Founding = { active: boolean; limit: number; remaining: number | null };

let cache: Founding | undefined;

/**
 * Founding pricing state from the API (GET /v1/pricing): founding prices apply while spots remain out of the first
 * FOUNDING_LIMIT customers, then the regular (25% higher) prices. Without the API, founding prices are shown.
 */
export function usePricing() {
  const [founding, setFounding] = useState<Founding>(cache ?? { active: true, limit: FOUNDING_LIMIT, remaining: null });

  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!api) return;
    let live = true;
    fetch(`${api}/v1/pricing`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { founding: Founding } | null) => {
        if (!live || !json) return;
        cache = json.founding;
        setFounding(json.founding);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  return {
    founding,
    /** what the customer pays now (founding while spots remain) */
    price: (id: PlanId) => priceOf(id, founding.active),
    regular: (id: PlanId) => priceOf(id, false),
  };
}
