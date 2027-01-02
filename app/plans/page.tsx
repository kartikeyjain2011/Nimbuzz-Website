import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlansView } from "@/components/plans/PlansView";
import { isAdmin } from "@/lib/admin.server";
import { homeFor, planReason, waitingForApproval, type GateMeta } from "@/lib/planGate";
import { isPlanId, planById, planEnded } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Choose your plan — Nimbus",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ plan?: string; game?: string }> };

/** For everyone who is signed in and has no running plan: a new account, a plan that has run out, a trial. */
export default async function PlansPage({ searchParams }: Props) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const meta = user.publicMetadata as GateMeta;
  const home = homeFor(meta, isAdmin(user.id));
  if (home !== "/plans") redirect(home);
  const { plan, game } = await searchParams;
  const wanted = isPlanId(plan) ? plan : undefined;
  const had = planEnded(meta?.subscription) ? meta!.subscription! : null;
  const ended = had ? { plan: planById(had.plan).name, on: new Date(had.currentEnd! * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) } : undefined;

  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <main className="mx-auto flex max-w-[1400px] flex-col px-4 pt-8 pb-16 md:px-[38px]">
        {/* pre-launch: paying here reserves a numbered waitlist spot, shown on /waitlist */}
        <PlansView initialPlan={wanted} reason={planReason(wanted, typeof game === "string" ? game : undefined)} ended={ended} waits={waitingForApproval(meta)} />
      </main>
    </div>
  );
}
