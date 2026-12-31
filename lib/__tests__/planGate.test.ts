import { describe, expect, it } from "vitest";
import { gateRedirect } from "../planGate";

describe("dashboard access", () => {
  it("sends someone without a plan to the plans page", () => {
    expect(gateRedirect("/dashboard", undefined)).toBe("/plans");
    expect(gateRedirect("/dashboard/games", {}, false)).toBe("/plans");
  });

  it("lets an admin see every page without a plan", () => {
    for (const page of ["/dashboard", "/dashboard/games", "/dashboard/settings"]) expect(gateRedirect(page, undefined, true)).toBeNull();
  });
});
