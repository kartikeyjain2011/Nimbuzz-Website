"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, useApi, type Ownership } from "@/lib/api";
import { openSteam } from "@/lib/steamLink";
import { BuyLink, mainButton, otherButton, StoreAnswer, StoreBusy } from "../play/StoreWindow";

type Props = {
  slug: string;
  title: string;
  launcher: { id: string; name: string };
  /** ask the store again, whatever it said before */
  again?: boolean;
  onYes: () => void;
};

/**
 * Before a machine is started: does the player own the game with this launcher? A store that answers on the web says so here;
 * the others are asked in their own window right after.
 */
export function OwnershipStep({ slug, title, launcher, again = false, onYes }: Props) {
  const api = useApi();
  const [o, setO] = useState<Ownership | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const yes = useRef(onYes);
  useEffect(() => {
    yes.current = onYes;
  });

  const check = useCallback(
    (afresh: boolean) =>
      api<Ownership>(`/stores/ownership?${new URLSearchParams({ game: slug, launcher: launcher.id, ...(afresh && { again: "1" }) })}`)
        .then((r) => {
          setError(null);
          setO(r);
        })
        .catch((e: unknown) => setError(e instanceof ApiError && e.status === 401 ? "Sign in to Nimbuz first." : "We couldn't check right now. Please try again.")),
    [api, slug, launcher.id],
  );
  useEffect(() => void check(again), [check, again]);

  // nothing to decide: a clear yes, or the store is asked in its window
  const sure = o?.state === "owned" || o?.state === "free";
  const on = sure || o?.state === "store_checks";
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => yes.current(), sure ? 1100 : 0);
    return () => clearTimeout(t);
  }, [on, sure]);

  const doing = async (what: () => Promise<unknown>) => {
    setBusy(true);
    await what().catch((e: Error) => setError(e.message));
    setBusy(false);
  };
  const recheck = () => doing(() => check(true));
  const [atSteam, setAtSteam] = useState(false);
  const deaf = useRef(() => {});
  useEffect(() => () => deaf.current(), []);
  const link = () =>
    doing(async () => {
      deaf.current();
      deaf.current = await openSteam(api, () => void check(true));
      setAtSteam(true);
    });

  if (!o && error)
    return (
      <StoreAnswer title="Couldn't check" body={error}>
        <button type="button" onClick={() => void check(again)} className={mainButton}>Try again</button>
      </StoreAnswer>
    );
  if (!o || on) return <StoreBusy title={sure ? (o?.state === "free" ? `${title} is free to play` : `You own ${title}`) : `Opening ${launcher.name}`} body={sure ? o?.message : "Nothing has been started yet."} />;

  const recheckButton = <button type="button" onClick={() => void recheck()} disabled={busy} className={otherButton}>{busy ? "Checking…" : "Check again"}</button>;
  const other = launcher.id === "steam" && o.account && <button type="button" onClick={() => void link()} disabled={busy} className={otherButton}>Use another Steam account</button>;
  const note = error && <p role="alert" className="text-xs text-[#ff8a8a]">{error}</p>;

  if (o.state === "link")
    return (
      <StoreAnswer title="Sign in with Steam" body={atSteam ? "Waiting for Steam. This goes on by itself once you've signed in there." : `Steam's own page opens in a small window. It tells us whether you own ${title}. We never see your password.`}>
        <button type="button" onClick={() => void link()} disabled={busy} className={mainButton}>{atSteam ? "Open Steam's page again" : "Sign in with Steam"}</button>
        {atSteam && recheckButton}
        {note}
      </StoreAnswer>
    );
  if (o.state === "not_owned")
    return (
      <StoreAnswer tone="no" title={`You don't own ${title} yet`} body={o.message}>
        {o.storeUrl && <BuyLink title={title} store={launcher.name} url={o.storeUrl} />}
        {recheckButton}
        {other}
        {note}
      </StoreAnswer>
    );
  if (o.state === "private")
    return (
      <StoreAnswer title="We can't see your Steam games" body={o.message}>
        <a href="https://steamcommunity.com/my/edit/settings" target="_blank" rel="noreferrer" className={mainButton}>Open Steam privacy</a>
        {recheckButton}
        {other}
        {note}
      </StoreAnswer>
    );
  return (
    <StoreAnswer title={`${launcher.name} isn't answering`} body={o.message}>
      {recheckButton}
      {note}
    </StoreAnswer>
  );
}
