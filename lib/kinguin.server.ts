import "server-only";
import { kinguinFallback, kinguinSearchUrl, type KinguinBuy, type KinguinOffer } from "./kinguin";

const API = "https://gateway.kinguin.net/esa/api/v1";

type Product = {
  name: string;
  kinguinId: number;
  platform?: string;
  regionalLimitations?: string;
  price?: number;
  qty?: number;
  isPreorder?: boolean;
};

const PLATFORMS = ["Steam", "Epic Games", "EA App", "Ubisoft Connect", "GOG COM", "Battle.net", "Xbox", "PlayStation", "Nintendo"];

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slug = (s: string) => normalize(s).replace(/ /g, "-");
const eur = (n: number) => `€${n.toFixed(2)}`;

/**
 * Cheapest in-stock Kinguin key per platform for a game. Falls back to Kinguin search links
 * when no API key is configured or the API is unavailable.
 */
export async function getKinguinBuy(title: string): Promise<KinguinBuy> {
  const key = process.env.KINGUIN_API_KEY;
  if (!key) return kinguinFallback(title);

  try {
    const qs = new URLSearchParams({ name: title, limit: "50", sortBy: "price", sortType: "asc" });
    const res = await fetch(`${API}/products?${qs}`, { headers: { "X-Api-Key": key }, next: { revalidate: 60 * 60 * 6 } });
    if (!res.ok) return kinguinFallback(title);
    const { results = [] } = (await res.json()) as { results?: Product[] };

    const wanted = normalize(title);
    const best = new Map<string, KinguinOffer & { raw: number }>();
    for (const p of results) {
      if (!p.platform || !p.price || p.qty === 0 || !normalize(p.name).includes(wanted)) continue;
      const platform = PLATFORMS.find((x) => p.platform!.toLowerCase().includes(x.toLowerCase().split(" ")[0])) ?? p.platform;
      const current = best.get(platform);
      if (current && current.raw <= p.price) continue;
      best.set(platform, {
        platform,
        region: p.regionalLimitations ?? "Global",
        price: eur(p.price),
        url: `https://www.kinguin.net/category/${p.kinguinId}/${slug(p.name)}`,
        name: p.name,
        raw: p.price,
      });
    }

    const offers: KinguinOffer[] = [...best.values()]
      .sort((a, b) => PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform))
      .map((o) => ({ platform: o.platform, region: o.region, price: o.price, url: o.url, name: o.name }));
    return offers.length ? { live: true, offers, searchUrl: kinguinSearchUrl(title) } : kinguinFallback(title);
  } catch {
    return kinguinFallback(title);
  }
}
