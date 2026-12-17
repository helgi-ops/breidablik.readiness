import { describe, expect, it } from "vitest";
import { buildDsiOverview, imtpForceTimeFor } from "../dsiOverview";
import { dsiSessionReadFor } from "../dsiRule";
import type { DsiCoverageInput } from "../deriveDsi";

const TODAY = "2026-12-04";
const t = (cmj: number | null, imtp: number | null, date = "2026-12-04", cmjDate = "2026-11-20"): DsiCoverageInput => ({
  cmjPeakForceN: cmj, imtpPeakForceN: imtp, cmjTestDate: cmj == null ? null : cmjDate, imtpTestDate: imtp == null ? null : date,
});

const team = new Map<string, DsiCoverageInput>([
  ["a", t(1800, 3000)], // 0.60
  ["b", t(1900, 2900)], // 0.66
  ["c", t(2000, 2800)], // 0.71
  ["d", t(2100, 2700)], // 0.78
  ["e", t(2200, 2600)], // 0.85
  ["f", t(2300, 2500)], // 0.92
  ["g", t(2000, null)], // no IMTP
  ["h", t(null, null)], // no tests
  ["i", t(2000, 2500, "2025-10-01")], // IMTP older than 12 months
]);
const roster = [..."abcdefghi"].map((id) => ({ id, full_name: `Player ${id.toUpperCase()}` }));

describe("buildDsiOverview", () => {
  const o = buildDsiOverview(team, roster, TODAY);

  it("gives every read player the same third as the daily session", () => {
    for (const p of o.players.filter((x) => x.tier)) {
      expect(p.tier).toBe(dsiSessionReadFor(p.playerId, team, TODAY)?.tier);
    }
    expect(o.squadN).toBe(6);
    expect(o.active).toBe(true);
    expect(o.counts).toEqual({ ballistic: 2, concurrent: 2, max_strength: 2, missing: 3 });
  });

  it("carries IMTP RFD for context and the reference source", () => {
    const withRfd = new Map(team);
    withRfd.set("a", { ...team.get("a")!, imtpRfd100Ns: 6100, imtpRfd200Ns: 5200 });
    const r = buildDsiOverview(withRfd, roster, TODAY);
    expect(r.players.find((p) => p.playerId === "a")).toMatchObject({ imtpRfd100Ns: 6100, imtpRfd200Ns: 5200, tier: o.players.find((p) => p.playerId === "a")!.tier });
    expect(r.players.find((p) => p.playerId === "b")).toMatchObject({ imtpRfd100Ns: null });
    expect(r.rfdEvidence).toMatch(/Beckham 2013/);
  });

  it("says why a player has no read", () => {
    const by = Object.fromEntries(o.players.map((p) => [p.playerId, p.status]));
    expect(by).toMatchObject({ g: "no_imtp", h: "no_tests", i: "old_test", a: "read" });
  });

  it("gives the counterfactual edge for the outer thirds only", () => {
    const by = Object.fromEntries(o.players.map((p) => [p.playerId, p]));
    expect(by.a.middleFrom).toBe(o.cutoffs!.lower);
    expect(by.f.middleFrom).toBe(o.cutoffs!.upper);
    expect(by.c.middleFrom).toBeNull();
  });

  it("is inactive under four fresh tests", () => {
    const small = new Map([...team].slice(0, 3));
    const s = buildDsiOverview(small, roster.slice(0, 3), TODAY);
    expect(s.active).toBe(false);
    expect(s.players.every((p) => p.tier == null)).toBe(true);
  });
});

describe("imtpForceTimeFor (Total Player Analysis)", () => {
  const m = new Map<string, DsiCoverageInput>([
    ["a", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRfd100Ns: 3000, imtpForce100N: 900 }],
    ["b", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRfd100Ns: 5000, imtpForce100N: 1100 }],
    ["c", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRfd100Ns: 6000, imtpForce100N: 1300 }],
    ["old", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2024-12-01", imtpRfd100Ns: 9000, imtpForce100N: 2000 }],
    ["none", { cmjPeakForceN: 2000, imtpPeakForceN: null }],
  ]);
  it("the player's values beside the median of fresh tests only", () => {
    const ft = imtpForceTimeFor("a", m, TODAY)!;
    expect(ft.values.imtpRfd100Ns).toBe(3000);
    expect(ft.teamMedian).toMatchObject({ imtpRfd100Ns: 5000, imtpForce100N: 1100, imtpRfd50Ns: null });
    expect(ft.values.imtpPeakForceN).toBe(2500);
    expect(ft.teamMedian.imtpPeakForceN).toBe(2500);
    expect(ft.teamN).toBe(3);
    expect(ft.old).toBe(false);
    expect(imtpForceTimeFor("old", m, TODAY)!.old).toBe(true);
    expect(imtpForceTimeFor("none", m, TODAY)).toBeNull();
  });

  it("only 3 fresh pull tests → no RFD third, nobody flagged", () => {
    expect(imtpForceTimeFor("a", m, TODAY)!.rfdLowThird).toBeNull();
  });

  it("4+ fresh pull tests → the lowest third is flagged on TPA and the DSI page alike", () => {
    const m4 = new Map(m);
    m4.set("d", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRfd100Ns: 7000 });
    expect(imtpForceTimeFor("a", m4, TODAY)!.rfdLowThird).toMatchObject({ n: 4, inSession: true });
    expect(imtpForceTimeFor("c", m4, TODAY)!.rfdLowThird).toBeNull();
    const o = buildDsiOverview(m4, [...m4.keys()].map((id) => ({ id, full_name: id })), TODAY);
    expect(o.rfdCut?.n).toBe(4);
    expect(o.players.find((p) => p.playerId === "a")!.rfdLowThird).toEqual({ inSession: true });
    expect(o.players.find((p) => p.playerId === "d")!.rfdLowThird).toBeNull();
  });

  it("pull per kg: lowest third flagged on TPA and the page alike", () => {
    const k = new Map<string, DsiCoverageInput>([
      ["a", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRelNkg: 24, imtpRfd100Ns: 5000 }],
      ["b", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRelNkg: 27, imtpRfd100Ns: 5000 }],
      ["c", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRelNkg: 30, imtpRfd100Ns: 5000 }],
      ["d", { cmjPeakForceN: null, imtpPeakForceN: 2500, imtpTestDate: "2026-12-04", imtpRelNkg: 33, imtpRfd100Ns: 5000 }],
    ]);
    expect(imtpForceTimeFor("a", k, TODAY)!.relLowThird).toMatchObject({ value: 24, lower: 27, n: 4, inSession: true });
    const o = buildDsiOverview(k, [...k.keys()].map((id) => ({ id, full_name: id })), TODAY);
    expect(o.relCut).toEqual({ lower: 27, n: 4 });
    expect(o.players.find((p) => p.playerId === "a")).toMatchObject({ imtpRelNkg: 24, relLowThird: { inSession: true } });
    expect(o.players.find((p) => p.playerId === "b")!.relLowThird).toBeNull();
  });
});

describe("buildDsiOverview — what the heavy lift really does", () => {
  it("shows the session's own order: strength first, DSI third, fast-RFD exception", () => {
    const rfd: Record<string, number> = { a: 12000, b: 3000, c: 4000, d: 5000, e: 6000, f: 7000 };
    const nkg: Record<string, number> = { a: 36, b: 26, c: 35, d: 34, e: 33, f: 32 };
    const m = new Map(team);
    for (const id of Object.keys(rfd)) m.set(id, { ...team.get(id)!, imtpRfd100Ns: rfd[id], imtpRelNkg: nkg[id] });
    const r = buildDsiOverview(m, roster, TODAY);
    const by = (id: string) => r.players.find((p) => p.playerId === id)!;
    expect(by("a").tier).toBe("ballistic");
    expect(by("a").heavyLift).toBe("kept_fast_rfd"); // low DSI, early force in the upper third
    expect(by("a").fastRfd?.rfd100).toBe(12000);
    expect(by("b").tier).toBe("ballistic");
    expect(by("b").heavyLift).toBe("heavier_strength_first"); // weakest pull per kg → read first
    expect(by("c").heavyLift).toBe("unchanged");
    expect(by("f").heavyLift).toBe("heavier");
    expect(r.effects).toEqual({ lighter: 0, heavier: 3, unchanged: 6 });
  });
  it("without RFD or per-kg values: the DSI third alone", () => {
    const r = buildDsiOverview(team, roster, TODAY);
    expect(r.players.find((p) => p.playerId === "a")!.heavyLift).toBe("lighter");
    expect(r.effects).toEqual({ lighter: 2, heavier: 2, unchanged: 5 });
  });
});
