import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { RawgArtProvider } from "@/components/RawgArt";
import { clerkAppearance } from "@/lib/clerkAppearance";
import { feedArt, getCatalogArt, getRawgFeed } from "@/lib/rawgArt.server";
import { IBM_Plex_Mono, Inter, Inter_Tight, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import "./globals.css";

/** Google Tag Manager containers (analytics), comma-separated. Override per environment with NEXT_PUBLIC_GTM_IDS; empty disables. */
const GTM_IDS = (process.env.NEXT_PUBLIC_GTM_IDS ?? process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-58B5HRK8,GTM-KCTLKLVS")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
/** Microsoft Clarity project (session recordings / heatmaps). Override with NEXT_PUBLIC_CLARITY_ID; empty disables. */
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "zrdz350lgl";
/** Meta Pixel (Facebook / Instagram ads). Override with NEXT_PUBLIC_META_PIXEL_ID; empty disables. */
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "1505820554990125";
/** X (Twitter) pixel. Override with NEXT_PUBLIC_X_PIXEL_ID; empty disables. */
const X_PIXEL_ID = process.env.NEXT_PUBLIC_X_PIXEL_ID ?? "rbvod";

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
  const [catalogArt, feed] = await Promise.all([getCatalogArt(), getRawgFeed()]);
  const art = { ...feedArt(feed), ...catalogArt };
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${interTight.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-black font-display text-white">
        {GTM_IDS.length > 0 && (
          <>
            {/* one shared dataLayer for every container */}
            <Script id="gtm-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`}
            </Script>
            {GTM_IDS.map((id) => (
              <Script key={id} id={`gtm-${id}`} strategy="afterInteractive" src={`https://www.googletagmanager.com/gtm.js?id=${id}`} />
            ))}
            <noscript>
              {GTM_IDS.map((id) => (
                <iframe key={id} src={`https://www.googletagmanager.com/ns.html?id=${id}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
              ))}
            </noscript>
          </>
        )}
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", ${JSON.stringify(CLARITY_ID)});`}
          </Script>
        )}
        {META_PIXEL_ID && (
          <>
            <Script id="meta-pixel" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(META_PIXEL_ID)});
fbq('track', 'PageView');`}
            </Script>
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element -- tracking pixel, not content */}
              <img height="1" width="1" style={{ display: "none" }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} />
            </noscript>
          </>
        )}
        {X_PIXEL_ID && (
          <Script id="x-pixel" strategy="afterInteractive">
            {`!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);
},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
twq.integration='gtm-ad-manager';
twq('config',${JSON.stringify(X_PIXEL_ID)});`}
          </Script>
        )}
        <ClerkProvider appearance={clerkAppearance}>
          <RawgArtProvider art={art} feed={feed}>
            {children}
          </RawgArtProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
