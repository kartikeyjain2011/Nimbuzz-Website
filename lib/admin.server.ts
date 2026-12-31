import "server-only";

/** Our own team (ADMIN_USER_IDS, Clerk user ids separated by commas; the API has the same setting). They skip the plan and waitlist checks. */
export const isAdmin = (userId: string | null | undefined) => !!userId && (process.env.ADMIN_USER_IDS ?? "").split(",").some((id) => id.trim() === userId);
