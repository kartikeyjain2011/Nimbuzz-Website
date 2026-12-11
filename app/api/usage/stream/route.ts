import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";

/**
 * Live gaming-hours updates: relays the API's server-sent events (GET /v1/usage/stream) so the browser can use a
 * plain EventSource while the Clerk token stays server-side. The browser reconnects automatically when it drops.
 */
export async function GET(req: Request) {
  const { userId, getToken } = await auth();
  if (!userId) return new Response("Sign in required", { status: 401 });
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!api) return new Response("Nimbus API not configured", { status: 503 });

  const upstream = await fetch(`${api}/v1/usage/stream`, {
    headers: { Authorization: `Bearer ${await getToken()}`, Accept: "text/event-stream" },
    signal: req.signal, // browser tab closed → stop the upstream stream too
    cache: "no-store",
  }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response("Usage stream unavailable", { status: upstream?.status ?? 502 });

  return new Response(upstream.body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
