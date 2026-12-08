import { describe, expect, it } from "vitest";
import { pickSmartSpeedResults, type SmartSpeedSummary } from "../smartspeedPick";

let n = 0;
function run(distance: number, total: number, extra: Partial<SmartSpeedSummary> & { split?: number } = {}): SmartSpeedSummary {
  const { split, ...rest } = extra;
  n += 1;
  return {
    id: `t${n}`,
    profileId: "p1",
    testDateUtc: "2026-12-06T10:15:00Z",
    isValid: true,
    testTypeName: "OneWay",
    deviceCount: split != null ? 3 : 2,
    additionalOptionsFields: { startType: "Standard", lapCount: 1 },
    runningSummaryFields: {
      totalTimeSeconds: total,
      velocityFields: { distance },
      gateSummaryFields: { cumulativeOne: split ?? total },
    },
    ...rest,
  };
}

describe("pickSmartSpeedResults", () => {
  it("keeps the plausible 10 m and drops impossible times (the first SmartSpeed day, 2026-12-06)", () => {
    const { results, dropped } = pickSmartSpeedResults([
      run(10, 1.671),
      run(10, 1.277),
      run(30, 2.902, { split: 1.597 }),
      run(30, 2.087, { split: 1.159 }),
    ]);
    expect(dropped).toBe(3);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ type: "sprint_10m", seconds: 1.671, distanceM: 10, date: "2026-12-06" });
    expect(results[0].note).toContain("10 m sprint");
    expect(results[0].note).toContain("3 impossible times left out");
  });

  it("uses the 10 m split of a three-gate 30 m when it is the faster 10 m", () => {
    const { results } = pickSmartSpeedResults([run(10, 1.82), run(30, 4.31, { split: 1.76 }), run(30, 4.45, { split: 1.8 })]);
    const ten = results.find((r) => r.type === "sprint_10m")!;
    const thirty = results.find((r) => r.type === "sprint_30m")!;
    expect(ten.seconds).toBe(1.76);
    expect(ten.note).toContain("10 m split of the 30 m sprint");
    expect(ten.note).toContain("best of 3 valid");
    expect(thirty.seconds).toBe(4.31);
    expect(thirty.note).toBe("SmartSpeed · best of 2 valid · 10 m 1.76 s · 10–30 m 2.55 s");
  });

  it("gives no split from a two-gate 30 m", () => {
    const { results } = pickSmartSpeedResults([run(30, 4.3)]);
    expect(results.map((r) => r.type)).toEqual(["sprint_30m"]);
    expect(results[0].note).toBe("SmartSpeed · best of 1 valid");
    expect(results[0].split10).toBeUndefined();
  });

  it("keeps the 10 m split of the SAME run as the best 30 m, even when another run had the faster 10 m", () => {
    const { results } = pickSmartSpeedResults([run(30, 4.2, { split: 1.78 }), run(30, 4.25, { split: 1.72 })]);
    const ten = results.find((r) => r.type === "sprint_10m")!;
    const thirty = results.find((r) => r.type === "sprint_30m")!;
    expect(ten.seconds).toBe(1.72);
    expect(thirty.seconds).toBe(4.2);
    expect(thirty.split10).toBe(1.78);
  });

  it("skips invalid trials, reaction starts, other test types, laps and other distances", () => {
    const { results, days } = pickSmartSpeedResults([
      run(10, 1.7, { isValid: false }),
      run(10, 1.7, { additionalOptionsFields: { startType: "TrafficLight", lapCount: 1 } }),
      run(10, 1.7, { additionalOptionsFields: { startType: "ReactiveStart", lapCount: 1 } }),
      run(10, 1.7, { testTypeName: "FvpSprint" }),
      run(10, 1.7, { additionalOptionsFields: { startType: "Standard", lapCount: 2 } }),
      run(20, 3.0),
    ]);
    expect(results).toEqual([]);
    expect(days).toEqual([]);
  });

  it("keeps players and days apart, and reports each day seen", () => {
    const { results, days } = pickSmartSpeedResults([
      run(10, 1.7),
      run(10, 1.75, { profileId: "p2" }),
      run(10, 1.68, { testDateUtc: "2026-12-07T09:00:00Z" }),
      run(10, 1.1, { profileId: "p3" }),
    ]);
    expect(results.map((r) => [r.profileId, r.date, r.seconds])).toEqual([
      ["p1", "2026-12-06", 1.7],
      ["p2", "2026-12-06", 1.75],
      ["p1", "2026-12-07", 1.68],
    ]);
    expect(days).toContainEqual({ profileId: "p3", date: "2026-12-06" });
  });
});
