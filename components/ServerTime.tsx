"use client";

import { useEffect } from "react";
import { setServerTime } from "@/lib/plans";

/**
 * Brings our time to the page. A plan ends by it: with a clock that is hours off, the page would say "ended" and the server "running",
 * and send someone back and forth. Only taken when the page is loaded: what is kept of a page later has an old time.
 */
export function ServerTime({ now }: { now: number }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setServerTime(now), []);
  return null;
}
