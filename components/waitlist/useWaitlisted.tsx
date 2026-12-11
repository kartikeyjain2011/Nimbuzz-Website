"use client";

import { useUser } from "@clerk/nextjs";

/** True once the signed-in user holds a waitlist spot (reserved or approved) — mirrored onto Clerk by the API. */
export function useWaitlisted() {
  const { user } = useUser();
  const status = (user?.publicMetadata.waitlist as { status?: string } | undefined)?.status;
  return status === "reserved" || status === "approved";
}

/** Renders its children only for people who haven't joined the waitlist yet. */
export function HideIfWaitlisted({ children }: { children: React.ReactNode }) {
  return useWaitlisted() ? null : <>{children}</>;
}
