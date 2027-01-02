import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Subscription } from "../plans";

/** The waitlist is switched on or off when the site is built, so each test loads the rules with the setting it is about. */
async function rules(waitlist: boolean) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_WAITLIST_GATE", String(waitlist));
  return { ...(await import("../planGate")), ...(await import("../plans")) };
}
afterEach(() => vi.unstubAllEnvs());

const now = Math.floor(Date.now() / 1000);
const DAY = 86400;
// a one-time plan as the API stores it: it stays "active" when its year is over, only currentEnd has passed
const plan = (id: "standard" | "performance", end: number): Subscription => ({ subscriptionId: "order_x", plan: id, months: 12, status: "active", currentEnd: end });
const approved = { status: "approved" };

const people = {
  "no plan": { meta: {} },
  "a trial": { meta: { trial: { status: "unused" } } as object },
  "a plan that ran out": { meta: { subscription: plan("performance", now - DAY), waitlist: approved } },
  "a plan that ran out while waiting": { meta: { subscription: plan("standard", now - DAY), waitlist: { status: "reserved" } } },
  "paid, waiting": { meta: { subscription: plan("standard", now + DAY), waitlist: { status: "reserved" } } },
  "paid, not on the list": { meta: { subscription: plan("standard", now + DAY) } },
  "Standard member": { meta: { subscription: plan("standard", now + DAY), waitlist: approved } },
  "Performance member": { meta: { subscription: plan("performance", now + DAY), waitlist: approved } },
  admin: { meta: {}, admin: true },
} as const;
const who = Object.entries(people) as [string, { meta: object; admin?: boolean }][];
const dashboard = ["/dashboard", "/dashboard/games", "/dashboard/games/cyberpunk-2077", "/dashboard/library", "/dashboard/store", "/dashboard/profile", "/dashboard/subscription", "/dashboard/settings", "/dashboard/settings/account", "/dashboard/settings/steam"];

describe("the dashboard is only for members", () => {
  it("shows no page of it without a plan, also not the subscription and the settings", async () => {
    const { gateRedirect } = await rules(true);
    for (const page of dashboard) {
      for (const meta of [undefined, people["no plan"].meta, people["a trial"].meta, people["a plan that ran out"].meta]) expect(gateRedirect(page, meta), page).toBe("/plans");
      for (const meta of [people["paid, waiting"].meta, people["paid, not on the list"].meta]) expect(gateRedirect(page, meta), page).toBe("/waitlist");
    }
  });

  it("changes nothing for members and admins", async () => {
    const { gateRedirect } = await rules(true);
    for (const page of dashboard) {
      for (const meta of [people["Standard member"].meta, people["Performance member"].meta]) expect(gateRedirect(page, meta), page).toBeNull();
      expect(gateRedirect(page, undefined, true), page).toBeNull();
    }
  });

  it("keeps the plan and the game they asked for", async () => {
    const { gateRedirect, planReason } = await rules(true);
    expect(gateRedirect("/dashboard/subscription?plan=performance&game=Cyberpunk%202077", {})).toBe("/plans?plan=performance&game=Cyberpunk+2077");
    expect(planReason("performance", "Cyberpunk 2077")).toBe("Cyberpunk 2077 streams on the Performance plan or higher.");
    expect(planReason(undefined, "Cyberpunk 2077")).toBeUndefined();
  });

  it("takes Steam's answer outside the dashboard, and only that", async () => {
    const { gateRedirect } = await rules(true);
    expect(gateRedirect("/dashboard/settings/steam?state=a.b&openid.mode=id_res", people["a trial"].meta)).toBe("/account/steam?state=a.b&openid.mode=id_res");
    expect(gateRedirect("/dashboard/settings/steam?state=a.b", {})).toBe("/plans");
    expect(gateRedirect("/dashboard/settings/steam?state=a.b&openid.mode=id_res", people["Standard member"].meta)).toBeNull();
  });
});

describe("playing", () => {
  it("leads straight to the right place, never through the dashboard", async () => {
    const { playRedirect } = await rules(true);
    const to = (name: keyof typeof people, needs: "standard" | "performance") => playRedirect(people[name].meta, needs, "Doom", "admin" in people[name]);
    expect(to("no plan", "standard")).toBe("/plans?plan=standard&game=Doom");
    expect(to("a plan that ran out", "performance")).toBe("/plans?plan=performance&game=Doom");
    expect(to("paid, waiting", "standard")).toBe("/waitlist");
    expect(to("Standard member", "performance")).toBe("/dashboard/subscription?plan=performance&game=Doom");
    for (const [name, needs] of [["Standard member", "standard"], ["Performance member", "performance"], ["admin", "performance"]] as const) expect(to(name, needs), name).toBeNull();
  });

  it("offers a bigger plan to members and the plans to everyone else", async () => {
    const { seePlansHref } = await rules(true);
    expect(seePlansHref({ code: "UPGRADE_REQUIRED", requiredPlan: "performance" }, "Doom")).toBe("/dashboard/subscription?plan=performance&game=Doom");
    expect(seePlansHref({ code: "NO_PLAN" }, "Doom")).toBe("/plans?plan=standard&game=Doom");
  });
});

describe("no page sends anyone in circles", () => {
  for (const waitlist of [true, false])
    it(`with the waitlist ${waitlist ? "on" : "off"}`, async () => {
      const { gateRedirect, homeFor, mayEnter, playRedirect, waitlistRedirect } = await rules(waitlist);
      for (const [name, { meta, admin }] of who) {
        // what each page answers, as app/…/page.tsx does it
        const next = (at: string) => {
          const { pathname, search } = new URL(at, "http://x");
          if (pathname.startsWith("/dashboard")) return gateRedirect(pathname + search, meta, admin);
          if (pathname === "/plans") return homeFor(meta, admin) === "/plans" ? null : homeFor(meta, admin);
          if (pathname === "/waitlist") return waitlistRedirect(meta, admin);
          if (pathname.startsWith("/play")) return playRedirect(meta, "performance", "Doom", admin);
          return pathname === "/" && mayEnter(meta, admin) ? "/dashboard" : null;
        };
        for (const start of ["/", "/plans", "/waitlist", "/play/doom", ...dashboard]) {
          const way = [start];
          for (let to = next(start); to; to = next(to)) {
            way.push(to);
            expect(way.length, `${name}: ${way.join(" -> ")}`).toBeLessThanOrEqual(2);
          }
          if (!mayEnter(meta, admin)) expect(way.slice(1).some((p) => p.startsWith("/dashboard")), `${name}: ${way.join(" -> ")}`).toBe(false);
        }
      }
    });
});

describe("when a plan ends", () => {
  it("counts until its last day, whatever its status says", async () => {
    const { activePlan, planEnded } = await rules(true);
    expect(activePlan(plan("standard", now + 60))).toBe("standard");
    expect(activePlan(plan("standard", now - 60))).toBeNull();
    expect(planEnded(plan("standard", now - 60))).toBe(true);
    // one that renews by itself has no end yet; one that was never charged is no plan
    expect(activePlan({ ...plan("standard", 0), currentEnd: undefined })).toBe("standard");
    expect(activePlan({ ...plan("standard", now + DAY), status: "created" })).toBeNull();
  });

  it("goes by our clock, not by the visitor's", async () => {
    const { activePlan, setServerTime } = await rules(true);
    const sub = plan("standard", now + 3600);
    setServerTime(Date.now() + 2 * 3600_000);
    expect(activePlan(sub)).toBeNull();
    setServerTime(Date.now());
    expect(activePlan(sub)).toBe("standard");
  });
});

it("a controller is only loaded by the dashboard and the player", () => {
  const files = ["app", "components"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`));
  const users = files.filter((f) => /import .*\bControllerNav\b/.test(readFileSync(f, "utf8")));
  expect(users.sort()).toEqual(["app/play/layout.tsx", "components/dashboard/DashboardShell.tsx"]);
});
