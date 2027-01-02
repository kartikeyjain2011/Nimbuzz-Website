import type { Metadata } from "next";
import { Footer } from "@/components/sections/Footer";
import { Navbar } from "@/components/sections/Navbar";
import { WaitlistView } from "@/components/waitlist/WaitlistView";
import { getMember } from "@/lib/member.server";
import { waitlistRedirect } from "@/lib/planGate";
import { isPlanId } from "@/lib/plans";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Join the waitlist — Nimbus",
  description: "Reserve your spot on Nimbus cloud gaming.",
};

type Props = { searchParams: Promise<{ plan?: string }> };

export default async function WaitlistPage({ searchParams }: Props) {
  // never from memory: the dashboard sends people here, and an old answer would send them straight back
  const [{ plan }, member] = await Promise.all([searchParams, getMember(() => false)]);
  const wanted = isPlanId(plan) ? plan : undefined;
  const to = member && waitlistRedirect(member.meta, member.admin, wanted);
  if (to) redirect(to);
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <Navbar />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-24 px-4 pt-40 pb-10 md:px-[38px] md:pt-52">
        <WaitlistView initialPlan={wanted} />
        <Footer />
      </main>
    </div>
  );
}
