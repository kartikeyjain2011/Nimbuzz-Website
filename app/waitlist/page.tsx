import type { Metadata } from "next";
import { Footer } from "@/components/sections/Footer";
import { Navbar } from "@/components/sections/Navbar";
import { WaitlistView } from "@/components/waitlist/WaitlistView";
import { isPlanId } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Join the waitlist — Nimbus",
  description: "Reserve your spot on Nimbus cloud gaming.",
};

type Props = { searchParams: Promise<{ plan?: string }> };

export default async function WaitlistPage({ searchParams }: Props) {
  const { plan } = await searchParams;
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <Navbar />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-24 px-4 pt-40 pb-10 md:px-[38px] md:pt-52">
        <WaitlistView initialPlan={isPlanId(plan) ? plan : undefined} />
        <Footer />
      </main>
    </div>
  );
}
