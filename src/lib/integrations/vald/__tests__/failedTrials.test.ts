import { describe, it, expect } from "vitest";
import { failedImtpTrials, withoutFailedImtpTrials } from "../failedTrials";

const trial = (n: number, pf: number) => [
  { trialNumber: n, code: "PEAK_VERTICAL_FORCE", limb: "Trial", value: pf },
  { trialNumber: n, code: "PEAK_VERTICAL_FORCE", limb: "Left", value: pf / 2 },
  { trialNumber: n, code: "RFD_AT_100MS", limb: "Trial", value: 5000 },
];

describe("failed IMTP trials", () => {
  // Jónatan, 4 Dec 2026: 3080 / 3133 / 357 / 2978 N
  const jon = [...trial(0, 3080), ...trial(1, 3133), ...trial(2, 357), ...trial(3, 2978)];
  it("drops a set-up pull under 70% of the best, with all its rows", () => {
    expect([...failedImtpTrials(jon)]).toEqual([2]);
    const kept = withoutFailedImtpTrials("IMTP", jon);
    expect(kept).toHaveLength(9);
    expect(kept.some((m) => m.trialNumber === 2)).toBe(false);
  });
  it("keeps real trials (85%+) and single-trial tests", () => {
    expect(failedImtpTrials([...trial(0, 3289), ...trial(1, 3004)]).size).toBe(0);
    expect(failedImtpTrials(trial(0, 400)).size).toBe(0);
  });
  it("leaves other test types alone", () => {
    expect(withoutFailedImtpTrials("SLDJ", jon)).toHaveLength(12);
  });
});
