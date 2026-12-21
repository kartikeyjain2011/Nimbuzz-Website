import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { Footer } from "@/components/sections/Footer";
import { Navbar } from "@/components/sections/Navbar";
import { getInstalledGames } from "@/lib/installedGames.server";

export const metadata: Metadata = {
  title: "Game catalog — Nimbus",
  description: "Browse the games you can stream on Nimbus cloud gaming — popular hits, new releases and titles ready to play on our rigs.",
};

export default async function GamesPage() {
  const installed = await getInstalledGames();
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <Navbar />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-24 px-4 pt-40 pb-10 md:px-[38px] md:pt-52">
        {/* "Ready to play" only lists real NVMesh inventory, not the fallback list */}
        <CatalogView installed={installed.live ? installed.games : []} />
        <Footer />
      </main>
    </div>
  );
}
