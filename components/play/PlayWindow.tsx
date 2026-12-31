"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApi } from "@/lib/api";
import { OwnershipStep } from "../dashboard/OwnershipStep";
import { StreamScreen } from "./StreamScreen";
import { BuyLink, mainButton, otherButton, StoreAnswer, StoreBar, StoreBusy, StoreFoot, storeShell } from "./StoreWindow";
import { useLiveQueue } from "./useLiveQueue";
import { useRegion } from "./useServers";

type Store = { id: string; name: string };
type Game = { slug: string; title: string; logo?: string; backdrop: string };
type Props = { game: Game; store: Store; onClose: () => void };

const free = "None of your gaming time is used until the game starts.";

/** In line for a machine, and on it as soon as there is one. */
function InLine({ game, store, region, onSession, onAgain, leaveWith }: { game: Game; store: Store; region: string; onSession: (id: string) => void; onAgain: () => void; leaveWith: (leave: () => Promise<void>) => void }) {
  const api = useApi();
  const { entry, error, starting, start, leave } = useLiveQueue({ slug: game.slug, region, launcher: store.id, streamHref: `/play/${game.slug}/stream`, onSession });
  useEffect(() => leaveWith(leave), [leave, leaveWith]);

  // a machine isn't taken for a page nobody looks at: it starts once they are back
  const ready = entry?.status === "ready";
  const asked = useRef(false);
  const told = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const go = () => {
      if (document.hidden || asked.current) return;
      asked.current = true;
      void start();
    };
    if (document.hidden && !told.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
      told.current = true;
      new Notification("Nimbus", { body: `Your machine for ${game.title} is ready` });
    }
    go();
    document.addEventListener("visibilitychange", go);
    return () => document.removeEventListener("visibilitychange", go);
  }, [ready, start, game.title]);

  const [ending, setEnding] = useState(false);
  const endOther = async (id: string) => {
    setEnding(true);
    await api(`/sessions/${id}/end`, { method: "POST" }).catch(() => {});
    onAgain();
  };

  if (error) {
    const plan = error.code === "NO_PLAN" || error.code === "UPGRADE_REQUIRED";
    const titles: Record<string, string> = {
      NO_PLAN: "A plan is needed to play",
      UPGRADE_REQUIRED: "A bigger plan is needed",
      HOURS_EXHAUSTED: "You're out of gaming hours this month",
      GAME_NOT_READY: "This game isn't ready to play",
      ALREADY_PLAYING: "You're already playing",
      NOT_OWNED: `You don't own ${game.title} yet`,
      TOO_MANY_TRIES: "Take a short break",
    };
    return (
      <StoreAnswer tone={error.code === "NOT_OWNED" ? "no" : "calm"} title={titles[error.code ?? ""] ?? "That didn't work"} body={error.message}>
        {plan && <Link href={`/dashboard/subscription?plan=${error.requiredPlan ?? "standard"}&game=${encodeURIComponent(game.title)}`} className={mainButton}>See plans</Link>}
        {error.code === "ALREADY_PLAYING" && error.session && <Link href={`/play/${error.session.game.slug}/stream?session=${error.session.id}`} className={mainButton}>Go to {error.session.game.title}</Link>}
        {error.code === "ALREADY_PLAYING" && error.session && <button type="button" disabled={ending} onClick={() => void endOther(error.session!.id)} className={otherButton}>{ending ? "Ending it…" : `End it and open ${game.title}`}</button>}
        {error.code === "NOT_OWNED" && error.storeUrl && <BuyLink title={game.title} store={store.name} url={error.storeUrl} />}
        {!plan && error.code !== "ALREADY_PLAYING" && <button type="button" onClick={onAgain} className={otherButton}>Try again</button>}
      </StoreAnswer>
    );
  }
  if (entry?.status === "expired" || entry?.status === "cancelled")
    return (
      <StoreAnswer title="Your place in line ran out" body="A machine was free, but nobody was here to use it.">
        <button type="button" onClick={onAgain} className={mainButton}>Get in line again</button>
      </StoreAnswer>
    );
  if (entry?.status === "waiting" && !starting) {
    const wait = entry.etaMinutes ? `About ${entry.etaMinutes} ${entry.etaMinutes === 1 ? "minute" : "minutes"}. ` : "";
    const busy = entry.waitReason === "game_busy";
    return (
      <StoreBusy
        title={busy ? `Someone is playing ${game.title}` : `You're number ${entry.position} in line`}
        body={`${busy ? `You're number ${entry.position} in line and get in when they close it. ` : ""}${wait}Keep this page open: ${store.name} opens here by itself.`}
      >
        <button type="button" onClick={async () => { if (typeof Notification !== "undefined") await Notification.requestPermission(); }} className={otherButton}>Tell me when it&apos;s my turn</button>
      </StoreBusy>
    );
  }
  if (entry?.instant) return <StoreBusy title={`Launching ${game.title}`} body={`${store.name} opens first. Your gaming session starts after it says yes.`} />;
  return <StoreBusy title={`Opening ${store.name}`} body="Only the store's window opens now. Your gaming session starts after it says yes." />;
}

/**
 * Everything between "Play" and the game, in one small window on the page they are on: is it theirs, in line if it has to be,
 * the store's own sign-in, its answer. Only after a yes does the same window grow into the gaming session.
 */
export function PlayWindow({ game, store, onClose }: Props) {
  const api = useApi();
  const region = useRegion();
  const [run, setRun] = useState(0);
  const [owns, setOwns] = useState(false);
  const [session, setSession] = useState<string | null>(null);
  const leaveLine = useRef<() => Promise<void>>(async () => {});
  const gone = useRef(false);
  const from = useRef("");

  useEffect(() => {
    gone.current = false;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      gone.current = true;
      document.body.style.overflow = before;
    };
  }, []);

  const started = useCallback(
    (id: string) => {
      // closed while the machine was being given: it goes straight back
      if (gone.current) return void api(`/sessions/${id}/end`, { method: "POST" }).catch(() => {});
      // reloading the page then brings them back to this session instead of losing it
      from.current ||= location.pathname + location.search + location.hash;
      window.history.replaceState(null, "", `/play/${game.slug}/stream?session=${id}`);
      leaveLine.current = async () => {}; // the place in line has become this session
      setSession(id);
    },
    [api, game.slug],
  );
  const home = useCallback(() => {
    if (from.current) window.history.replaceState(null, "", from.current);
    from.current = "";
  }, []);
  const close = useCallback(() => {
    void leaveLine.current();
    home();
    onClose();
  }, [home, onClose]);
  const again = useCallback(() => {
    home();
    setSession(null);
    setOwns(false);
    setRun((n) => n + 1);
  }, [home]);
  const keepLeave = useCallback((leave: () => Promise<void>) => {
    leaveLine.current = leave;
  }, []);

  return createPortal(
    session ? (
      <StreamScreen key={session} over title={game.title} logo={game.logo} fallbackFrame={game.backdrop} exitHref={`/dashboard/games/${game.slug}`} sessionId={session} store={store} onLeave={close} onAgain={again} />
    ) : (
      <div role="dialog" aria-modal="true" aria-labelledby="store-window" className="fixed inset-0 z-[80] animate-[fade-in_250ms_ease-out_both] bg-black/75 backdrop-blur-sm">
        <div className={storeShell}>
          <StoreBar launcher={store} onClose={close} />
          {!owns ? (
            <OwnershipStep key={`owns-${run}`} slug={game.slug} title={game.title} launcher={store} again={run > 0} onYes={() => setOwns(true)} />
          ) : region ? (
            <InLine key={`line-${run}`} game={game} store={store} region={region} onSession={started} onAgain={again} leaveWith={keepLeave} />
          ) : (
            <StoreBusy title={`Opening ${store.name}`} />
          )}
          <StoreFoot at={0} note={free} />
        </div>
      </div>
    ),
    document.body,
  );
}
