import { describe, it, expect } from "vitest";
import { applyDsiEmphasis, dsiSessionReadFor, imtpValueThirds, DSI_SESSION_RULE } from "../dsiRule";
import type { DsiCoverageInput } from "../deriveDsi";
import type { SessionBlock } from "../types";

const TODAY = "2026-12-08";
const t = (cmj: number, imtp: number, date = "2026-12-04"): DsiCoverageInput => ({ cmjPeakForceN: cmj, imtpPeakForceN: imtp, cmjTestDate: date, imtpTestDate: date });
const team = new Map<string, DsiCoverageInput>([
  ["low", t(2000, 4000)], // 0.50
  ["a", t(2400, 4000)], // 0.60
  ["mid", t(2600, 4000)], // 0.65
  ["b", t(2800, 4000)], // 0.70
  ["high", t(3400, 4000)], // 0.85
]);

const heavy = (reps = "3", intensity = "80–85% 1RM"): SessionBlock[] => [{
  type: "STRENGTH", titleEN: "Strength", titleIS: "Styrkur",
  exercises: [{ exerciseId: "ex_back_squat", nameEN: "Back squat", nameIS: "Bak-hnébeygja", category: "COMPOUND_STRENGTH", dose: { sets: 4, reps, intensity } }],
} as unknown as SessionBlock];

describe("dsiSessionReadFor", () => {
  it("reads thirds within the team from fresh tests", () => {
    expect(dsiSessionReadFor("low", team, TODAY)?.tier).toBe("ballistic");
    expect(dsiSessionReadFor("mid", team, TODAY)?.tier).toBe("concurrent");
    expect(dsiSessionReadFor("high", team, TODAY)?.tier).toBe("max_strength");
  });
  it("needs 4 tested team-mates and fresh tests", () => {
    const small = new Map([...team].slice(0, 3));
    expect(dsiSessionReadFor("low", small, TODAY)).toBeNull();
    const stale = new Map(team); stale.set("low", t(2000, 4000, "2025-05-16"));
    expect(dsiSessionReadFor("low", stale, TODAY)).toBeNull();
  });
});

describe("applyDsiEmphasis", () => {
  it("low DSI: 5 points lighter and fast, same sets and reps", () => {
    const b = heavy();
    const said = applyDsiEmphasis(b, { tier: "ballistic", ratio: 0.5, squadN: 5, testDate: "2026-12-04" });
    const d = b[0].exercises[0].dose;
    expect(d.intensity).toBe("75–80% 1RM");
    expect([d.sets, d.reps]).toEqual([4, "3"]);
    expect(said[0].ruleId).toBe(DSI_SESSION_RULE);
  });
  it("adds its cue after a cue that ends in a full stop without doubling it", () => {
    const b = heavy();
    b[0].exercises[0].dose.cue = "Cluster: 3 reps, 25s pause, repeat as singles within set.";
    applyDsiEmphasis(b, { tier: "ballistic", ratio: 0.5, squadN: 5, testDate: null });
    expect(b[0].exercises[0].dose.cue).toBe("Cluster: 3 reps, 25s pause, repeat as singles within set. Move the bar as fast as you can on every rep");
  });
  it("high DSI: 3 points heavier, top at 90, only up to 4 reps a set", () => {
    const b = heavy("3", "85–88% 1RM");
    applyDsiEmphasis(b, { tier: "max_strength", ratio: 0.85, squadN: 5, testDate: null });
    expect(b[0].exercises[0].dose.intensity).toBe("88–90% 1RM");
    const five = heavy("5");
    expect(applyDsiEmphasis(five, { tier: "max_strength", ratio: 0.85, squadN: 5, testDate: null })).toEqual([]);
  });
  it("leaves the middle third, light methods and goal-plan lifts alone", () => {
    expect(applyDsiEmphasis(heavy(), { tier: "concurrent", ratio: 0.65, squadN: 5, testDate: null })).toEqual([]);
    expect(applyDsiEmphasis(heavy("3", "70% 1RM"), { tier: "ballistic", ratio: 0.5, squadN: 5, testDate: null })).toEqual([]);
    const g = heavy();
    (g[0].exercises[0] as unknown as { goalPlan: unknown }).goalPlan = { quality: "max_strength", week: 2 };
    expect(applyDsiEmphasis(g, { tier: "ballistic", ratio: 0.5, squadN: 5, testDate: null })).toEqual([]);
  });

  it("low DSI with fast early RFD (upper third): heavy lift unchanged, the why says so", () => {
    const b = heavy();
    const said = applyDsiEmphasis(b, { tier: "ballistic", ratio: 0.72, squadN: 16, testDate: null, fastRfd: { rfd100: 11890, upperCut: 6500, n: 16 } });
    expect(b[0].exercises[0].dose.intensity).toBe("80–85% 1RM");
    expect(said[0].actionEN).toMatch(/unchanged/);
  });
});

describe("dsiSessionReadFor with RFD", () => {
  it("marks fast early RFD in the upper third", () => {
    const t = new Map(team);
    const rfd = [3000, 4000, 5000, 6000, 12000];
    [...t.keys()].forEach((k, i) => t.set(k, { ...t.get(k)!, imtpRfd100Ns: rfd[i] }));
    // "low" (first) has 3000, "high" (last) has 12000
    expect(dsiSessionReadFor("low", t, TODAY)?.fastRfd).toBeUndefined();
    expect(dsiSessionReadFor("high", t, TODAY)?.fastRfd?.rfd100).toBe(12000);
  });
});

describe("fast RFD uses the same team pool and the 8-week rule (2026-12-05)", () => {
  const rfd = [3000, 4000, 5000, 6000, 12000];
  const withRfd = () => { const t = new Map(team); [...t.keys()].forEach((k, i) => t.set(k, { ...t.get(k)!, imtpRfd100Ns: rfd[i] })); return t; };
  it("a pull test older than 8 weeks gives no fast-RFD exception", () => {
    const t = withRfd();
    t.set("high", { ...t.get("high")!, imtpTestDate: "2026-09-01" }); // 98 days, still a fresh DSI read
    expect(dsiSessionReadFor("high", t, TODAY)?.tier).toBeDefined();
    expect(dsiSessionReadFor("high", t, TODAY)?.fastRfd).toBeUndefined();
  });
  it("the upper third counts every pull test, also players with no jump test", () => {
    const t = withRfd();
    // Two pull-only players with fast RFD move the upper edge above 12,000 → no exception for "high".
    t.set("p1", { cmjPeakForceN: null, imtpPeakForceN: 4000, imtpTestDate: "2026-12-04", imtpRfd100Ns: 15000 });
    t.set("p2", { cmjPeakForceN: null, imtpPeakForceN: 4000, imtpTestDate: "2026-12-04", imtpRfd100Ns: 16000 });
    t.set("p3", { cmjPeakForceN: null, imtpPeakForceN: 4000, imtpTestDate: "2026-12-04", imtpRfd100Ns: 17000 });
    expect(dsiSessionReadFor("high", t, TODAY)?.fastRfd).toBeUndefined();
    expect(imtpValueThirds(t, "imtpRfd100Ns", TODAY)?.n).toBe(8);
  });
});
