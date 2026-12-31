import type { NextConfig } from "next";
import { fixedHeaders } from "./lib/security";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "media.rawg.io" },
      // covers and screenshots of installed games, from Steam's store
      { protocol: "https", hostname: "shared.akamai.steamstatic.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: Object.entries(fixedHeaders).map(([key, value]) => ({ key, value })) }];
  },
  // browsers and crawlers that ask for /favicon.ico directly get the Nimbus logo icon
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.svg" }];
  },
};

export default nextConfig;
