/**
 * The site has two parts that never share a page. The public website runs the team's analytics. Sign-in, the account, the dashboard
 * and the player run without any code from others: that is where people type passwords, also the ones of their game stores.
 */
export type Zone = "site" | "app";

const app = /^\/(dashboard|play|account|sign-in|sign-up)(\/|$)/;
export const zoneOf = (pathname: string): Zone => (app.test(pathname) ? "app" : "site");

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const local = /^http:\/\/localhost[:/]/.test(API);

/** Clerk's own address is part of its public key: "pk_live_" and the host in base64, with a $ at the end. */
export function clerkOrigin(key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "") {
  try {
    const host = atob(key.split("_")[2] ?? "").replace(/\$$/, "");
    return /^[a-z0-9.-]+$/.test(host) ? `https://${host}` : "";
  } catch {
    return "";
  }
}

const RAZORPAY = "https://*.razorpay.com";
const TURNSTILE = "https://challenges.cloudflare.com";
/** Clerk's protection against stolen and invented accounts, part of the sign-in. */
const CLERK_GUARD = "https://*.protect.clerk.com";
/** Covers, screenshots and trailers of games. */
const PICTURES = ["https://img.clerk.com", "https://media.rawg.io", "https://*.steamstatic.com"];

/** What Tag Manager loads, on the public website only. A new tag needs its hosts here, or browsers refuse it. */
const analytics = {
  script: ["https://www.googletagmanager.com", "https://*.google-analytics.com", "https://www.googleadservices.com", "https://*.doubleclick.net", "https://cdn.jsdelivr.net", "https://connect.facebook.net", "https://static.ads-twitter.com", "https://*.clarity.ms"],
  connect: ["https://www.googletagmanager.com", "https://*.google-analytics.com", "https://analytics.google.com", "https://www.google.com", "https://*.doubleclick.net", "https://*.a.run.app", "https://www.facebook.com", "https://connect.facebook.net", "https://analytics.twitter.com", "https://*.clarity.ms", "https://c.bing.com"],
  frame: ["https://www.googletagmanager.com", "https://*.doubleclick.net", "https://*.a.run.app", "https://www.facebook.com"],
};

/** Who may do what on a page. In the app part every script written into the page needs the `nonce` of this one answer. */
export function contentSecurityPolicy(zone: Zone, nonce: string) {
  const clerk = clerkOrigin();
  const socket = API.replace(/^http/, "ws");
  const site = zone === "site";
  const rules: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...(site ? ["'unsafe-inline'", "'unsafe-eval'"] : [`'nonce-${nonce}'`]), clerk, CLERK_GUARD, TURNSTILE, "https://checkout.razorpay.com", "https://cdn.razorpay.com", ...(site ? analytics.script : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // the pixels are pictures from many addresses; the app part only shows its own
    "img-src": ["'self'", "data:", "blob:", ...(site ? ["https:"] : [...PICTURES, RAZORPAY])],
    "font-src": ["'self'", "data:", RAZORPAY],
    "media-src": ["'self'", "blob:", "https://*.steamstatic.com"],
    // on a developer's machine the PCs are reached directly
    "connect-src": ["'self'", API, socket, ...(local ? ["ws:", "wss:"] : []), clerk, `${CLERK_GUARD}:*`, "https://img.clerk.com", "https://clerk-telemetry.com", "https://*.clerk-telemetry.com", "https://*.steamstatic.com", RAZORPAY, TURNSTILE, ...(site ? analytics.connect : [])],
    "frame-src": ["'self'", clerk, CLERK_GUARD, TURNSTILE, RAZORPAY, ...(site ? analytics.frame : [])],
    "worker-src": ["'self'", "blob:"],
    "form-action": ["'self'", clerk, RAZORPAY],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    // nobody may show Nimbus inside their own page and have people click there
    "frame-ancestors": ["'none'"],
    "report-uri": ["/api/csp"],
  };
  return [...Object.entries(rules).map(([name, who]) => `${name} ${[...new Set(who.filter(Boolean))].join(" ")}`), ...(local ? [] : ["upgrade-insecure-requests"])].join("; ");
}

/** The same on every page. Only what the site really uses is left on: a controller, full screen, sound. */
export const fixedHeaders: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Permissions-Policy": ["camera", "microphone", "geolocation", "display-capture", "usb", "serial", "hid", "bluetooth", "midi", "magnetometer", "accelerometer", "gyroscope", "browsing-topics"].map((f) => `${f}=()`).join(", "),
};

export const newNonce = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
