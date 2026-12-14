import { describe, it, expect } from "vitest";
import { matchPeakReference, pctOfMatchAverage, pctOfMatchPeak, windowForSet } from "../drillVsMatch";

const rows = [
  { date: "2026-05-01", windowMin: 5, metric: "distance", value: 150 },
  { date: "2026-05-08", windowMin: 5, metric: "distance", value: 160 },
  { date: "2026-05-15", windowMin: 5, metric: "distance", value: 155 },
  { date: "2026-05-22", windowMin: 5, metric: "distance", value: 158 },
  { date: "2026-05-29", windowMin: 5, metric: "distance", value: 152 },
  { date: "2026-05-20", windowMin: 5, metric: "distance", value: 400 }, // training day — ignored
  { date: "2026-05-01", windowMin: 3, metric: "distance", value: 170 },
  { date: "2026-05-08", windowMin: 3, metric: "distance", value: 175 },
];
const matches = new Set(["2026-05-01", "2026-05-08", "2026-05-15", "2026-05-22", "2026-05-29"]);

describe("drill vs own matches (2026-12-09)", () => {
  it("window by set length", () => {
    expect([windowForSet(1.4), windowForSet(4.2), windowForSet(22.3)]).toEqual([1, 3, 5]);
  });
  it("median of match days only, needs 5 matches per window", () => {
    const ref = matchPeakReference(rows, matches);
    expect(ref.distance[5]).toBe(155);
    expect(ref.distance[3]).toBeUndefined();
  });
  it("% of match peak, flags a set much longer than the window", () => {
    const ref = matchPeakReference(rows, matches).distance;
    expect(pctOfMatchPeak(89, 22.3, ref)).toEqual({ pct: 57, window: 5, reference: 155, longerThanWindow: true });
    expect(pctOfMatchPeak(124, 5, ref)?.longerThanWindow).toBe(false);
    expect(pctOfMatchPeak(124, 4, ref)).toBeNull(); // no 3-min reference
  });
  it("% of match average", () => {
    expect(pctOfMatchAverage(5.0, 7.8)).toBe(64);
    expect(pctOfMatchAverage(5.0, 0)).toBeNull();
  });
});
