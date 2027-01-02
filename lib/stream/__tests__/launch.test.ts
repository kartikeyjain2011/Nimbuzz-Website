import { expect, it } from "vitest";
import { notReloaded } from "../launch";

it("says in one sentence why a store's sign-in wasn't loaded again", () => {
  const said = ["TOO_SOON", "NOT_NOW", "FAILED", ""].map((code) => notReloaded(code, "Epic Games Launcher"));
  expect(said[0]).toContain("wait");
  expect(said[1]).toContain("at this point");
  expect(said[2]).toBe(said[3]);
  // one sentence, and never the API's own code
  for (const s of said) expect(s).toMatch(/^[^.]+\.$/);
  expect(said.join(" ")).not.toMatch(/[A-Z]+_[A-Z]+/);
});
