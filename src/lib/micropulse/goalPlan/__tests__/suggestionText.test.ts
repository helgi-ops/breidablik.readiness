import { describe, expect, it } from "vitest";
import { buildDsiOverview } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import type { DsiCoverageInput } from "@/lib/micropulse/strengthProgramming/deriveDsi";
import {
  suggestionDetail, suggestionGroups, suggestionMethod, suggestionRows, suggestionVerdict, testDate, type SuggestionWire,
} from "../suggestionText";

const TODAY = "2026-12-07";
const t = (cmj: number | null, imtp: number | null, cmjDate = "2026-12-02", trials = 3): DsiCoverageInput => ({
  cmjPeakForceN: cmj, imtpPeakForceN: imtp, cmjTestDate: cmj == null ? null : cmjDate, imtpTestDate: imtp == null ? null : "2026-12-04",
  cmjTrialCount: cmj == null ? null : trials, imtpTrialCount: imtp == null ? null : trials,
});
const team = new Map<string, DsiCoverageInput>([
  ["a", t(1800, 3000)], // 0.60 lower
  ["b", t(1900, 2900)], // 0.66
  ["c", t(2000, 2800)], // 0.71
  ["d", t(2100, 2700)], // 0.78
  ["e", t(2200, 2600)], // 0.85
  ["f", t(2300, 2500)], // 0.92 upper
  ["g", t(2000, null)], // no pull
  ["h", t(2000, 2500, "2025-12-02")], // jump test a year and 5 days old
]);
const roster = [..."abcdefgh"].map((id) => ({ id, full_name: `Player ${id.toUpperCase()}` }));
const o = buildDsiOverview(team, roster, TODAY);

const sug = (goal: SuggestionWire["goal"], extra: Partial<SuggestionWire> = {}): SuggestionWire => ({
  goal, reasonEN: "Your force-plate tests show X.", reasonIS: "Kraftplötuprófin þín sýna X.", cmjDate: "2026-12-02", imtpDate: "2026-12-04",
  basis: "dsi", tested: 6, confidence: "high", source: "DSI source", ...extra,
});
const suggestions = { a: sug("explosive"), f: sug("max_strength", { borderline: true }), b: sug("max_strength", { basis: "imtp", confidence: "moderate" }) };
const rows = suggestionRows(o, suggestions, { f: { id: "plan-1", quality: "max_strength", status: "approved" } });
const row = (id: string) => rows.find((r) => r.player.playerId === id)!;

describe("groups and verdict", () => {
  it("every roster player lands in exactly one group, suggested goals first", () => {
    const g = suggestionGroups(rows, "EN");
    expect(g.map((x) => x.key)).toEqual(["explosive", "max_strength", "none", "missing"]);
    expect(g.flatMap((x) => x.rows).length).toBe(8);
    expect(g.find((x) => x.key === "missing")!.rows.map((r) => r.player.playerId).sort()).toEqual(["g", "h"]);
    expect(g[0].title).toBe("Explosive power (8-week goal)");
  });
  it("the team in one sentence, EN and IS", () => {
    expect(suggestionVerdict(rows, "EN").headline).toBe("3 of 8 players have a suggested 8-week goal: 1 explosive power, 2 maximal strength. 3 with no clear gap, 2 need a test first.");
    expect(suggestionVerdict(rows, "IS").headline).toBe("3 af 8 leikmönnum eru með tillögu að 8 vikna markmiði: 1 sprengikraftur, 2 hámarksstyrkur. 3 án skýrs bils, 2 þurfa próf fyrst.");
    expect(suggestionVerdict(rows, "EN").scope).toMatch(/nothing reaches a player until you start it/);
  });
});

describe("suggestionDetail", () => {
  it("a DSI suggestion: what decided it, what the player sees, the numbers against the team", () => {
    const d = suggestionDetail(row("a"), o, "EN");
    expect(d.headline).toBe("Suggested: Explosive power (8 weeks).");
    expect(d.decidedBy).toMatch(/jump ÷ pull ratio \(DSI\)/);
    expect(d.playerSees).toBe("Your force-plate tests show X.");
    expect(d.facts[0]).toMatch(/^Jump ÷ pull \(DSI\) 0\.60: force in the jump is 60% of the force in the pull, lower third of the team \(under /);
    expect(d.teamSession).toMatch(/^Meanwhile in the team session .*heavy lift 5 points lighter, moved fast\./);
    expect(d.confidence).toMatch(/^Confidence: high/);
    expect(d.why!.improves.length).toBeGreaterThan(0);
    expect(d.why!.matters.refs).toMatch(/^\(.+\)$/);
    expect(d.borderline).toBeNull();
  });
  it("the pull decided: named, and moderate confidence says provisional", () => {
    const d = suggestionDetail(row("b"), o, "IS");
    expect(d.decidedBy).toMatch(/^Styrkprófið réð/);
    expect(d.confidence).toMatch(/með fyrirvara/);
  });
  it("borderline and an open goal are both said", () => {
    const d = suggestionDetail(row("f"), o, "EN");
    expect(d.borderline).toMatch(/one more test can change/);
    expect(d.openGoal).toMatch(/^Already has an open goal: Maximal strength/);
  });
  it("tested, no suggestion: no clear gap, the player picks", () => {
    const d = suggestionDetail(row("d"), o, "EN");
    expect(d.headline).toBe("No suggestion: no clear gap between jump and strength.");
    expect(d.why).toBeNull();
    expect(d.nextStep).toMatch(/can pick any goal/);
  });
  it("a missing test: says which, and the next step", () => {
    const d = suggestionDetail(row("g"), o, "EN");
    expect(d.headline).toMatch(/^No suggestion yet: no strength test/i);
    expect(d.nextStep).toMatch(/^Do a strength test/);
  });
  it("an old test shows its year, so it never looks recent", () => {
    const d = suggestionDetail(row("h"), o, "EN");
    expect(d.headline).toMatch(/older than 12 months/);
    expect(d.tests[0]).toMatch(/on 2 Dec 2025/);
    expect(d.facts[0]).toMatch(/not counted: a test is too old/);
  });
});

describe("testDate and method", () => {
  it("year only when it is not this year", () => {
    expect(testDate("2026-12-02", TODAY, "EN")).toBe("2 Dec");
    expect(testDate("2025-12-02", TODAY, "IS")).toBe("2. des 2025");
    expect(testDate(null, TODAY, "EN")).toBe("–");
  });
  it("method names the order, the sources and what research does not show", () => {
    const m = suggestionMethod(o, "EN").join(" ");
    expect(m).toMatch(/1\. The strength test first/);
    expect(m).toMatch(/Suchomel 2016/);
    expect(m).toMatch(/not tested in training/);
  });
});
