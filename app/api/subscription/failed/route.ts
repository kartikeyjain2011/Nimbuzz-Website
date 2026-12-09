import { NextResponse } from "next/server";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

/** Checkout reported a failed payment: the API emails the customer (only it holds the mail credentials). */
export async function POST(req: Request) {
  if (!backendSubscriptions) return NextResponse.json({ ok: false });
  return forward("/failed", { method: "POST", body: await req.json().catch(() => ({})) }, false);
}
