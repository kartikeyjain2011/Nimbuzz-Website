import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlansView } from "@/components/plans/PlansView";
import { activePlan, isPlanId, type Subscription } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Choose your plan — Nimbus",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ plan?: string }> };

export default async function PlansPage({ searchParams }: Props) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (activePlan(user.publicMetadata.subscription as Subscription | undefined)) redirect("/dashboard");
  const { plan } = await searchParams;

  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <main className="mx-auto flex max-w-[1400px] flex-col px-4 pt-8 pb-16 md:px-[38px]">
        <PlansView initialPlan={isPlanId(plan) ? plan : undefined} />
      </main>
    </div>
  );
}
