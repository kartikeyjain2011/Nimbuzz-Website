import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { canPlay, requiredPlan, type Subscription } from "./plans";

/** Server-side check for the queue/stream routes, so the plan can't be bypassed via URL. */
export async function requirePlayAccess(slug: string, title: string) {
  const user = await currentUser();
  const sub = user?.publicMetadata.subscription as Subscription | undefined;
  if (!canPlay(sub, slug)) redirect(`/dashboard/subscription?plan=${requiredPlan(slug)}&game=${encodeURIComponent(title)}`);
}
