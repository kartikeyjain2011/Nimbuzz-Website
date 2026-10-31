import "server-only";
import { popularGames, type DashGame } from "./dashboard";

type InstalledGame = { slug: string; title: string; poster?: string | null };

/** Games the rigs reported from the NVMesh game library; falls back to the curated list. */
export async function getInstalledGames(): Promise<{ games: DashGame[]; live: boolean }> {
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (api) {
    try {
      const res = await fetch(`${api}/v1/games?installed=true`, { signal: AbortSignal.timeout(4000), next: { revalidate: 60 } });
      if (res.ok) {
        const { items } = (await res.json()) as { items: InstalledGame[] };
        if (items?.length) return { games: items.map((g) => ({ title: g.title, image: g.poster ?? undefined })), live: true };
      }
    } catch {}
  }
  return { games: popularGames, live: false };
}
