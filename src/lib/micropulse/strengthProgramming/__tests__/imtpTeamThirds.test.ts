import { describe, it, expect } from "vitest";
import type { DsiCoverageInput } from "../deriveDsi";
import { rfdTeamCutoff, rfdLowThirdFor, RFD_RULE_MAX_TEST_AGE_DAYS, relForceTeamCutoff, relForceLowThirdFor } from "../imtpTeamThirds";
import { squadImtpThreshold } from "../goalSuggestion";

const TODAY = "2026-12-04";
const p = (rfd: number | null, date = "2026-11-20"): DsiCoverageInput => ({ cmjPeakForceN: null, imtpPeakForceN: 2500, imtpRfd100Ns: rfd, imtpTestDate: date });
const team = (entries: Array<[string, DsiCoverageInput]>) => new Map(entries);

describe("RFD 0–100 ms — lowest third of the team", () => {
  const six = team([["a", p(3000)], ["b", p(4000)], ["c", p(5000)], ["d", p(6000)], ["e", p(7000)], ["f", p(8000)]]);

  it("cut-off is the team's lower third edge, with n", () => {
    const c = rfdTeamCutoff(six, TODAY)!;
    expect(c.n).toBe(6);
    expect(c.lower).toBeGreaterThan(4000);
    expect(c.lower).toBeLessThan(5000);
  });

  it("under 4 tested → no cut-off, no one flagged", () => {
    const three = team([["a", p(1000)], ["b", p(4000)], ["c", p(5000)]]);
    expect(rfdTeamCutoff(three, TODAY)).toBeNull();
    expect(rfdLowThirdFor("a", three, TODAY)).toBeNull();
  });

  it("tests older than 12 months don't count toward the team", () => {
    const t = team([["a", p(3000)], ["b", p(4000)], ["c", p(5000)], ["old", p(1000, "2025-10-01")]]);
    expect(rfdTeamCutoff(t, TODAY)).toBeNull();
  });

  it("strictly below the cut-off → flagged; the middle and top thirds are not", () => {
    expect(rfdLowThirdFor("a", six, TODAY)?.value).toBe(3000);
    expect(rfdLowThirdFor("b", six, TODAY)?.inSession).toBe(true);
    expect(rfdLowThirdFor("c", six, TODAY)).toBeNull();
    expect(rfdLowThirdFor("f", six, TODAY)).toBeNull();
    expect(rfdLowThirdFor("nobody", six, TODAY)).toBeNull();
  });

  it("a low player whose pull test is older than 8 weeks is shown, but not in the session", () => {
    const t = new Map(six);
    t.set("a", p(3000, "2026-09-01"));
    const r = rfdLowThirdFor("a", t, TODAY)!;
    expect(r).not.toBeNull();
    expect(r.inSession).toBe(false);
    expect(RFD_RULE_MAX_TEST_AGE_DAYS).toBe(56);
  });
});

describe("Pull per kg — lowest third of the team", () => {
  const r = (nkg: number | null, date = "2026-11-20"): DsiCoverageInput => ({ cmjPeakForceN: null, imtpPeakForceN: 2500, imtpRelNkg: nkg, imtpTestDate: date });
  const six = new Map<string, DsiCoverageInput>([["a", r(24)], ["b", r(25.5)], ["c", r(27)], ["d", r(29)], ["e", r(31)], ["f", r(33)], ["old", r(10, "2025-01-01")], ["none", r(null)]]);

  it("same cut-off as the goal suggestion (squadImtpThreshold over fresh tests)", () => {
    const c = relForceTeamCutoff(six, TODAY)!;
    expect(c.n).toBe(6);
    expect(c.lower).toBeCloseTo(squadImtpThreshold([24, 25.5, 27, 29, 31, 33])!.lower, 9);
  });

  it("strictly below → flagged with 1-decimal values; middle/top and missing are not", () => {
    expect(relForceLowThirdFor("a", six, TODAY)).toMatchObject({ value: 24, n: 6, inSession: true });
    expect(relForceLowThirdFor("b", six, TODAY)?.value).toBe(25.5);
    expect(relForceLowThirdFor("c", six, TODAY)).toBeNull();
    expect(relForceLowThirdFor("old", six, TODAY)).toBeNull();
    expect(relForceLowThirdFor("none", six, TODAY)).toBeNull();
  });

  it("fewer than 4 fresh → no cut-off (no fixed 28 N/kg fallback)", () => {
    const three = new Map([["a", r(20)], ["b", r(25)], ["c", r(30)]]);
    expect(relForceTeamCutoff(three, TODAY)).toBeNull();
    expect(relForceLowThirdFor("a", three, TODAY)).toBeNull();
  });
});
