import { afterEach, describe, expect, it, vi } from "vitest";
import { clerkOrigin, contentSecurityPolicy, newNonce, zoneOf } from "../security";

const rule = (policy: string, name: string) => policy.split("; ").find((r) => r.startsWith(`${name} `))?.split(" ").slice(1) ?? [];
const trackers = /google|doubleclick|facebook|twitter|clarity|jsdelivr|run\.app|bing/;

describe("the two parts of the site", () => {
  it("counts everything where a password is typed as the app part", () => {
    for (const p of ["/sign-in", "/sign-in/factor-one", "/sign-up", "/dashboard", "/dashboard/games/x", "/play/x", "/play/x/stream", "/account", "/account/steam"]) expect(zoneOf(p), p).toBe("app");
    for (const p of ["/", "/plans", "/waitlist", "/games", "/trial", "/contact", "/players", "/dashboards", "/accounts"]) expect(zoneOf(p), p).toBe("site");
  });

  it("lets nobody else's code into the app part", () => {
    const policy = contentSecurityPolicy("app", "abc");
    expect(policy).not.toMatch(trackers);
    expect(rule(policy, "script-src")).toContain("'nonce-abc'");
    expect(rule(policy, "script-src")).not.toContain("'unsafe-inline'");
    expect(rule(policy, "script-src")).not.toContain("'unsafe-eval'");
    expect(rule(policy, "img-src")).not.toContain("https:");
  });

  it("keeps the website's analytics, and never lets others frame a page", () => {
    const site = contentSecurityPolicy("site", "");
    expect(rule(site, "script-src")).toContain("https://www.googletagmanager.com");
    expect(site).not.toContain("nonce");
    for (const policy of [site, contentSecurityPolicy("app", "abc")]) {
      expect(rule(policy, "frame-ancestors")).toEqual(["'none'"]);
      expect(rule(policy, "object-src")).toEqual(["'none'"]);
      expect(rule(policy, "base-uri")).toEqual(["'self'"]);
    }
  });

  it("reads Clerk's address from the public key, and nothing else", () => {
    expect(clerkOrigin(`pk_live_${btoa("clerk.playnimbuz.com$")}`)).toBe("https://clerk.playnimbuz.com");
    expect(clerkOrigin("")).toBe("");
    expect(clerkOrigin(`pk_live_${btoa("x; script-src *$")}`)).toBe("");
  });

  it("gives every page its own code", () => {
    expect(newNonce()).not.toBe(newNonce());
    expect(newNonce()).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});

describe("events of the app part", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("wait for the website, once and not for ever", async () => {
    const store = new Map<string, string>();
    const page = { location: { pathname: "/dashboard/subscription" } } as Record<string, unknown>;
    vi.stubGlobal("window", page);
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    const { sendWaiting, trackConversion } = await import("../conversions");
    await trackConversion("purchase", { value: 10, transaction_id: "o1" });
    await trackConversion("search", { search_term: "x" });
    const sent: unknown[][] = [];
    page.location = { pathname: "/plans" };
    page.gtag = (...a: unknown[]) => sent.push(a);
    sendWaiting();
    sendWaiting();
    expect(sent).toEqual([["event", "purchase", { value: 10, transaction_id: "o1" }]]);
  });
});
