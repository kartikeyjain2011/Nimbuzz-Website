"use client";

import { useEffect, useState } from "react";
import { apiEnabled, useApi, type StoreLink } from "@/lib/api";
import { goToSteam } from "@/lib/steamLink";
import { LauncherMark } from "../Games";

const day = (at: string) => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** Every store, and which of our games the player owns there. No ID and no password of a store is ever kept. */
export function LinkedStores() {
  const api = useApi();
  const [stores, setStores] = useState<StoreLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (apiEnabled) api<StoreLink[]>("/stores").then(setStores).catch(() => setError("Your linked stores couldn't be loaded."));
  }, [api]);
  if (!apiEnabled) return null;
  const run = async (id: string, job: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    await job().catch((e: Error) => setError(e.message));
    setBusy(null);
  };
  const button = "h-8 shrink-0 rounded-md px-4 text-xs font-bold text-white disabled:opacity-60";
  return (
    <section id="stores" className="scroll-mt-24 rounded-md bg-white/[0.03] p-4 outline outline-1 -outline-offset-1 outline-white/10">
      <h2 className="text-sm font-medium text-white">Linked stores</h2>
      <p className="mt-1 text-xs text-[#888]">You sign in with the store itself. We never keep a store ID or password, only which of our games are yours.</p>
      {!stores && !error && <p className="mt-3 text-xs text-[#888]">Loading…</p>}
      <ul className="mt-3 flex flex-col divide-y divide-white/10">
        {stores?.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 py-3">
            <span className="flex min-w-0 items-center gap-3">
              <LauncherMark id={s.id} />
              <span className="min-w-0 text-xs text-[#888]">
                <span className="block truncate text-sm text-white">
                  {s.name}
                  {s.account ? ` · ${s.account}` : ""}
                </span>
                {s.linked ? `Linked ${s.linkedAt ? `on ${day(s.linkedAt)}` : ""} · ${s.owned} of our ${s.of} games known to be yours` : s.canLink ? `Not linked · ${s.of} games` : `Links itself when you verify your first ${s.name} game · ${s.of} games`}
              </span>
            </span>
            {s.linked ? (
              <button type="button" disabled={busy === s.id} onClick={() => void run(s.id, async () => setStores(await api<StoreLink[]>(`/stores/${s.id}`, { method: "DELETE" })))} className={`${button} outline outline-1 -outline-offset-1 outline-white/20`}>
                Unlink
              </button>
            ) : s.canLink ? (
              <button type="button" disabled={busy === s.id} onClick={() => void run(s.id, () => goToSteam(api))} className={`${button} bg-brand shadow-glow`}>
                Link
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-xs text-[#ff8a8a]">{error}</p>}
    </section>
  );
}
