import type { LaunchView } from "../api";

export type LaunchStep = { label: string; state: "done" | "now" | "ask" | "later" | "failed" };

const order: LaunchView["state"][] = ["opening", "sign_in", "starting", "running"];

/** The launcher is open and may be asking for a sign-in, but doesn't tell us. */
export const maySignIn = (l: LaunchView) => l.state === "starting" && l.signInKnown === false;

/** Why the store's sign-in wasn't loaded again, in one sentence. `code` is the API's. */
export const notReloaded = (code: string, store: string) =>
  code === "TOO_SOON"
    ? `${store} was loaded again just now, so please wait a moment.`
    : code === "NOT_NOW"
      ? `${store} can't load its sign-in again at this point.`
      : "That didn't work, please try it again.";

/** The launching screen's three steps: the store said yes, it starts the game, the game loads. */
export const launchLabels = ["Ownership confirmed", "Starting the game", "Loading the game"] as const;
export type LaunchStage = { at: 1 | 2; title: string; body: string; failed?: boolean };

export function launchStage(l: LaunchView): LaunchStage {
  if (l.state === "failed") return { at: l.started ? 2 : 1, failed: true, title: "Your game didn't start", body: l.message };
  if (l.started || l.state === "running") return { at: 2, title: "Loading your game", body: "It's running on your machine. You'll see it as soon as its first picture is there." };
  // the name of the game is already there in large letters
  const body = l.verified && / It starts now\.$/.test(l.message) ? `${l.launcher.name} confirmed that you own it.` : l.message;
  return { at: 1, title: l.attempt > 1 ? "Starting your game again" : "Starting your game", body };
}

/** The way to a running game, with what is done, what is happening, and what the player has to do. */
export function launchSteps(l: LaunchView, title: string): LaunchStep[] {
  const look = maySignIn(l);
  const at = l.state === "queued" ? 0 : l.state === "failed" || l.state === "closed" ? -1 : look ? 1 : order.indexOf(l.state);
  const step = (label: string, i: number): LaunchStep => ({ label, state: at < 0 ? "failed" : i < at || l.state === "running" ? "done" : i === at ? (l.state === "sign_in" || look ? "ask" : "now") : "later" });
  const signIn = l.signInKnown === false ? "Sign in with your own account, if it asks" : l.state === "sign_in" ? "Sign in with your own account" : "Checking sign-in";
  return [step(`Opening ${l.launcher.name}`, 0), step(signIn, 1), step(l.attempt > 1 ? `Starting ${title} again` : `Starting ${title}`, 2)];
}
