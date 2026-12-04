import { describe, it, expect } from "vitest";
import { classifyBatteryTestType, extractTestMetrics, batteryMetricMean, BATTERY_CODES } from "@/lib/integrations/vald/battery";

describe("classifyBatteryTestType", () => {
  it("routes CMJ family to null (dedicated table)", () => {
    expect(classifyBatteryTestType("CMJ")).toBeNull();
    expect(classifyBatteryTestType("Countermovement Jump")).toBeNull();
    expect(classifyBatteryTestType("ABCMJ")).toBeNull();
  });
  it("classifies the battery types", () => {
    expect(classifyBatteryTestType("IMTP")).toBe("IMTP");
    expect(classifyBatteryTestType("SLDJ")).toBe("SLDJ");
    expect(classifyBatteryTestType("DJ")).toBe("DJ");
    expect(classifyBatteryTestType("ISOSQT")).toBe("ISOSQT");
    expect(classifyBatteryTestType("SJ")).toBe("SJ");
  });
  it("routes a Countermovement REBOUND Jump to the battery, not the CMJ table", () => {
    // "Countermovement" alone would misfile it as CMJ; the rebound is reactive.
    expect(classifyBatteryTestType("Countermovement Rebound Jump")).toBe("CMRJ");
    expect(classifyBatteryTestType("Single Leg Countermovement Rebound Jump")).toBe("CMRJ");
    expect(classifyBatteryTestType("CMRJ")).toBe("CMRJ");
  });
  it("returns null for empty and OTHER for unknown", () => {
    expect(classifyBatteryTestType("")).toBeNull();
    expect(classifyBatteryTestType("WEIRD")).toBe("OTHER");
  });
});

describe("extractTestMetrics", () => {
  const payload = {
    trials: [
      { results: [
        { limb: "Trial", value: 2200, definition: { result: "PEAK_VERTICAL_FORCE", unit: "Newton" } },
        { limb: "Left", value: 1100, definition: { result: "PEAK_VERTICAL_FORCE", unit: "Newton" } },
        { limb: "Right", value: 1000, definition: { result: "PEAK_VERTICAL_FORCE", unit: "Newton" } },
      ] },
      { results: [
        { limb: "Trial", value: 2400, definition: { result: "PEAK_VERTICAL_FORCE", unit: "Newton" } },
      ] },
    ],
  };
  it("flattens per-trial, per-limb results with codes + units", () => {
    const rows = extractTestMetrics(payload);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ trialNumber: 0, code: "PEAK_VERTICAL_FORCE", limb: "Trial", value: 2200, unit: "Newton" });
    expect(rows[3].trialNumber).toBe(1);
  });
  it("handles a bare trials array and empty payloads", () => {
    expect(extractTestMetrics(payload.trials)).toHaveLength(4);
    expect(extractTestMetrics(null)).toEqual([]);
    expect(extractTestMetrics({ trials: [] })).toEqual([]);
  });
  it("means a metric across trials for a limb (Claudino)", () => {
    const rows = extractTestMetrics(payload).map((r) => ({ metric_code: r.code, limb: r.limb, value: r.value }));
    expect(batteryMetricMean(rows, BATTERY_CODES.imtpPeakForce, "Trial")).toBe(2300); // (2200+2400)/2
    expect(batteryMetricMean(rows, BATTERY_CODES.imtpPeakForce, "Left")).toBe(1100);
    expect(batteryMetricMean(rows, ["MISSING_CODE"], "Trial")).toBeNull();
  });
});

import { imtpAcceptedTrialRows, imtpRejectedTrials, IMTP_TRIAL_MIN_SHARE } from "../battery";
describe("IMTP trial acceptance (failed pull = under 70 % of the test's best)", () => {
  const r = (test: string, t: number | null, v: number, code = "PEAK_VERTICAL_FORCE", limb = "Trial") => ({ raw_test_id: test, trial_number: t, metric_code: code, limb, value: v });
  it("rejects only pulls under 70 % of the best of the same test; honest weaker pulls stay", () => {
    expect(IMTP_TRIAL_MIN_SHARE).toBe(0.7);
    // Breiðablik 4 Dec shapes: Stefan 1554 / 3255 / 2971 / 2865; Jónatan 3080 / 3133 / 357 / 2978.
    const rows = [r("s", 0, 1554), r("s", 1, 3255), r("s", 2, 2971), r("s", 3, 2865), r("j", 0, 3080), r("j", 1, 3133), r("j", 2, 357), r("j", 3, 2978), r("e", 0, 2100), r("e", 1, 3000)];
    const bad = imtpRejectedTrials(rows);
    expect([...(bad.get("s") ?? [])]).toEqual([0]);
    expect([...(bad.get("j") ?? [])]).toEqual([2]);
    expect(bad.has("e")).toBe(false); // exactly 70 % stays
  });
  it("drops every metric and limb of a rejected trial; keeps rows without a trial number", () => {
    const rows = [r("a", 0, 3000), r("a", 1, 900), r("a", 1, 5, "ISO_BM_REL_FORCE_PEAK"), r("a", 1, 400, "PEAK_VERTICAL_FORCE", "Left"), r("a", 0, 37, "ISO_BM_REL_FORCE_PEAK"), r("a", null, 1)];
    expect(imtpAcceptedTrialRows(rows).map((x) => x.trial_number)).toEqual([0, 0, null]);
  });
  it("no trial numbers → nothing is dropped", () => {
    expect(imtpAcceptedTrialRows([r("a", null, 3000), r("a", null, 100)])).toHaveLength(2);
  });
});
