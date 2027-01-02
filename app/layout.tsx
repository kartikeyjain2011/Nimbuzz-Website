import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ConversionTracking } from "@/components/ConversionTracking";
import { GamesProvider } from "@/components/Games";
import { RawgArtProvider } from "@/components/RawgArt";
import { clerkAppearance } from "@/lib/clerkAppearance";
import { getCatalog } from "@/lib/gameCatalog.server";
import { serverTime } from "@/lib/plans";
import { getArtwork } from "@/lib/rawgArt.server";
import { ServerTime } from "@/components/ServerTime";
import { Zones } from "@/components/Zones";
import { IBM_Plex_Mono, Inter, Inter_Tight, Space_Grotesk } from "next/font/google";
import { headers } from "next/headers";
import Script from "next/script";
import "./globals.css";

/**
 * Google Tag Manager containers (analytics), comma-separated. Override per environment with NEXT_PUBLIC_GTM_IDS; empty disables.
 * GTM-KCTLKLVS loads the Meta and X pixels. Don't add either one here as well, or every visit is counted twice.
 */
const GTM_IDS = (process.env.NEXT_PUBLIC_GTM_IDS ?? process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-58B5HRK8,GTM-KCTLKLVS")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
/** Microsoft Clarity project (session recordings / heatmaps). Override with NEXT_PUBLIC_CLARITY_ID; empty disables. */
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "zrdz350lgl";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
});

const inter = Inter({
  variable: "--font-inter-sans",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const interTight = Inter_Tight({
  variable: "--font-inter-tight-sans",
  subsets: ["latin"],
  weight: ["500"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "Nimbus — Big worlds. No limits.",
  description:
    "Discover games and stream them to the screen you already have. Cloud gaming without a gaming rig.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [{ made, feed }, library, asked] = await Promise.all([getArtwork(), getCatalog(), headers()]);
  // analytics only on the public website, never where someone signs in or plays (lib/security.ts)
  const zone = asked.get("x-zone") === "site" ? "site" : "app";
  const site = zone === "site";
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${interTight.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        {/* In the HTML rather than next/script: waiting for the app to load delayed the pixels by seconds, and Meta reported "pixel wasn't detected". */}
        {site && GTM_IDS.length > 0 && (
          // eslint-disable-next-line @next/next/next-script-for-ga -- Both containers need one shared startup event before hydration.
          <script
            id="gtm-init"
            data-gtm-ids={GTM_IDS.join(",")}
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
window.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
document.currentScript.dataset.gtmIds.split(',').forEach(function(id) {
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(id);
  document.head.appendChild(script);
});`,
            }}
          />
        )}
      </head>
      <body className="min-h-full bg-black font-display text-white">
        {site && GTM_IDS.length > 0 && (
          <noscript>
            {GTM_IDS.map((id) => (
              <iframe key={id} src={`https://www.googletagmanager.com/ns.html?id=${id}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
            ))}
          </noscript>
        )}
        {site && CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", ${JSON.stringify(CLARITY_ID)});`}
          </Script>
        )}
        <Zones zone={zone} />
        <ServerTime now={serverTime()} />
        <ClerkProvider appearance={clerkAppearance} nonce={asked.get("x-nonce") ?? undefined}>
          <ConversionTracking />
          <RawgArtProvider made={made} feed={feed} games={library.games}>
            <GamesProvider {...library}>{children}</GamesProvider>
          </RawgArtProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
