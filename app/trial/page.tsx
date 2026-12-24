import type { Metadata } from "next";
import { Footer } from "@/components/sections/Footer";
import { Navbar } from "@/components/sections/Navbar";
import { TrialView } from "@/components/trial/TrialView";

export const metadata: Metadata = {
  title: "Try Nimbus for ₹99 — 10-minute cloud gaming trial",
  description: "Play a game in the cloud for 10 minutes for ₹99. No hardware, no subscription.",
};

type Props = { searchParams: Promise<{ game?: string; notIncluded?: string }> };

export default async function TrialPage({ searchParams }: Props) {
  const { game, notIncluded } = await searchParams;
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <Navbar />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-24 px-4 pt-40 pb-10 md:px-[38px] md:pt-52">
        <TrialView notIncludedGame={notIncluded ? game : undefined} />
        <Footer />
      </main>
    </div>
  );
}
