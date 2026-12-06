import { describe, expect, it } from "vitest";
import { buildSmartSpeedRead, type SmartSpeedRow } from "../smartspeedRead";

const row = (test_date: string, test_type: string, result_value: number, source = "vald_smartspeed", notes: string | null = null): SmartSpeedRow =>
  ({ test_date, test_type, result_value, source, notes });

describe("buildSmartSpeedRead", () => {
  it("hides without SmartSpeed rows (manual sprints belong to the fitness-test card)", () => {
    expect(buildSmartSpeedRead([row("2026-12-06", "sprint_10m", 1.7, "manual")]).present).toBe(false);
    expect(buildSmartSpeedRead([]).present).toBe(false);
  });

  it("reads a first test, best of the day across SmartSpeed sources", () => {
    const r = buildSmartSpeedRead([
      row("2026-12-06", "sprint_10m", 1.671, "vald_smartspeed", "SmartSpeed · best of 1 valid · 10 m sprint"),
      row("2026-12-06", "sprint_10m", 1.277, "vald_smartspeed_gatecheck"),
      row("2026-12-06", "yoyo_ir1", 1600),
    ]);
    expect(r.present).toBe(true);
    expect(r.verdict).toBe("First SmartSpeed 10 m sprint: 1.28 s");
    expect(r.facts).toEqual(["10 m: 1.28 s on 2026-12-06"]);
  });

  it("compares the latest day with the own best", () => {
    const r = buildSmartSpeedRead([
      row("2026-11-01", "sprint_10m", 1.70),
      row("2026-12-06", "sprint_10m", 1.734),
      row("2026-12-06", "sprint_30m", 4.20, "vald_smartspeed", "SmartSpeed · best of 2 valid · 10 m 1.73 s · 10–30 m 2.47 s"),
    ]);
    expect(r.verdict).toBe("10 m sprint 1.73 s — 2% slower than own best");
    expect(r.facts[0]).toBe("10 m: 1.73 s on 2026-12-06 · own best 1.70 s (2026-11-01) · 2 test days");
    expect(r.distances[1].latest.note).toContain("10–30 m 2.47 s");
    expect(r.distances[0].history.map((h) => h.date)).toEqual(["2026-12-06", "2026-11-01"]);
    expect(buildSmartSpeedRead([row("2026-11-01", "sprint_10m", 1.75), row("2026-12-06", "sprint_10m", 1.70)]).verdict).toBe("New best 10 m sprint: 1.70 s");
  });
});
