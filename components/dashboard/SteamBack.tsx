"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/api";
import { comeBack, finishSteam, smallWindowDone } from "@/lib/steamLink";

/** Steam sends the player back here. The API asks Steam whether that is true before anything is linked. `settings`: where their linked stores are. */
export function SteamBack({ settings }: { settings: string }) {
  const api = useApi();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [small, setSmall] = useState(false);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    finishSteam(api, location.search)
      .then(() => (smallWindowDone() ? setSmall(true) : router.replace(comeBack(settings))))
      .catch((e: Error) => setError(e.message));
  }, [api, router, settings]);
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center" role="status">
      {error ? (
        <>
          <h1 className="text-xl text-white">Steam wasn&apos;t linked</h1>
          <p className="max-w-sm text-sm text-[#D0D0D0]">{error}</p>
          <Link href={settings} className="flex h-8 items-center rounded-md bg-brand px-4 text-xs font-bold text-white shadow-glow">Back to settings</Link>
        </>
      ) : small ? (
        <>
          <h1 className="text-xl text-white">Steam is linked</h1>
          <p className="max-w-sm text-sm text-[#D0D0D0]">You can close this window and go back to your game.</p>
        </>
      ) : (
        <>
          <span className="size-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          <h1 className="text-xl text-white">Linking your Steam account</h1>
        </>
      )}
    </div>
  );
}
