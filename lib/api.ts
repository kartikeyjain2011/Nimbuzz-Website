"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";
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
  etaMinutes: number;
};

export type RigSession = {
  id: string;
  status: "starting" | "running" | "ended" | "failed";
  failReason?: string | null;
  resolution?: string | null;
  fps?: number | null;
  vmName?: string | null;
  region: { id: string; name: string };
  stream: StreamDescriptor | null;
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
};
