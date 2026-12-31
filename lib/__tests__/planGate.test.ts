import { describe, expect, it } from "vitest";
import { gateRedirect, mayEnter } from "../planGate";

describe("dashboard access", () => {
  it("sends someone without a plan to the plans page", () => {
    expect(gateRedirect("/dashboard", undefined)).toBe("/plans");
    expect(gateRedirect("/dashboard/games", {}, false)).toBe("/plans");
  });

  it("a paying member who is let in belongs on the dashboard, everyone else on the site", () => {
    const plan = { subscriptionId: "x", plan: "standard", status: "active", currentEnd: Math.floor(Date.now() / 1000) + 86400 } as never;
    expect(mayEnter({ subscription: plan, waitlist: { status: "approved" } })).toBe(true);
    expect(mayEnter(undefined, true)).toBe(true);
    for (const meta of [undefined, {}, { waitlist: { status: "approved" } }]) expect(mayEnter(meta)).toBe(false);
  });

  it("lets an admin see every page without a plan", () => {
    for (const page of ["/dashboard", "/dashboard/games", "/dashboard/settings"]) expect(gateRedirect(page, undefined, true)).toBeNull();
  });
});
