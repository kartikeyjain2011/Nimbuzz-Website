import "server-only";
import { popularGames, type DashGame } from "./dashboard";
import { canStart } from "./gameCatalog";
import { getCatalog } from "./gameCatalog.server";

/** Games that can be played right now, from the database; the curated list while there is none. */
export async function getInstalledGames(): Promise<{ games: DashGame[]; live: boolean }> {
  const { games, live } = await getCatalog();
  return live ? { games: games.filter(canStart).map((g) => ({ title: g.title, image: g.image })), live } : { games: popularGames, live };
}
