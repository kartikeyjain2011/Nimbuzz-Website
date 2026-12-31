import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlansView } from "@/components/plans/PlansView";
import { isAdmin } from "@/lib/admin.server";
import { homeFor, waitlistGate, type GateMeta } from "@/lib/planGate";
import { activePlan, isPlanId, type Subscription } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Choose your plan — Nimbus",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ plan?: string }> };

export default async function PlansPage({ searchParams }: Props) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (isAdmin(user.id)) redirect("/dashboard");
  const meta = user.publicMetadata as GateMeta;
  if (activePlan(meta?.subscription as Subscription | undefined)) redirect(homeFor(meta));
  const { plan } = await searchParams;

  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <main className="mx-auto flex max-w-[1400px] flex-col px-4 pt-8 pb-16 md:px-[38px]">
        {/* pre-launch: paying here reserves a numbered waitlist spot, shown on /waitlist */}
        <PlansView initialPlan={isPlanId(plan) ? plan : undefined} next={waitlistGate ? "/waitlist" : "/dashboard"} />
      </main>
    </div>
  );
}
