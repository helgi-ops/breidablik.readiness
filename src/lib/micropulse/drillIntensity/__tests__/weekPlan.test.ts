import { describe, expect, it } from "vitest";
import { firstOpenDay, weekPlanRead, type CandidateDrill } from "../weekPlan";

// Week of Mon 1 Feb 2027, match Sat 6 Feb: MD-3 = Wed 3, MD-2 = Thu 4.
const base = { today: "2027-02-02", through: "2027-02-01", nextMatch: "2027-02-06", weekEnd: "2027-02-07" };
const players = [
  { id: "a", run: 0.1 }, { id: "b", run: 0.2 }, { id: "c", run: 0.3 }, { id: "d", run: 0.6 },
];
const L11: CandidateDrill = { id: "L11", name: "SSG 10v10", code: "L11", kind: "ssg", setMin: 8, measured: { hsrPct: 90, imaPct: 110, type: "locomotive", runs: 4 } };
const P08: CandidateDrill = { id: "P08", name: "Rondo", code: "P08", kind: "possession", setMin: 4, measured: { hsrPct: 10, imaPct: 270, type: "mechanical", runs: 5 } };
const R01: CandidateDrill = { id: "R01", name: "Tempo", code: null, kind: "running", setMin: 6, measured: { hsrPct: 160, imaPct: 40, type: "locomotive", runs: 2 } };
const WU: CandidateDrill = { id: "WU", name: "Warm-up", code: null, kind: "warmup", setMin: 10, measured: { hsrPct: 80, imaPct: 50, type: "locomotive", runs: 9 } };

describe("weekPlanRead", () => {
  it("adds the planned sessions ahead and leaves past or after-match ones out", () => {
    const r = weekPlanRead({ ...base, players, candidates: [], sessions: [
      { id: "s1", date: "2027-02-03", name: "MD-3", items: [{ key: "1", name: "L11", minutes: 16, measured: L11.measured }] },
      { id: "s0", date: "2027-02-01", name: "old", items: [{ key: "1", name: "L11", minutes: 90, measured: L11.measured }] },
      { id: "s9", date: "2027-02-06", name: "match day", items: [{ key: "1", name: "L11", minutes: 90, measured: L11.measured }] },
    ] })!;
    expect(r.sessions.map((s) => s.id)).toEqual(["s1"]);
    expect(r.sessions[0].run).toBe(0.16); // 0.9 × 16 / 90
    expect(r.after.under).toEqual(["a", "b", "c"]); // 0.26, 0.36, 0.46 < 0.5
    expect(r.verdict.en).toMatch(/With the 1 planned session, 3 of 4 players would still be under half a match/);
  });

  it("suggests a running drill on MD-3 in whole sets, steady drills first, never a warm-up or a mechanical drill", () => {
    const r = weekPlanRead({ ...base, players, sessions: [], candidates: [P08, R01, WU, L11] })!;
    const s = r.suggestion!;
    expect(s.day).toBe("2027-02-03");
    expect(s.md).toBe("MD-3");
    expect(s.gap).toBe(0.3); // median of 0.4, 0.3, 0.2
    expect(s.options.map((o) => o.id)).toEqual(["L11", "R01"]); // steady first, then the most running; no P08, no warm-up
    const o = s.options[0];
    expect([o.sets, o.minutes, o.run]).toEqual([4, 32, 0.32]); // 0.3 × 90 / 0.9 = 30 min → 4 × 8
    expect(o.reach).toBe(2); // b 0.52, c 0.62; a 0.42 short
    expect(o.lot).toBe(true);
    expect(s.counterfactual.en).toBe("If 4×8 min of L11 is added on Wednesday 3.2. (MD-3), 2 of the 3 still under would reach half a match.");
    expect(s.counterfactual.is).toBe("Ef 4×8 mín af L11 bætist við á miðvikudag 3.2. (MD-3) næðu 2 af þeim 3 sem eru enn undir hálfum leik.");
  });

  it("names the session already planned that day, and moves to MD-2 when MD-3 is past", () => {
    const r = weekPlanRead({ ...base, today: "2027-02-04", through: "2027-02-03", players, candidates: [L11],
      sessions: [{ id: "s2", date: "2027-02-04", name: "Thu MD-2", items: [] }] })!;
    expect(r.suggestion?.md).toBe("MD-2");
    expect(r.suggestion?.session).toEqual({ id: "s2", name: "Thu MD-2" });
  });

  it("says top-up after the match when no running day is left", () => {
    const r = weekPlanRead({ ...base, today: "2027-02-05", through: "2027-02-04", players, candidates: [L11], sessions: [] })!;
    expect(r.suggestion).toBeNull();
    expect(r.note?.en).toMatch(/top-up after the match/);
  });

  it("suggests nothing when everyone reaches the line", () => {
    const r = weekPlanRead({ ...base, players: [{ id: "a", run: 0.7 }], candidates: [L11], sessions: [] })!;
    expect(r.suggestion).toBeNull();
    expect(r.note).toBeNull();
    expect(r.verdict.en).toMatch(/already has half a match/);
  });

  it("is null without players and opens the day after the data", () => {
    expect(weekPlanRead({ ...base, players: [], candidates: [], sessions: [] })).toBeNull();
    expect(firstOpenDay("2027-02-02", "2027-02-02")).toBe("2027-02-03");
    expect(firstOpenDay("2027-02-04", "2027-02-01")).toBe("2027-02-04");
  });
});
