export type KinguinOffer = {
  platform: string;
  region: string;
  price?: string;
  url: string;
  name: string;
};

export type KinguinBuy = { offers: KinguinOffer[]; searchUrl: string; live: boolean };

const SITE = "https://www.kinguin.net";

/** Kinguin listing search for a title, optionally narrowed to a platform. */
export const kinguinSearchUrl = (title: string, platform?: string) =>
  `${SITE}/listing?phrase=${encodeURIComponent(platform ? `${title} ${platform}` : title)}`;

/** Fallback buttons when live offers aren't available: one search per key platform. */
export const kinguinFallback = (title: string): KinguinBuy => ({
  live: false,
  searchUrl: kinguinSearchUrl(title),
  offers: ["Steam", "Epic Games"].map((platform) => ({ platform, region: "Global", url: kinguinSearchUrl(title, platform), name: title })),
});
