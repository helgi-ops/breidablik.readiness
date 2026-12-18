import { describe, expect, it } from "vitest";
import { compareWithLast, type ProfileMetricInput } from "../buildPlayerProfile";
import { buildTeamRetests } from "../teamRetests";

const TODAY = "2026-12-07";
const jump = (h: Array<[string, number]>): ProfileMetricInput => ({
  copyKey: "cmj_height", key: "cmj_height", how: "", unit: "cm", decimals: 1, lowerIsBetter: false,
  history: h.map(([date, value]) => ({ date, value })),
  change: { pct: 3.2, by: "Carroll 2019", source: "" },
});
const sprint = (h: Array<[string, number]>): ProfileMetricInput => ({
  copyKey: "sprint_10m", key: "sprint_10m", how: "", unit: "s", decimals: 2, lowerIsBetter: true,
  history: h.map(([date, value]) => ({ date, value })),
  change: { pct: 3, by: "Altmann 2019", source: "" },
});
const groin = (h: Array<[string, number]>): ProfileMetricInput => ({
  copyKey: "groin", key: "groin", how: "", unit: "N", decimals: 0, lowerIsBetter: false,
  history: h.map(([date, value]) => ({ date, value })),
});

describe("compareWithLast — one rule for My profile and the coach", () => {
  it("better / same / worse against the mark, newest vs the one before", () => {
    expect(compareWithLast(jump([["2026-11-01", 40], ["2026-12-04", 41.5]]))!.status).toBe("better");
    expect(compareWithLast(jump([["2026-11-01", 40], ["2026-12-04", 40.3]]))!.status).toBe("same"); // under 0.5 cm
    expect(compareWithLast(jump([["2026-11-01", 40], ["2026-12-04", 38]]))!.status).toBe("worse");
    // Only the test before counts, not the best ever.
    expect(compareWithLast(jump([["2026-10-01", 45], ["2026-11-01", 40], ["2026-12-04", 41.5]]))!.status).toBe("better");
  });
  it("lower is better for times", () => {
    const r = compareWithLast(sprint([["2026-11-01", 1.8], ["2026-12-04", 1.72]]))!;
    expect(r.status).toBe("better");
    expect(r.days).toBe(33);
    expect(compareWithLast(sprint([["2026-11-01", 1.8], ["2026-12-04", 1.77]]))!.status).toBe("same"); // 1.7% < 3%
  });
  it("no mark: changed, not judged; identical: same; one test: first", () => {
    expect(compareWithLast(groin([["2026-11-01", 400], ["2026-12-04", 440]]))!.status).toBe("changed");
    expect(compareWithLast(groin([["2026-11-01", 400], ["2026-12-04", 400]]))!.status).toBe("same");
    expect(compareWithLast(groin([["2026-12-04", 400]]))!.status).toBe("first");
  });
  it("a test the test profile knows is read against its noise: real at 2×, likely at 1× (2026-12-18)", () => {
    const j = (h: Array<[string, number]>, pairs?: Array<[number, number]>) => ({ ...jump(h), noiseMetric: "cmj_jump_height" as const, pairs });
    // provisional noise for jump height = 3.9% → real from 7.8%
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 41.5]]))!.status).toBe("same");
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 41.6]]))!.status).toBe("likely_better");
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 43.2]]))!.status).toBe("better");
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 38.4]]))!.status).toBe("likely_worse");
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 36.8]]))!.status).toBe("worse");
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 43.2]]))!.mark).toMatchObject({ pct: 7.8, by: "Hopkins 2000" });
    // 10+ repeat pairs with little noise: the measured noise is used, and a smaller change is real
    const tight: Array<[number, number]> = Array.from({ length: 12 }, (_, i) => [40, 40 + (i % 2 ? 0.2 : -0.2)]);
    expect(compareWithLast(j([["2026-11-01", 40], ["2026-12-04", 41.5]], tight))!.status).toBe("better");
  });
  it("top speed from GPS is not a test", () => {
    expect(compareWithLast({ ...jump([["2026-12-04", 30]]), valueOverride: { value: 30, date: "2026-12-04" } })).toBeNull();
  });
});

describe("buildTeamRetests", () => {
  const players = [
    { id: "a", name: "Anton Ari Einarsson", metrics: [jump([["2026-11-01", 40], ["2026-12-04", 38]]), sprint([["2026-11-01", 1.8], ["2026-12-04", 1.72]])] },
    { id: "b", name: "Anton Logi Lúðvíksson", metrics: [jump([["2026-11-01", 40], ["2026-12-04", 41.5]])] },
    { id: "c", name: "Aron Bjarki", metrics: [jump([["2026-11-01", 40], ["2026-12-04", 40.2]]), groin([["2026-11-01", 400], ["2026-12-04", 440]])] },
    { id: "d", name: "Damir M", metrics: [jump([["2026-12-04", 39]])] },
    { id: "e", name: "Oliver S", metrics: [jump([["2026-01-01", 39], ["2026-06-01", 41]])] }, // outside 30 days
  ];

  it("the verdict counts retests in the window; first tests are not retests", () => {
    const t = buildTeamRetests(players, TODAY, "EN", 30);
    expect(t.verdict).toBe("4 retests in the last 30 days (3 players): 2 real improvement, 1 within noise, 1 real drop.");
    expect(t.notTested).toBe(1);
    expect(t.facts[0]).toBe("Real drop: Jump height (CMJ): Anton E. It can be fatigue, less training or test noise: retest before drawing a conclusion.");
    expect(t.facts[2]).toMatch(/1 difference on tests with no mark \(Groin squeeze \(ForceFrame\)\) is shown but not counted\.$/);
    expect(t.facts[1]).toBe("Real improvement: 10 m sprint: Anton E.; Jump height (CMJ): Anton L.");
  });
  it("rows: worse first, change words, mark line naming who set it", () => {
    const t = buildTeamRetests(players, TODAY, "EN", 30);
    const j = t.tests.find((x) => x.key === "cmj_height")!;
    expect(j.rows.map((r) => r.status)).toEqual(["worse", "better", "same", "first"]);
    expect(j.rows[0].change).toBe("2.0 cm lower");
    expect(j.rows[0].pct).toBe("−5.0%");
    expect(j.markLine).toBe("Better or worse = a change of more than 3.2% since the last test (Carroll 2019). Less than that = the same.");
    const s = t.tests.find((x) => x.key === "sprint_10m")!;
    expect(s.rows[0].change).toBe("0.08 s faster");
    expect(s.markLine).toMatch(/more than 3% since the last test \(Altmann 2019\)/);
    expect(t.tests.find((x) => x.key === "groin")!.markLine).toMatch(/^No mark exists/);
  });
  it("Icelandic: decimal comma, Icelandic names and words", () => {
    const t = buildTeamRetests(players, TODAY, "IS", 30);
    expect(t.verdict).toBe("4 endurpróf síðustu 30 daga (3 leikmenn): 2 raunveruleg framför, 1 innan sveiflu, 1 raunveruleg lækkun.");
    const j = t.tests.find((x) => x.key === "cmj_height")!;
    expect(j.name).toBe("Stökkhæð (CMJ)");
    expect(j.rows[0].change).toBe("2,0 cm lægra");
    expect(t.tests.find((x) => x.key === "sprint_10m")!.rows[0].change).toBe("0,08 s hraðari");
  });
  it("a wider window brings older retests in; nothing in the window says so", () => {
    expect(buildTeamRetests(players, TODAY, "EN", 365).verdict).toMatch(/^5 retests/);
    expect(buildTeamRetests([players[4]], TODAY, "EN", 30).verdict).toBe("No tests in the last 30 days.");
    expect(buildTeamRetests([players[3]], TODAY, "EN", 30).verdict).toBe("No retests in the last 30 days: 1 first test, the comparison comes with the next test.");
  });
});

describe("the player's card carries the same status", async () => {
  const { buildProfileCard } = await import("../buildPlayerProfile");
  it("worse on the card, and the fact sentence is unchanged", () => {
    const c = buildProfileCard(jump([["2026-11-01", 40], ["2026-12-04", 38]]), TODAY)!;
    expect(c.retest).toBe("worse");
    expect(c.facts[0]).toBe("2.0 cm lower since your last test (1 Nov 2026): more than the usual difference between two tests.");
    expect(buildProfileCard(groin([["2026-11-01", 400], ["2026-12-04", 440]]), TODAY)!.retest).toBe("changed");
  });
});
