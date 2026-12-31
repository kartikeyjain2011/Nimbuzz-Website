import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { cache } from "react";
import { isAdmin } from "./admin.server";
import type { GateMeta } from "./planGate";
import { forget, remember } from "./remember.server";

export type MemberMeta = GateMeta & { trial?: { status?: "unused" | "active" | "used" | "expired" } };
export type Member = { id: string; admin: boolean; meta: MemberMeta };

/** Long enough for going through the pages, short enough for a plan that has just ended. The API checks everything again anyway. */
const SECONDS = 30;

const ask = cache(async (): Promise<Member | null> => {
  const user = await currentUser();
  return user && { id: user.id, admin: isAdmin(user.id), meta: (user.publicMetadata ?? {}) as MemberMeta };
});

/**
 * Who is signed in, and their plan. Clerk is far away and used to be asked for every page. `mayStay` says whether this answer
 * lets them in: only a yes is taken from memory, so someone who has just paid is never sent away because of an old answer.
 */
export async function getMember(mayStay: (m: Member) => boolean): Promise<Member | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const member = await remember<Member | null>(`member:${userId}`, SECONDS, ask);
  if (member && mayStay(member)) return member;
  forget(`member:${userId}`);
  return ask();
}
