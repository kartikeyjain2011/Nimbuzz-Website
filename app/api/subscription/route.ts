import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { syncSubscription } from "@/lib/razorpay.server";
import { backendSubscriptions, forward } from "@/lib/backendSubscription.server";

export async function GET() {
  if (backendSubscriptions) return forward("");
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    return NextResponse.json({ subscription: await syncSubscription(userId) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
