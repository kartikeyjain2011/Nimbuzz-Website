"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";
import type { LauncherOption } from "./gameCatalog";
import type { ActivePlanId } from "./plans";
import type { StreamDescriptor } from "./stream/signaling";

/** Nimbus API (NestJS backend). Unset = website runs in demo mode. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
export const apiEnabled = Boolean(API_URL);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function parse(res: Response) {
  const text = await res.text();
  const json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    const msg = typeof json.message === "string" ? json.message : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg, json);
  }
  return json;
}

/** Public endpoints (catalog, regions) — no auth. */
export async function apiGet<T>(path: string): Promise<T> {
  return parse(await fetch(`${API_URL}/v1${path}`)) as Promise<T>;
}

/** Authenticated calls with the signed-in user's Clerk session token. */
export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async <T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      const token = await getToken();
      const res = await fetch(`${API_URL}/v1${path}`, {
        method: init.method ?? "GET",
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      return parse(res) as Promise<T>;
    },
    [getToken],
  );
}

export type QueueEntry = {
  id: string;
  status: "waiting" | "ready" | "started" | "cancelled" | "expired";
  position: number;
  /** null = nobody can say */
  etaMinutes: number | null;
  /** game_busy = someone else is playing this game; `position` then counts the players waiting for it */
  waitReason?: "game_busy" | "no_machine" | null;
  /** Performance: never waits for a game, and starts by itself */
  instant?: boolean;
};

/** Does the player own the game? Asked before anything is started. */
export type Ownership = {
  state: "owned" | "free" | "not_owned" | "link" | "private" | "busy" | "store_checks";
  /** may a machine be started? */
  ok: boolean;
  launcher: { id: string; name: string } | null;
  message: string;
  storeUrl: string | null;
  account: string | null;
};

export type StoreLink = {
  id: "steam" | "epic" | "ubisoft" | "ea";
  name: string;
  /** can be linked on the store's own web page; the others link themselves at the first check */
  canLink: boolean;
  linked: boolean;
  account: string | null;
  linkedAt: string | null;
  /** our games of this store: how many are the player's, and how many there are */
  owned: number;
  of: number;
};

/** The game of a session, from "open it" to "it runs". */
export type LaunchView = {
  state: "queued" | "opening" | "sign_in" | "starting" | "running" | "closed" | "failed";
  launcher: { id: string; name: string };
  /** other programs it hands over to, e.g. Rockstar Games Launcher */
  needs: string[];
  /** what is happening, in a sentence for the player */
  message: string;
  canRetry: boolean;
  attempt: number;
  /** false = this launcher doesn't say whether someone is signed in; the player has to look */
  signInKnown?: boolean;
  /** other games that were stopped in this session, and the last one's title */
  blocked?: number;
  blockedTitle?: string | null;
  /** the store waits for the player's answer in the picture */
  asks?: boolean;
  /** that answer is a sign-in to a second store */
  signIn?: boolean;
  /** the store has said that the signed-in account owns the game */
  verified?: boolean;
  /** the game's own program is there: the store's part is over */
  started?: boolean;
  /** nothing is counted yet: paid time starts once the store has started the game */
  free?: boolean;
  /** where the store sells it */
  storeUrl?: string | null;
  /** the store's sign-in can be loaded again now, e.g. when it says "Please refresh the page" */
  canReload?: boolean;
};

export type RigSession = {
  id: string;
  status: "starting" | "running" | "ended" | "failed";
  failReason?: string | null;
  endReason?: string | null;
  resolution?: string | null;
  fps?: number | null;
  /** the plan has one fixed picture: nothing about it can be changed */
  pictureLocked?: boolean;
  vmName?: string | null;
  region: { id: string; name: string };
  stream: StreamDescriptor | null;
  launch?: LaunchView | null;
};

export type ApiGame = {
  slug: string;
  title: string;
  poster?: string | null;
  backdrop?: string | null;
  genres: string[];
  rating?: number | null;
  installed: boolean;
  launcher?: string | null;
  installBytes?: number | null;
  /** the plan it needs, and what it can be started with now (none = not playable) */
  plan?: ActivePlanId;
  launchers?: LauncherOption[];
  /** why it can't be started yet, when it is on our disks anyway */
  problem?: string | null;
  ratingsCount?: number | null;
  logo?: string | null;
  trailer?: string | null;
  about?: string | null;
  developers?: string[];
  publishers?: string[];
  platforms?: string[];
  screenshots?: string[];
  metacritic?: number | null;
  releasedAt?: string | null;
  esrb?: string | null;
};

/** A saved game of the signed-in player. */
export type ApiLibraryItem = { gameSlug: string; favorite: boolean; addedAt: string; lastPlayed: string | null; playtimeMinutes: number; game: Pick<ApiGame, "slug" | "title" | "poster" | "backdrop"> };
