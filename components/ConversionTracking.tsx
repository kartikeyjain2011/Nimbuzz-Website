"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { sendWaiting, trackConversion } from "@/lib/conversions";

const NEW_ACCOUNT_MS = 30 * 60_000;

/** Site-wide Meta events: CompleteRegistration once per new account, and Contact for every email or phone link. */
export function ConversionTracking() {
  const { user } = useUser();

  useEffect(sendWaiting, []);

  useEffect(() => {
    if (!user?.createdAt || Date.now() - user.createdAt.getTime() > NEW_ACCOUNT_MS) return;
    const key = `nimbus:sign_up:${user.id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    void trackConversion("sign_up", { method: "clerk" }, user);
  }, [user]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a[href^="mailto:"], a[href^="tel:"]') : null;
      if (link) void trackConversion("Contact", { method: link.getAttribute("href")?.startsWith("tel:") ? "phone" : "email" });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
