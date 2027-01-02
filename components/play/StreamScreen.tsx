"use client";

import type { LaunchView } from "@/lib/api";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { Keyboard } from "../controller/Keyboard";
import { Icon } from "../ui";
import { clock, hm, useUsage } from "../useUsage";
import type { Typed } from "@/lib/controller/keyboard";
import { markOf } from "@/lib/controller/marks";
import { usePadInHands, type PadOwner } from "@/lib/controller/owner";
import { useControllerPreferences } from "@/lib/controller/preferences";
import { keyFor } from "@/lib/stream/keys";
import { plansHref, upgradeHref } from "@/lib/planGate";
import { TRIAL } from "@/lib/plans";
import { brightness, FirstPicture, LOOK } from "@/lib/stream/firstPicture";
import { notReloaded } from "@/lib/stream/launch";
import { mbps, sizeText } from "@/lib/stream/video";
import { useRigStream, type RigStatus } from "./useRigStream";
import { EndSession } from "./EndSession";
import { GameOverMark, GameWait } from "./GameWait";
import { LaunchScreen } from "./LaunchScreen";
import { BuyLink, firstField, frameStyle, mainButton, otherButton, pictureStyle, signInView, StoreAnswer, StoreBar, StoreBusy, StoreFoot, StoreNote, storeShell, storeShellUp, wholeScreen, type StoreStep } from "./StoreWindow";
import { StreamSettings } from "./StreamSettings";
import { useControllerInStream } from "./useControllerInStream";
import { useScreenHz } from "./useScreenHz";

const icon = (file: string) => `/dashboard-icons/${file}`;

type StreamScreenProps = {
  title: string;
  logo?: string;
  /** Shown until the rig sends its picture. */
  fallbackFrame: string;
  exitHref: string;
  /** Nimbus API session id (from the queue). Without it the screen runs in demo mode. */
  sessionId?: string;
  /** Opened on top of the page they pressed Play on, instead of being a page itself. */
  over?: boolean;
  /** The store they picked, until the machine says it. */
  store?: { id: string; name: string };
  /** Leaves without going to another page. */
  onLeave?: () => void;
  /** Start over with the same game, e.g. with another store account. */
  onAgain?: () => void;
};

function StatGroup({ title, rows }: { title: string; rows: { label: string; value: string; accent?: boolean }[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-bold text-white">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-3 text-xs">
          <span className="text-[#D0D0D0]">{r.label}</span>
          <span key={r.value} className={`animate-[fade-in_300ms_ease-out_both] tabular-nums ${r.accent ? "text-brand" : "text-white"}`}>
            {r.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function Tool({ label, file, onClick, active, first }: { label: string; file: string; onClick: () => void; active: boolean; first?: boolean }) {
  return (
    <button
      type="button"
      data-pad-first={first ? "" : undefined}
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex items-center gap-1 rounded px-1 py-1 text-xs transition-colors ${active ? "text-brand" : "text-white hover:text-brand"}`}
    >
      <Icon name={icon(file)} className="size-4 transition-transform duration-300 group-hover:scale-110" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

const panel = "overflow-hidden rounded-md bg-[rgba(0,12,29,0.8)] outline-2 -outline-offset-2 outline-white/40 backdrop-blur-md";

/** Watches the stream until the game itself can be seen, see FirstPicture. A new `round` starts anew. */
function useFirstPicture(videoRef: RefObject<HTMLVideoElement | null>, active: boolean, started: boolean, round: number, onSeen: () => void) {
  const now = useRef({ started, onSeen });
  useEffect(() => {
    now.current = { started, onSeen };
  });
  useEffect(() => {
    if (!active) return;
    const canvas = document.createElement("canvas");
    canvas.width = LOOK.width;
    canvas.height = LOOK.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const first = new FirstPicture();
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!ctx || !video?.videoWidth) return;
      ctx.drawImage(video, 0, 0, LOOK.width, LOOK.height);
      if (!first.look(performance.now(), brightness(ctx.getImageData(0, 0, LOOK.width, LOOK.height).data), now.current.started)) return;
      clearInterval(timer);
      now.current.onSeen();
    }, 300);
    return () => clearInterval(timer);
  }, [active, round, videoRef]);
}

const statusCopy: Record<RigStatus, { title: string; body: string } | null> = {
  demo: null,
  streaming: null,
  booting: { title: "Booting your rig", body: "Starting a GPU machine on Nimbus Cloud. This usually takes under a minute." },
  connecting: { title: "Connecting to your rig", body: "Your machine is up. Starting the video stream…" },
  reconnecting: { title: "Reconnecting", body: "Your game is still running. Hold on…" },
  failed: { title: "Couldn't start the stream", body: "Something went wrong starting your machine." },
  ended: { title: "Session ended", body: "Your rig has been shut down." },
};

/** Ended by the machine's own rules: what happened, and what it cost. */
function endCopy(reason: string | null | undefined, title: string, launch: LaunchView | null) {
  const store = launch?.launcher.name ?? "Your store";
  if (reason === "not_owned") return { title: `${store} says you don't own ${title}`, body: `The account you signed in with doesn't have ${title}. No session was started and none of your time was used.` };
  if (reason === "store_closed") return { title: `${store} was closed`, body: `You closed ${store} or signed out of it, so your session has ended.` };
  if (reason === "not_verified") return { title: `${store} didn't start ${title}`, body: `None of your time was used. Check that the account you sign in with owns ${title}, then start again.` };
  if (reason === "seat_broken") return { title: "Session stopped for safety", body: "Something other than your game was running on this machine, so we closed it. Your store account is being signed out." };
  if (reason === "seat_silent") return { title: "We lost touch with your machine", body: "The machine stopped answering, so we ended the session. Your time stopped with it." };
  return null;
}

/** Keyboard Lock (Chrome, Edge): in full screen the game also gets Esc, Alt+Tab and the Windows key. */
const lockKeyboard = () => (navigator as Navigator & { keyboard?: { lock?: () => Promise<void> } }).keyboard?.lock?.();

function saveFrame(video: HTMLVideoElement, name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d")?.drawImage(video, 0, 0);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${name} ${new Date().toLocaleString("sv-SE").replaceAll(":", ".")}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  });
}

export function StreamScreen({ title, logo, fallbackFrame, exitHref, sessionId, over = false, store: picked, onLeave, onAgain }: StreamScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  /** The menu over the game. Either it is open and has mouse, keys and controller, or the game has them: never both. */
  const [overlay, setOverlay] = useState(!sessionId);
  const [statsOpen, setStatsOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const escForGame = useRef(false);
  /** The store has said yes and the gaming session is on. Until then there is only the store's small window. */
  const [inSession, setInSession] = useState(!sessionId);
  /** The game has the page, so a click may give it the mouse. */
  const proper = useRef(inSession);
  /** While it loads, keys stay here: nobody skips a scene they can't see. */
  const loading = useRef(false);
  /** The try whose game can be seen, and the one whose launching screen has faded away. */
  const [seen, setSeen] = useState(0);
  const [faded, setFaded] = useState(0);
  /** Where the player has opened this page's own buttons with the controller, although a store or a game is on. */
  const [padMenuIn, setPadMenuIn] = useState<string | null>(null);
  /** The keyboard on the screen, and whether it has already come up by itself once. */
  const [typing, setTyping] = useState(false);
  const [offered, setOffered] = useState(false);
  /** They have clicked or typed in the store's window: from then on only they say where the cursor is. */
  const touched = useRef(false);
  const inHands = usePadInHands();
  const padPrefs = useControllerPreferences();
  const [whole, setWhole] = useState(false);
  /** The store's sign-in is loaded again: `asked` until the API answers, `coming` until the store shows it. */
  const [reload, setReload] = useState<"asked" | "coming" | null>(null);

  const showToast = useCallback((message: string) => setToast(message), []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const keepKey = (e: KeyboardEvent) => {
    if (settingsOpen || loading.current || (overlay && proper.current) || (e.ctrlKey && e.key.toLowerCase() === "i")) return true;
    // a focused button gets its own keys; clicking the picture gives them back to the game
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused !== videoRef.current) return true;
    return e.key === "Escape" && !escForGame.current;
  };
  // in the store's window the mouse stays the player's own; the game may take it
  const lockMouse = () => proper.current;
  const rig = useRigStream({ sessionId, videoRef, keepKey, lockMouse, onNotice: showToast });
  const { captured, stats, picture, soundBlocked, game, room } = rig.view;
  // a click into the game closes the menu; a mouse that comes back (Esc, another window) opens it
  const [had, setHad] = useState(captured);
  if (captured !== had) {
    setHad(captured);
    setOverlay(!captured);
  }
  const screenHz = useScreenHz();
  const playing = rig.status === "streaming";
  const usage = useUsage();
  const mine = usage?.active && usage.active.sessionId === sessionId ? usage.active : null;
  // the API ended this session because the month's hours ran out (it's no longer the active one and nothing is left)
  const outOfHours = rig.live && !!usage && !mine && usage.liveRemaining <= 0 && rig.status !== "ended" && rig.status !== "failed";
  const isTrial = usage?.kind === "trial";
  // trials always have < 30 min, so only warn in their last 2 minutes
  const warnFrom = isTrial ? 2 * 60 : 30 * 60;
  const lowWarning = mine && usage && usage.liveRemaining > 0 && usage.liveRemaining <= warnFrom ? usage.liveRemaining : null;
  const trialOver = outOfHours && usage?.lastWasTrial && usage.lastEndReason === "trial_over";
  const noGame = rig.status === "ended" && game?.state === "over";
  const sealed = rig.status === "ended" ? endCopy(rig.session?.endReason, title, rig.launch) : null;
  const seatClosed = rig.status === "ended" && (room === "exited" || rig.launch?.state === "closed");
  const card = trialOver
    ? { title: `Your ${TRIAL.minutes}-minute trial is over`, body: "Hope you enjoyed it! Get a plan for 100 gaming hours every month — founding prices for the first 2,000 members." }
    : outOfHours
      ? { title: "Monthly gaming hours used up", body: `This session ended because your ${Math.round((usage?.limitSeconds ?? 0) / 3600)} hours for this month are used. They reset on ${new Date(usage!.resetsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.` }
      : noGame
        ? { title: "We couldn't find a running game", body: `No game was running on your rig for ${Math.round((game?.allowedSeconds ?? 0) / 60)} minutes, so this session has ended.` }
        : sealed
          ? sealed
          : seatClosed
            ? { title: "Game closed", body: `${title} was closed, so your session has ended. Your launcher account is being signed out of this machine.` }
          : statusCopy[rig.status];
  const launch = rig.launch;
  const store = launch?.launcher ?? picked ?? { id: "", name: "Your store" };
  const up = !!rig.session && rig.session.status === "running";
  const yes = !!launch && (!!launch.verified || !launch.free || !!launch.started);
  // the store's yes is where the session begins: the window grows right away, and the launching screen takes over from there
  const on = !rig.live || (up && (!launch || yes));
  const asked = useRef(false);
  useEffect(() => {
    if (launch?.free && !launch.verified) asked.current = true;
  }, [launch]);
  useEffect(() => {
    if (inSession || !on) return;
    // the answer stays readable for a moment before the window grows
    const t = setTimeout(() => setInSession(true), asked.current ? 1100 : 0);
    return () => clearTimeout(t);
  }, [inSession, on]);
  // the store or the game was closed: that is the end, also in the seconds before the API has written it down
  const closed = launch?.state === "closed";
  const over_ = rig.status === "ended" || rig.status === "failed" || closed;
  // a store that asks something on the way to the game gets its window back for the answer
  const small = !inSession || (!!launch?.asks && !launch.started && !over_);
  const attempt = launch?.attempt ?? 1;
  const visible = !launch || seen === attempt;
  const launching = rig.live && !small && !visible && !over_;
  useFirstPicture(videoRef, rig.live && playing && !visible, !!launch?.started || launch?.state === "running", attempt, () => setSeen(attempt));
  useEffect(() => {
    proper.current = !small && !launching;
    loading.current = launching;
    // typing works right away, without clicking into the picture first
    if (playing && !launching) videoRef.current?.focus({ preventScroll: true });
  }, [small, launching, playing]);
  const { end } = rig;
  const leave = useCallback(async () => {
    await end();
    if (onLeave) onLeave();
    else router.push(exitHref);
  }, [end, onLeave, router, exitHref]);
  const startOver = useCallback(async () => {
    await end();
    if (onAgain) onAgain();
    else router.push(exitHref);
  }, [end, onAgain, router, exitHref]);
  const signingIn = launch?.state === "sign_in" || (launch?.state === "starting" && launch.signInKnown === false);
  const shows = playing && !!launch && launch.state !== "queued" && launch.state !== "opening";
  if (reload === "coming" && shows) setReload(null);
  // the window keeps its size through sign-in, check and answer; only a question of the store needs all of the screen
  const view = whole || launch?.asks ? wholeScreen : signInView(store.id);
  const checking = small && shows && !yes && !signingIn && !launch.asks && launch.state !== "failed";
  const [slowCheck, setSlowCheck] = useState(false);
  useEffect(() => {
    if (!checking) return;
    const t = setTimeout(() => setSlowCheck(true), 15_000);
    return () => {
      clearTimeout(t);
      setSlowCheck(false);
    };
  }, [checking]);
  const at: StoreStep = over_ ? 0 : yes ? 2 : signingIn || !shows ? 0 : 1;
  const failed = launch?.state === "failed";
  const signInLeft = game?.state === "waiting" && (!yes || launch?.asks) ? `You have ${Math.floor(game.secondsLeft / 60)}:${String(game.secondsLeft % 60).padStart(2, "0")} left. ` : "";
  const region = rig.session?.region.name ?? "—";
  const details = [picture.size && (picture.size.height === 2160 ? "4K" : `${picture.size.height}p`), picture.fps && `${picture.fps} FPS`, rig.session?.region.name].filter(Boolean).join(" · ");
  // Billed time from the API, the same clock as the header. A timer started
  // here would reset on refresh and would not match the hours being used.
  const duration = rig.launch?.free ? "Not counting yet" : mine && usage ? clock(usage.liveElapsed) : "—";
  const hoursLeft = mine && usage ? (isTrial ? `${clock(usage.liveRemaining)} trial left` : `${hm(usage.liveRemaining)} left this month`) : "—";

  const { release, capture, playSound, answerOffer } = rig;
  // whose turn it is with the controller: the store's window (as its mouse), the game, or the buttons of this page
  const phase = small ? "store" : launching ? "launch" : "game";
  const menuOpen = phase === "game" && overlay;
  const padMenu = menuOpen || (phase !== "game" && padMenuIn === phase);
  const storeAsks = small && shows && !over_ && !failed && (signingIn || !!launch?.asks || whole);
  // whoever signs in with a controller has no keyboard at hand: it comes by itself once, and stays until they close it
  // only where a name and a password are typed: a store's own sign-in, or the second one a game goes on to
  const typesHere = storeAsks && (signingIn || !!launch?.signIn);
  if (typesHere && inHands && !offered) {
    setOffered(true);
    setTyping(true);
  }
  const keys = typesHere && !padMenu && typing;
  const padFor: PadOwner = keys ? "keys" : padMenu || settingsOpen || card ? (storeAsks && !padMenu && !settingsOpen ? "store" : "web") : storeAsks ? "store" : playing && phase === "game" && !over_ ? "game" : "web";
  const openMenu = useCallback(
    (open: boolean) => {
      if (phase !== "game") return setPadMenuIn(open ? phase : null);
      if (open) release();
      else videoRef.current?.focus({ preventScroll: true });
      setOverlay(open);
    },
    [phase, release],
  );
  /** Out of the menu, with the mouse in the game again. */
  const playOn = useCallback(() => {
    openMenu(false);
    playSound();
    capture();
  }, [openMenu, playSound, capture]);
  const openKeys = useCallback(() => typesHere && setTyping(true), [typesHere]);
  const { hand } = rig;
  // Epic opens without a cursor in its field: what is typed then goes nowhere. So the first click is done for them
  const start = firstField(store.id);
  useEffect(() => {
    if (!keys || !signingIn || !start || reload || touched.current) return;
    const timer = setTimeout(() => {
      touched.current = true;
      hand.point(start.x, start.y);
      hand.press(true);
      hand.press(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [keys, signingIn, start, reload, hand]);
  /** "Please refresh the page", says the store, and there is no browser around it to do that with. */
  const reloadStore = async () => {
    if (reload === "asked") return;
    setReload("asked");
    const no = await rig.reloadStore();
    if (no) {
      setReload(null);
      return showToast(notReloaded(no, store.name));
    }
    // as at the start: the cursor is in no field, and for a controller the keyboard comes by itself
    touched.current = false;
    setOffered(false);
    setPadMenuIn(null); // from the bar's buttons back into the store
    setReload("coming");
  };
  const padHand = useMemo(
    () => ({
      ...hand,
      press: (down: boolean) => {
        touched.current = true;
        hand.press(down);
      },
    }),
    [hand],
  );
  useControllerInStream({ mode: padFor, view, hand: padHand, menu: padMenu, onMenu: openMenu, onKeys: openKeys });
  /** Straight into the store's own field on the machine, key by key like a real keyboard. Nothing of it stays here. */
  const typeThere = useCallback(
    (t: Typed) => {
      if ("text" in t) {
        for (const letter of t.text) {
          const key = keyFor(letter);
          if (key) hand.tap(key.code, key.shift);
        }
      } else if (t.does === "close") setTyping(false);
      else hand.tap({ erase: "Backspace", next: "Tab", previous: "Tab", enter: "Enter" }[t.does], t.does === "previous");
    },
    [hand],
  );
  const told = useRef({ mouse: false, pad: false });
  useEffect(() => {
    const by = captured ? "mouse" : inHands ? "pad" : null;
    if (padFor !== "game" || !by || told.current[by]) return;
    told.current[by] = true;
    showToast(by === "mouse" ? "Press Ctrl+I for the session menu" : `Hold ${{ xbox: "View and Menu", playstation: "Create and Options", nintendo: "− and +" }[inHands!]} on your controller for the session menu`);
  }, [padFor, captured, inHands, showToast]);
  const answer = (yes: boolean) => {
    answerOffer(yes);
    videoRef.current?.focus();
  };
  const openSettings = () => {
    release();
    setSettingsOpen(true);
  };
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.getElementById("stream-root")?.requestFullscreen();
        await lockKeyboard()?.then(() => (escForGame.current = true));
      }
    } catch {
      // a controller's button isn't a click for browsers
      showToast(navigator.userActivation?.isActive === false ? "Browsers only open full screen after a click or a key press" : "This browser doesn't allow full screen here");
    }
  }, [showToast]);

  useEffect(() => {
    const onChange = () => {
      setFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) escForGame.current = false;
    };
    const onKey = (e: KeyboardEvent) => {
      // whatever lies over the menu closes first
      if (e.key === "Escape" && menuOpen && playing && !settingsOpen) return openMenu(false);
      if (!e.ctrlKey || e.shiftKey || e.key.toLowerCase() !== "i") return;
      e.preventDefault();
      if (e.repeat || phase !== "game" || settingsOpen) return;
      if (menuOpen) playOn();
      else openMenu(true);
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, playing, settingsOpen, phase, openMenu, playOn]);

  const screenshot = useCallback(() => {
    const video = videoRef.current;
    if (!video?.videoWidth) return showToast("There's no picture to save yet");
    saveFrame(video, title);
    setFlash(true);
    setTimeout(() => setFlash(false), 350);
    showToast("Screenshot saved to your downloads");
  }, [showToast, title]);

  return (
    <div id="stream-root" data-pad-window className={`overflow-hidden text-white select-none ${over ? "fixed inset-0 z-[80]" : "relative h-svh w-full"} ${over && small ? "bg-black/75 backdrop-blur-sm" : "bg-black"}`} {...(small && { role: "dialog", "aria-modal": true, "aria-labelledby": "store-window" })}>
      {!(over && small) && <Image src={fallbackFrame} alt="" fill priority sizes="100vw" className={small ? "object-cover opacity-20 blur-xl" : "object-cover"} />}
      {/* the same picture all the way: first through the store's small window, then as the whole page */}
      <div className={small ? (keys ? storeShellUp : storeShell) : "absolute inset-0"}>
        {small && <StoreBar launcher={launch?.asks && yes && launch.needs[0] ? { ...store, name: `${store.name} → ${launch.needs[0]}` } : store} whole={whole} onWhole={shows && !over_ ? () => setWhole((w) => !w) : undefined} keys={keys} onKeys={typesHere ? () => setTyping(!keys) : undefined} reloading={reload === "asked"} onReload={!over_ && (launch?.canReload || reload === "asked") ? () => void reloadStore() : undefined} onClose={leave} />}
        <div className={small ? `relative mx-auto max-w-full overflow-hidden bg-black transition-[width] duration-500 ${over_ ? "hidden" : ""}` : "absolute inset-0"} style={small ? frameStyle(view) : undefined}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            tabIndex={0}
            onPointerDown={() => {
              touched.current = true;
              rig.playSound();
            }}
            style={small ? pictureStyle(view) : undefined}
            className={`absolute bg-black outline-none transition-opacity duration-700 ${small ? "cursor-none" : "inset-0 size-full object-contain"} ${playing && (!small || shows) ? "opacity-100" : "pointer-events-none opacity-0"}`}
            aria-label={small ? `${store.name} sign-in` : `${title} game stream`}
          />
          {small &&
            (yes && launch && !failed && !launch.asks ? (
              <StoreNote done>
                <p className="text-base">You own {title}</p>
                <p className="mt-1 text-xs text-[#9BA6B5]">Your session is opening…</p>
              </StoreNote>
            ) : reload || !shows || !launch ? (
              <StoreNote>
                <p>{rig.status === "reconnecting" ? "Reconnecting…" : `Opening ${store.name}${reload ? " again" : ""}`}</p>
                <p className="mt-1 text-xs text-[#9BA6B5]">Just a moment…</p>
              </StoreNote>
            ) : launch.state === "failed" ? (
              <div className="absolute inset-0 flex items-center justify-center overflow-auto bg-[#000C1D]">
                <StoreAnswer title={yes ? `${title} hasn't started yet` : `${store.name} hasn't confirmed ${title}`} body={launch.message}>
                  {launch.canRetry && <button type="button" onClick={rig.relaunch} className={mainButton}>Try again</button>}
                  {!yes && launch.storeUrl && <BuyLink title={title} store={store.name} url={launch.storeUrl} />}
                </StoreAnswer>
              </div>
            ) : checking && !whole ? (
              <StoreNote>
                <p>
                  {store.name} is checking that you own {title}
                </p>
                <p className="mt-1 text-xs text-[#9BA6B5]">{slowCheck ? "Taking long? The store may be asking something: open the whole screen with the button at the top." : "Just a moment…"}</p>
              </StoreNote>
            ) : null)}
        </div>
        {small && over_ && (
          rig.session?.endReason === "not_owned" || rig.session?.endReason === "not_verified" ? (
            <StoreAnswer tone="no" title={sealed?.title ?? ""} body={sealed?.body ?? ""}>
              {launch?.storeUrl && <BuyLink title={title} store={store.name} url={launch.storeUrl} />}
              <button type="button" onClick={startOver} className={otherButton}>{rig.session.endReason === "not_owned" ? "I own it on another account" : "Try again"}</button>
            </StoreAnswer>
          ) : rig.status === "ended" && !closed && !rig.session?.endReason && rig.session?.status !== "ended" ? (
            <StoreBusy title="Closing" />
          ) : (
            <StoreAnswer title={closed ? `${store.name} was closed` : (card?.title ?? "The window was closed")} body={[closed ? `You closed ${store.name} or signed out of it, so this session has ended.` : noGame ? `${title} didn't start before the timer expired. Sign in early and check ${store.name} for any prompts.` : card?.body, "None of your gaming time was used."].filter(Boolean).join(" ")}>
              <button type="button" onClick={startOver} className={mainButton}>Try again</button>
            </StoreAnswer>
          )
        )}
        {small && <StoreFoot at={at} note={`${launch?.message && !over_ && !failed && (!yes || launch.asks) ? `${launch.message} ` : ""}${over_ ? "" : `None of your gaming time is used yet. ${signInLeft}`}You type into ${store.name}'s own app. We don't save your ID or password.${inHands && storeAsks ? ` With your controller: the left stick moves the pointer, ${markOf(inHands, "a", padPrefs.swapFace).said} clicks, ${markOf(inHands, "y", padPrefs.swapFace).said} opens the keyboard, ${markOf(inHands, "menu").said} reaches this window's own buttons.` : ""}`} />}
      </div>
      {rig.live && launch && !small && !over_ && faded !== attempt && (
        <LaunchScreen
          key={attempt}
          title={title}
          logo={logo}
          art={fallbackFrame}
          launch={launch}
          details={details}
          leaving={visible}
          onGone={() => setFaded(attempt)}
          onRetry={rig.relaunch}
          onEnd={leave}
          onShow={() => setSeen(attempt)}
          fullscreen={fullscreen}
          onFullscreen={toggleFullscreen}
        />
      )}
      {(room === "starting" || room === "launcher") && !card && !small && !launching && (
        <div role="status" className="absolute top-[72px] left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-xs text-white outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur">
          {room === "starting" ? "Opening your session" : "Launcher is open. Sign in, then start the game."}
        </div>
      )}
      {lowWarning !== null && !card && !small && !launching && (
        <div role="status" className="absolute top-[72px] left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-xs text-[#facc15] outline outline-1 -outline-offset-1 outline-[#facc15]/40 backdrop-blur">
          {isTrial
            ? `${clock(lowWarning)} of your trial left — the session ends automatically`
            : `${lowWarning <= 5 * 60 ? "Less than 5 minutes" : lowWarning <= 10 * 60 ? "Less than 10 minutes" : "Less than 30 minutes"} of gaming time left this month — save your game`}
        </div>
      )}
      {card && !small && !(launching && (rig.status === "booting" || rig.status === "connecting")) && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[380px] animate-[preview-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-md bg-white/[0.04] p-6 text-center outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-xl">
            {(rig.status === "booting" || rig.status === "connecting" || rig.status === "reconnecting") && (
              <span className="mx-auto mb-4 block size-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            )}
            {noGame && <GameOverMark />}
            <h2 className="text-lg text-white">{card.title}</h2>
            <p className="mt-1.5 text-sm text-[#D0D0D0]">{card.body}</p>
            {rig.detail && <p className="mt-2 font-mono text-[11px] break-all text-[#888]">{rig.detail}</p>}
            {rig.session?.vmName && <p className="mt-1 text-[11px] text-[#888]">Rig: {rig.session.vmName} · {rig.session.region.name}</p>}
            {rig.status === "failed" && rig.session?.status === "running" && (
              <button type="button" onClick={() => window.location.reload()} className="mt-4 h-8 w-full rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                Try again
              </button>
            )}
            {trialOver && (
              <a href="/waitlist" className="mt-4 flex h-9 w-full items-center justify-center rounded-md bg-brand text-xs font-bold text-white shadow-glow">
                See plans — from ₹4,719/year
              </a>
            )}
            {seatClosed && !sealed && onAgain && (
              <button type="button" onClick={startOver} className={`${mainButton} mt-4 w-full`}>
                Play again
              </button>
            )}
            <button type="button" onClick={leave} className="mt-4 h-8 w-full rounded-md bg-[#ED0C0C] text-xs font-bold text-white">
              {trialOver ? "Back to Nimbus" : rig.status === "ended" || outOfHours ? "Back to game" : "Leave & shut down rig"}
            </button>
          </div>
        </div>
      )}
      {/* while the menu is open the game gets nothing: a click next to the buttons goes back to it */}
      <div aria-hidden onClick={playOn} className={`absolute inset-0 bg-black/35 transition-opacity duration-300 ${menuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div aria-hidden className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-300 ${flash ? "opacity-70" : "opacity-0"}`} />

      <div inert={!menuOpen} className={`transition-opacity duration-300 ${small || launching ? "hidden" : overlay ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <header className="absolute inset-x-0 top-0 flex h-[60px] items-center justify-between gap-3 bg-[linear-gradient(90deg,rgba(0,0,0,0.8)_0%,rgba(14,14,14,0.8)_100%)] px-4 backdrop-blur-sm sm:px-[21px] animate-[fade-in_500ms_ease-out_both]">
          <Link
            href={exitHref}
            onClick={(e) => {
              // the name of the site isn't a button to end a game with: that has its own, and asks first
              if (rig.live) e.preventDefault();
            }}
            className="flex items-center gap-[7px]"
            title="Nimbus"
          >
            <Image src="/dasboard-images/nimbus-n.png" alt="" width={26} height={26} className="size-[26px] object-contain" />
            <span className="text-[17px] font-bold tracking-[0.35em] text-white">NIMBUS</span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-6">
            {rig.live && <EndSession title={title} onEnd={leave} onAsk={release} sure={!!launch?.free} />}
            {logo ? <Image src={logo} alt={title} width={110} height={43} className="hidden h-[43px] w-auto object-contain sm:block" /> : <span className="hidden text-sm sm:block">{title}</span>}
            {mine && usage && (
              <span
                title="Connected time this session · gaming hours left this month"
                className={`flex h-8 items-center gap-2 rounded-md px-3.5 text-xs tabular-nums outline outline-1 -outline-offset-1 ${lowWarning ? "bg-[#facc15]/10 text-[#facc15] outline-[#facc15]/40" : "bg-white/[0.03] outline-white/10"}`}
              >
                <span className="font-mono">{rig.launch?.free ? "Not counting yet" : clock(usage.liveElapsed)}</span>
                <span className="text-[#888]">·</span>
                <span>{isTrial ? `Trial · ${clock(usage.liveRemaining).slice(3)} left` : `${hm(usage.liveRemaining)} left`}</span>
              </span>
            )}
            {(picture.fps || stats) && (
              <span className="hidden h-8 items-center rounded-md bg-white/[0.03] px-3.5 text-xs tabular-nums outline outline-1 -outline-offset-1 outline-white/10 sm:flex">
                <span className="mr-2 size-1.5 animate-pulse rounded-full bg-brand" />
                {stats?.pingMs ?? "—"} ms · {stats?.fps ?? "—"} FPS ·{" "}
                {picture.size ? (picture.size.height === 2160 ? "4K" : `${picture.size.height}P`) : stats?.height === 2160 ? "4K" : `${stats?.height ?? "—"}P`}
              </span>
            )}
            <button
              type="button"
              onClick={() => setStatsOpen((s) => !s)}
              aria-label={statsOpen ? "Hide the stream's numbers" : "Show the stream's numbers"}
              title={statsOpen ? "Hide the stream's numbers" : "Show the stream's numbers"}
              aria-pressed={statsOpen}
              className={`flex size-[34px] items-center justify-center rounded-full bg-white/10 outline outline-1 -outline-offset-1 outline-[rgba(64,64,64,0.5)] backdrop-blur transition-colors duration-300 hover:text-white ${statsOpen ? "text-brand" : "text-[#888]"}`}
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                <path d="M3 13V8.5M8 13V3M13 13V6" />
              </svg>
            </button>
          </div>
        </header>

        {statsOpen && (
          <aside className={`absolute top-[93px] right-4 w-[266px] animate-[slide-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] px-6 pt-8 pb-6 sm:right-[21px] ${panel}`}>
            <span aria-hidden className="pointer-events-none absolute -top-32 -right-40 h-[300px] w-[380px] rotate-[156deg] rounded-full bg-[linear-gradient(135deg,rgba(22,163,74,0.8)_25%,rgba(17,78,53,0.8)_93%)] opacity-60 blur-[44px]" />
            <div className="relative flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16.6px] font-medium">Performance</h2>
                <button
                  type="button"
                  onClick={() => setStatsOpen(false)}
                  aria-label="Close performance panel"
                  className="flex size-[19px] items-center justify-center rounded-full bg-[#ED0C0C] transition-transform duration-300 hover:rotate-90"
                >
                  <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
                    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <div className="h-px bg-white/[0.06]" />
              <div className="flex flex-col gap-3 px-1.5 [&>hr]:border-white/[0.06]">
                <StatGroup
                  title="On the rig"
                  rows={[
                    { label: "Resolution", value: picture.size ? sizeText(picture.size) : "—" },
                    { label: "Target FPS", value: picture.fps ? `${picture.fps} FPS` : "—" },
                    { label: "Display", value: picture.displayHz ? `${picture.displayHz} Hz` : "—" },
                    { label: "Bitrate setting", value: picture.bitrate ? (picture.bitrate.selectedKbps ? mbps(picture.bitrate.selectedKbps) : "Auto") : "—" },
                    { label: "Active cap", value: picture.bitrate?.limitKbps ? mbps(picture.bitrate.limitKbps) : "—" },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Arriving"
                  rows={[
                    { label: "Picture", value: stats?.width ? sizeText(stats) : "—" },
                    { label: "Decoded FPS", value: stats ? `${stats.fps}` : "—" },
                    { label: "Your screen", value: screenHz ? `${screenHz} Hz` : "—" },
                    { label: "Receiving", value: stats ? mbps(stats.bitrateKbps) : "—" },
                    { label: "Codec", value: stats?.codec || "—" },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Network"
                  rows={[
                    { label: "Ping", value: stats ? `${stats.pingMs} ms` : "—" },
                    { label: "Packet Loss", value: stats ? `${stats.lossPct.toFixed(1)}%` : "—", accent: !!stats && stats.lossPct < 0.5 },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Server"
                  rows={[
                    { label: "Region", value: region },
                    { label: "Rig", value: rig.session?.vmName ?? "—" },
                  ]}
                />
                <hr />
                <StatGroup
                  title="Session"
                  rows={[
                    { label: "Game", value: title.length > 18 ? `${title.slice(0, 17)}…` : title },
                    { label: "Room", value: room === "starting" ? "Preparing" : room === "launcher" ? "Launcher open" : room === "playing" ? "In game" : room === "exited" ? "Game closed" : "—" },
                    { label: "Session time", value: duration },
                    { label: "Time left", value: hoursLeft },
                  ]}
                />
              </div>
            </div>
          </aside>
        )}

        {/* with a controller in their hands the bar with its buttons is here instead */}
        {playing && !inHands && (
          <button type="button" tabIndex={-1} onClick={playOn} className={`absolute right-4 bottom-[86px] w-[266px] animate-[fade-in_500ms_ease-out_300ms_both] p-3 text-left sm:right-[21px] sm:bottom-[31px] ${panel}`}>
            <span className="block text-xs font-medium">Back to the game</span>
            <span className="mt-1.5 block text-xs text-[#D0D0D0]">
              Click the picture or press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-display">Ctrl+I</kbd>
            </span>
          </button>
        )}

        <nav className="absolute bottom-[31px] left-1/2 flex h-[46px] w-[min(510px,calc(100%-32px))] -translate-x-1/2 animate-[fade-in_500ms_ease-out_150ms_both] items-center justify-between overflow-hidden rounded-md bg-white/[0.03] px-3.5 outline outline-1 -outline-offset-1 outline-white/10 backdrop-blur-md">
          <span aria-hidden className="pointer-events-none absolute -left-5 top-3 h-[182px] w-[472px] rounded-full bg-brand/20 blur-[100px]" />
          <Tool label={fullscreen ? "Exit Full Screen" : "Full Screen"} file="frame.png" onClick={toggleFullscreen} active={fullscreen} first />
          <span aria-hidden className="h-6 w-px bg-white/30" />
          <Tool label="Screenshots" file="camera.png" onClick={screenshot} active={false} />
          <span aria-hidden className="h-6 w-px bg-white/30" />
          <Tool label="Settings" file="settings.png" onClick={openSettings} active={settingsOpen} />
          {rig.live && (
            <>
              <span aria-hidden className="h-6 w-px bg-white/30" />
              <EndSession title={title} onEnd={leave} onAsk={release} sure={!!launch?.free} label="End" className="h-7 px-2.5 text-xs" />
            </>
          )}
        </nav>
      </div>

      {playing && !small && visible && (game || rig.launch) && <GameWait title={title} game={game} launch={rig.launch} onRetry={rig.relaunch} small={!menuOpen} />}

      {playing && !overlay && !launching && statsOpen && stats && (
        <p className="pointer-events-none absolute top-3 right-4 z-10 rounded bg-black/60 px-2 py-1 font-mono text-[11px] text-white tabular-nums">
          <span className={picture.fps && stats.fps < picture.fps * 0.9 ? "text-[#facc15]" : "text-brand"}>{stats.fps} FPS</span> · {stats.pingMs} ms
        </p>
      )}

      {playing && !captured && !menuOpen && !small && !launching && !over_ && (
        <button type="button" tabIndex={-1} onClick={() => openMenu(true)} className={`absolute top-3 left-1/2 z-10 flex h-8 -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3.5 text-xs text-white outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur transition-colors hover:bg-black/80 hover:text-brand ${inHands ? "hidden" : ""}`}>
          Menu
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-display text-[10px] pointer-coarse:hidden">Ctrl+I</kbd>
        </button>
      )}

      {/* a controller plays without a click; only the sound may need one */}
      {playing && !captured && !menuOpen && !small && !launching && (soundBlocked || !inHands) && (
        <p className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-black/70 px-4 py-2 text-xs outline outline-1 -outline-offset-1 outline-white/20 backdrop-blur">
          {soundBlocked ? "Click to play with sound" : "Click to play with mouse and keyboard"}
        </p>
      )}

      {keys && <Keyboard title={`Goes straight into the ${launch?.asks && launch.needs[0] ? launch.needs[0] : store.name} window. We don't see or keep it.`} enter="Enter" fields family={inHands} swap={padPrefs.swapFace} onType={typeThere} />}

      {settingsOpen && <StreamSettings picture={picture} region={region} screenHz={screenHz} locked={!!rig.session?.pictureLocked} plans={(isTrial ? plansHref : upgradeHref)("performance")} onPick={rig.setPicture} onClose={closeSettings} />}

      {playing && !small && !launching && rig.view.offer && (
        <div role="alertdialog" aria-label="Smaller picture" className="absolute bottom-[96px] left-1/2 z-20 flex w-[min(400px,calc(100%-32px))] -translate-x-1/2 animate-[fade-in_300ms_ease-out_both] flex-col gap-3 rounded-md bg-[rgba(0,12,29,0.92)] p-4 outline outline-1 -outline-offset-1 outline-white/25 backdrop-blur-md">
          <p className="text-sm">Your device can&apos;t keep up with this picture</p>
          <p className="text-xs text-[#D0D0D0]">A smaller one ({sizeText(rig.view.offer)}) will look smoother. You can change it back in Settings.{captured && " Press Esc for your mouse."}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => answer(true)} className={`${mainButton} flex-1`}>Make it smoother</button>
            <button type="button" onClick={() => answer(false)} className={`${otherButton} flex-1`}>Keep it</button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="absolute top-20 left-1/2 -translate-x-1/2 animate-[fade-in_300ms_ease-out_both] rounded-md bg-[rgba(0,12,29,0.9)] px-4 py-2 text-xs outline outline-1 -outline-offset-1 outline-white/30">
          {toast}
        </div>
      )}
    </div>
  );
}
