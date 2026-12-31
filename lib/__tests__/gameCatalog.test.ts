import { describe, expect, it } from "vitest";
import type { ApiGame, LaunchView } from "../api";
import { ago, almost, canStart, filterGenres, playedText, searchGames, toCloudGame } from "../gameCatalog";
import { resolveSlug, slugify } from "../gameDetail";
import { launchSteps } from "../stream/launch";

const steam = [{ id: "steam", name: "Steam", needs: [] }];
const g = (title: string, reviews = 0, launchers = steam) => ({ title, reviews, launchers });
const games = [g("Tomb Raider Game of the Year Edition", 9), g("Rise of the Tomb Raider: 20 Year Celebration", 8), g("Shadow of the Tomb Raider: Definitive Edition", 7), g("Assassin's Creed II"), g("Watch_Dogs 2", 5), g("Watch_Dogs", 3), g("NieR:Automata"), g("It Takes Two", 50, []), g("007 First Light"), g("Marvel's Spider-Man Remastered")];
const titles = (q: string) => searchGames(games, q).map((x) => x.title);

describe("searching games", () => {
  it("finds a game with a letter wrong, without its accents and signs", () => {
    expect(titles("tomb rider")).toEqual(["Tomb Raider Game of the Year Edition", "Rise of the Tomb Raider: 20 Year Celebration", "Shadow of the Tomb Raider: Definitive Edition"]);
    expect(titles("assassins creed")).toEqual(["Assassin's Creed II"]);
    expect(titles("watchdogs")).toEqual(["Watch_Dogs 2", "Watch_Dogs"]);
    expect(titles("watch dogs 2")).toEqual(["Watch_Dogs 2"]);
    expect(titles("spiderman")).toEqual(["Marvel's Spider-Man Remastered"]);
    expect(titles("nier")).toEqual(["NieR:Automata"]);
    expect(titles("007")).toEqual(["007 First Light"]);
  });
  it("finds nothing for nothing, or for something else", () => {
    expect(titles("  ")).toEqual([]);
    expect(titles("fortnite")).toEqual([]);
    expect(titles("tomb raider fortnite")).toEqual([]);
  });
  it("is only a little forgiving", () => {
    expect(almost("rider", "raider")).toBe(true);
    expect(almost("raidr", "raider")).toBe(true);
    expect(almost("raxder", "raider")).toBe(true);
    expect(almost("cat", "car")).toBe(false);
    expect(almost("shadow", "window")).toBe(false);
  });
});

describe("games from the database", () => {
  const row: ApiGame = { slug: "control-ultimate-edition", title: "Control Ultimate Edition", genres: ["Action", "Indie", "Racing"], installed: true, rating: 4.4, ratingsCount: 73687, launchers: [{ id: "steam", name: "Steam", needs: [] }], plan: "performance" };
  it("keeps what the site shows", () => {
    expect(toCloudGame(row)).toMatchObject({ rating: "4.4 (74K)", genres: ["Action", "Racing"], plan: "performance" });
    expect(canStart(toCloudGame(row))).toBe(true);
    expect(canStart(toCloudGame({ ...row, launchers: [] }))).toBe(false);
    expect(toCloudGame({ ...row, launchers: [], problem: "It isn't fully downloaded yet." }).problem).toBe("It isn't fully downloaded yet.");
    expect(canStart(undefined)).toBe(false);
    expect(filterGenres(["Racing", "Sports", "Simulation"], ["All", "Sports", "Action"])).toEqual(["Sports"]);
  });
  it("finds the same slug the database made from the title", () => {
    for (const [title, slug] of [["Watch_Dogs 2", "watch-dogs-2"], ["Assassin's Creed Shadows", "assassins-creed-shadows"], ["NieR:Automata", "nier-automata"], ["Marvel's Spider-Man Remastered", "marvel-s-spider-man-remastered"]]) expect([slug, resolveSlug(title)]).toEqual([slug, slug]);
    expect(slugify("Grand Theft Auto III – The Definitive Edition")).toBe("grand-theft-auto-iii-the-definitive-edition");
  });
  it("says when and how long someone played", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    expect(ago("2026-12-24T11:59:30Z", now)).toBe("just now");
    expect(ago("2026-12-24T09:00:00Z", now)).toBe("3 h ago");
    expect(ago("2026-12-23T10:00:00Z", now)).toBe("yesterday");
    expect(playedText(45)).toBe("45M");
    expect(playedText(90)).toBe("1.5H");
    expect(playedText(120)).toBe("2H");
  });
});

describe("launch steps", () => {
  const l = (state: LaunchView["state"], attempt = 1): LaunchView => ({ state, attempt, launcher: { id: "epic", name: "Epic Games" }, needs: [], message: "", canRetry: false });
  const states = (v: LaunchView) => launchSteps(v, "HITMAN").map((s) => s.state);
  it("shows what is done, what happens and what the player has to do", () => {
    expect(states(l("queued"))).toEqual(["now", "later", "later"]);
    expect(states(l("sign_in"))).toEqual(["done", "ask", "later"]);
    expect(states(l("starting"))).toEqual(["done", "done", "now"]);
    expect(states(l("running"))).toEqual(["done", "done", "done"]);
    // Ubisoft Connect doesn't say whether someone is signed in: that step isn't ticked off
    expect(states({ ...l("starting"), signInKnown: false })).toEqual(["done", "ask", "later"]);
    expect(states({ ...l("running"), signInKnown: false })).toEqual(["done", "done", "done"]);
    expect(launchSteps(l("starting", 2), "HITMAN")[2].label).toBe("Starting HITMAN again");
  });
});
