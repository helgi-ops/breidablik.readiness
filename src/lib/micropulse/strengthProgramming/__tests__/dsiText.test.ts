import { describe, expect, it } from "vitest";
import { buildDsiOverview, type DsiOverviewPlayer } from "../dsiOverview";
import type { DsiCoverageInput } from "../deriveDsi";
import {
  DSI_MISSING, dsiAiFacts, dsiAiNumbersOk, dsiCounterfactual, dsiDoesWhat, dsiPlayerWhy, dsiVerdict,
} from "../dsiText";

const TODAY = "2026-12-04";
const t = (cmj: number | null, imtp: number | null, date = "2026-12-04", trials = 3): DsiCoverageInput => ({
  cmjPeakForceN: cmj, imtpPeakForceN: imtp, cmjTestDate: cmj == null ? null : "2026-11-20", imtpTestDate: imtp == null ? null : date,
  cmjTrialCount: cmj == null ? null : trials, imtpTrialCount: imtp == null ? null : trials,
});
const team = new Map<string, DsiCoverageInput>([
  ["a", t(1800, 3000)], // 0.60
  ["b", t(1900, 2900)], // 0.66
  ["c", t(2000, 2800, "2026-12-04", 2)], // 0.71
  ["d", t(2100, 2700)], // 0.78
  ["e", t(2200, 2600)], // 0.85
  ["f", t(2300, 2500)], // 0.92
  ["g", t(2000, null)],
  ["h", t(null, null)],
  ["i", t(2000, 2500, "2025-10-01")],
]);
const roster = [..."abcdefghi"].map((id) => ({ id, full_name: `Player ${id.toUpperCase()}` }));
const o = buildDsiOverview(team, roster, TODAY);
const by = (id: string) => o.players.find((p) => p.playerId === id)!;

describe("dsiVerdict", () => {
  it("active: counts what the heavy lift does", () => {
    expect(dsiVerdict(o, "EN")).toBe(`6 of 9 players have a read. Heavy lift today: ${o.effects.lighter} lighter and fast, ${o.effects.heavier} heavier, the rest unchanged.`);
    expect(dsiVerdict(o, "IS")).toMatch(/^6 af 9 leikmönnum eru með mælingu\./);
  });
  it("inactive: says how many are missing", () => {
    const s = buildDsiOverview(new Map([...team].slice(0, 3)), roster.slice(0, 3), TODAY);
    expect(dsiVerdict(s, "EN")).toBe("Not enough tests yet: 3 of the 4 players needed have both tests from the last 12 months, so every session is unchanged.");
  });
});

describe("dsiDoesWhat — all five heavy-lift effects", () => {
  const base = by("a");
  const as = (heavyLift: DsiOverviewPlayer["heavyLift"], extra: Partial<DsiOverviewPlayer> = {}) => ({ ...base, heavyLift, ...extra });
  it("words each effect", () => {
    expect(dsiDoesWhat(as("lighter"), o, "EN")).toBe("5 points lighter, moved fast");
    expect(dsiDoesWhat(as("heavier"), o, "EN")).toBe("3 points heavier (top 90%)");
    expect(dsiDoesWhat(as("heavier_strength_first"), o, "EN")).toMatch(/pull per kg in the team's lowest third is read first/);
    expect(dsiDoesWhat(as("kept_fast_rfd", { fastRfd: { rfd100: 9100, upperCut: 8000, n: 6 } }), o, "EN")).toMatch(/^Unchanged: early force .* 9,100 N\/s/);
    expect(dsiDoesWhat(as("unchanged"), o, "IS")).toBe("Óbreytt");
  });
  it("no counterfactual for the exceptions", () => {
    expect(dsiCounterfactual(as("heavier_strength_first"), o, "EN")).toBeNull();
    expect(dsiCounterfactual(by("a"), o, "EN")).toBe(`At ${o.cutoffs!.lower.toFixed(2)} or above → unchanged`);
  });
});

describe("dsiPlayerWhy", () => {
  it("lower third: share of strength, place, lift, what would change it", () => {
    const w = dsiPlayerWhy(by("a"), o, "EN")!;
    expect(w.sharePct).toBe(60);
    expect(w.headline).toBe("Force in the jump is 60% of the force in the pull.");
    expect(w.lines[0]).toMatch(/^Lower third of the team \(under /);
    expect(w.lines[1]).toBe("Heavy lift: 5 points lighter, moved fast.");
    expect(w.lines[2]).toMatch(/or above → unchanged\.$/);
    expect(w.tests[1]).toMatch(/^Pull \(IMTP\): 3,000 N on 4 Dec · 3 trials$/);
    expect(w.confidence.level).toBe("high");
  });
  it("middle third: both edges; fewer than three trials → moderate", () => {
    const w = dsiPlayerWhy(by("c"), o, "IS")!;
    expect(w.lines[0]).toMatch(/^Miðjuþriðjungur liðsins/);
    expect(w.lines.at(-1)).toMatch(/^Undir .* → léttari og hröð; yfir .* → þyngri\.$/);
    expect(w.confidence.level).toBe("moderate");
  });
  it("null without a read", () => {
    expect(dsiPlayerWhy(by("g"), o, "EN")).toBeNull();
  });
});

describe("missing reasons", () => {
  it("has a reason for every status without a read", () => {
    for (const k of ["no_tests", "no_imtp", "no_cmj", "old_test"] as const) expect(DSI_MISSING[k].en.length).toBeGreaterThan(5);
    expect(dsiAiFacts(o).noRead.map((x) => x.why)).toEqual(expect.arrayContaining(["no strength (pull) test", "no jump or strength test", "a test is older than 12 months"]));
  });
});

describe("AI facts and the number guard", () => {
  const f = dsiAiFacts(o);
  it("carries no forces and short names only", () => {
    const s = JSON.stringify(f);
    expect(s).not.toMatch(/3000|2900|"Player A"/);
    expect(f.players[0]).toMatchObject({ name: "Player A.", third: "lower third" });
  });
  it("splits 'unchanged' into players with a read and players without one", () => {
    expect(f.heavyLiftToday).toEqual({ lighter: o.effects.lighter, heavier: o.effects.heavier, unchangedWithARead: 2, unchangedNoRead: 3 });
  });
  it("tells two players with the same first name apart", () => {
    expect(new Set(f.players.map((p) => p.name)).size).toBe(f.players.length);
  });
  it("accepts the rule's numbers, in both languages, and rejects a made-up one", () => {
    expect(dsiAiNumbersOk(`6 of 9 players have a read; Player A. sits at 0.60 (60%), 5 points lighter, top 90%.`, f)).toBe(true);
    expect(dsiAiNumbersOk(`Player A. er með 0,60 og tog frá 4. des.; 12 mánaða regla.`, f)).toBe(true);
    expect(dsiAiNumbersOk(`Player A. should add 7 kg.`, f)).toBe(false);
    expect(dsiAiNumbersOk(`DSI of 0.55.`, f)).toBe(false);
  });
});

describe("a ratio that ties with an edge at 2 decimals", () => {
  it("prints both to 3 decimals so 0.81 is never 'over 0.81'", () => {
    const p = { ...by("f"), tier: "max_strength" as const, ratio: 0.81, ratioFine: 0.812, middleFrom: 0.81 };
    const oo = { ...o, cutoffs: { lower: 0.77, upper: 0.81 }, cutoffsFine: { lower: 0.768, upper: 0.808 } };
    const w = dsiPlayerWhy(p, oo, "EN")!;
    expect(w.lines[0]).toBe("Upper third of the team (over 0.808): already uses the strength fast. Ratio: 0.812.");
    expect(dsiCounterfactual(p, oo, "IS")).toBe("Við 0,808 eða lægra → óbreytt");
  });
});

describe("short names and dates with a year", () => {
  it("two players with the same first name get the last name's initial", async () => {
    const { dsiShortNames } = await import("../dsiText");
    const m = dsiShortNames([
      { playerId: "1", name: "Anton Ari Einarsson" }, { playerId: "2", name: "Anton Logi Lúðvíksson" }, { playerId: "3", name: "Aron Bjarki Jósepsson" },
    ]);
    expect([m.get("1"), m.get("2"), m.get("3")]).toEqual(["Anton E.", "Anton L.", "Aron"]);
  });
  it("a date from another year shows its year; this year's does not", async () => {
    const { dsiFmt } = await import("../dsiText");
    expect(dsiFmt("EN", "2026-12-07").dm("2025-12-02")).toBe("2 Dec 2025");
    expect(dsiFmt("EN", "2026-12-07").dm("2026-12-02")).toBe("2 Dec");
    expect(dsiFmt("IS", "2026-12-07").dm("2025-12-02")).toBe("2.12.2025");
    expect(dsiFmt("IS", "2026-12-07").dm("2026-12-02")).toBe("2.12.");
    expect(dsiFmt("EN").dm("2025-12-02")).toBe("2 Dec");
  });
});
