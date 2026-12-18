import { describe, expect, it } from "vitest";
import { powerRetestsFrom } from "../powerRetest";
import { retestCell, retestMethod, retestPlayerLines, retestRowLine, retestTeamLines, rowRetest } from "../powerRetestText";
import { buildPowerTable } from "../relPower";
import type { DsiCoverageInput } from "../deriveDsi";

const cmj = (date: string, cm: number, wkg: number, w: number) => ({ date, jumpHeightCm: cm, rsiMod: null, relPeakPowerWkg: wkg, peakPowerW: w });
const pull = (date: string, nkg: number, n: number) => ({ date, relPeakForceNkg: nkg, peakForceN: n });
const input = (cmjs: ReturnType<typeof cmj>[], pulls: ReturnType<typeof pull>[]): DsiCoverageInput => ({
  cmjPeakForceN: 1800, imtpPeakForceN: pulls[0]?.peakForceN ?? null, imtpRelNkg: pulls[0]?.relPeakForceNkg ?? null, imtpTestDate: pulls[0]?.date ?? null,
  cmjTestDate: cmjs[0]?.date ?? null, cmjPeakPowerW: cmjs[0]?.peakPowerW ?? null, cmjRelPowerWkg: cmjs[0]?.relPeakPowerWkg ?? null, cmjJumpHeightCm: cmjs[0]?.jumpHeightCm ?? null,
  retests: powerRetestsFrom(cmjs, pulls),
});
const t = buildPowerTable(new Map([
  ["a", input([cmj("2026-12-02", 44, 59.1, 4847), cmj("2026-10-14", 40, 52.2, 4263)], [pull("2026-12-04", 37.6, 3063)])],
  ["b", input([cmj("2026-12-02", 38, 50, 4000), cmj("2026-10-14", 40, 52, 4160)], [pull("2026-12-04", 36.3, 2518), pull("2024-12-04", 21.6, 1490)])],
  ["c", input([cmj("2026-12-02", 40.4, 50, 4000), cmj("2026-10-14", 40, 50, 4000)], [])],
]), [{ id: "a", full_name: "Ari A" }, { id: "b", full_name: "Ben B" }, { id: "c", full_name: "Cal C" }], "2026-12-17");
const row = (id: string) => t.rows.find((r) => r.playerId === id)!;

describe("powerRetest: better, the same or worse than the player's own last test", () => {
  it("judges against the test's normal noise: real at twice it, likely at once (2026-12-18)", () => {
    expect(rowRetest(row("a"), "jumpWkg")).toMatchObject({ status: "better", prev: 52.2, diff: 6.9, markPct: 6, markBy: "Hopkins 2000" });
    expect(rowRetest(row("b"), "jumpWkg")).toMatchObject({ status: "likely_worse" }); // −3.8%: over the 3% noise, under 6%
    expect(rowRetest(row("b"), "jumpCm")).toMatchObject({ status: "likely_worse", diff: -2 }); // −5%: over 3.9%, under 7.8%
    expect(rowRetest(row("c"), "jumpCm")).toMatchObject({ status: "same" });
    expect(rowRetest(row("a"), "pullNkg")).toMatchObject({ status: "first", prev: null });
    expect(rowRetest(row("c"), "pullNkg")).toBeNull();
  });

  it("the difference is that of the printed numbers", () => {
    expect(powerRetestsFrom([cmj("2026-12-02", 38, 46.15, 3226), cmj("2026-10-14", 38, 46.84, 3307)], []).jumpWkg).toMatchObject({ value: 46.2, prev: 46.8, diff: -0.6, status: "same" });
  });

  it("words: the result, the total, and a long gap is said", () => {
    expect(retestCell(rowRetest(row("a"), "jumpWkg")!, "EN")).toBe("Real improvement +6.9");
    expect(retestCell(rowRetest(row("b"), "jumpCm")!, "IS")).toBe("Líklega lakara −2,0");
    expect(retestCell(rowRetest(row("a"), "pullNkg")!, "EN")).toBe("First test");
    expect(retestCell(rowRetest(row("c"), "jumpWkg")!, "EN")).toBe("Within normal noise");
    const b = retestPlayerLines(row("b"), "EN");
    expect(b[0]).toBe("Pull per kg: real improvement (36.3 N/kg, was 21.6 on 4 Dec 2024, +68%). In total 2,518 N, was 1,490. Over a year between the tests: a different set-up can explain part of it.");
    expect(b[2]).not.toMatch(/Over a year/);
    expect(retestRowLine(row("a"), "EN")).toBe("Pull first test · power real improvement · height real improvement");
  });

  it("the team: counts, who, and the marks", () => {
    const lines = retestTeamLines(t, "EN");
    expect(lines.map((x) => x.head)).toEqual([
      "Pull per kg: 1 real improvement, 0 within noise, 0 real drop",
      "Jump power per kg: 1 real improvement, 1 within noise, 1 likely worse, 0 real drop",
      "Jump height: 1 real improvement, 1 within noise, 1 likely worse, 0 real drop",
    ]);
    expect(lines[0].body).toContain("(1 of 2 have tested again). Real improvement: Ben. 1 compared with a test over a year old");
    expect(lines[2].body).toBe("(3 of 3 have tested again). Likely worse: Ben. Real improvement: Ari.");
    expect(retestMethod(t, "EN")).toMatch(/pull per kg 10% \(Hopkins 2000\), jump power per kg 6% \(Hopkins 2000\), jump height 7\.8% \(Hopkins 2000\)/);
  });

  it("says nothing when the reader did not ask for retests", () => {
    const bare = buildPowerTable(new Map([["a", { ...input([cmj("2026-12-02", 44, 59, 4800)], []), retests: undefined }]]), [{ id: "a", full_name: "Ari" }], "2026-12-17");
    expect(retestTeamLines(bare, "EN")).toEqual([]);
    expect(retestPlayerLines(bare.rows[0], "EN")).toEqual([]);
  });
});
