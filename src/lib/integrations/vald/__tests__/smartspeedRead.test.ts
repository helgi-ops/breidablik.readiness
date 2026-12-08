import { describe, expect, it } from "vitest";
import { buildSmartSpeedRead, type SmartSpeedRow } from "../smartspeedRead";

const row = (test_date: string, test_type: string, result_value: number, source = "vald_smartspeed", notes: string | null = null): SmartSpeedRow =>
  ({ test_date, test_type, result_value, source, notes });

describe("buildSmartSpeedRead", () => {
  it("carries the same-run 10 m split on the latest 30 m (2026-12-08); none when it is missing or not faster", () => {
    const r = buildSmartSpeedRead([{ ...row("2026-12-08", "sprint_30m", 4.2), split_10m_s: 1.78 }]);
    expect(r.distances[0].latest.split10).toBe(1.78);
    expect(buildSmartSpeedRead([row("2026-12-08", "sprint_30m", 4.2)]).distances[0].latest.split10).toBeNull();
    expect(buildSmartSpeedRead([{ ...row("2026-12-08", "sprint_30m", 4.2), split_10m_s: 4.3 }]).distances[0].latest.split10).toBeNull();
  });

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

describe("reference groups (football only)", () => {
  it("says faster / slower / inside against the population's cited group, and nothing for other teams", () => {
    const rows = [row("2026-12-06", "sprint_10m", 1.671), row("2026-12-06", "sprint_30m", 4.25)];
    const men = buildSmartSpeedRead(rows, "male_football");
    expect(men.facts).toEqual([
      "10 m: 1.67 s on 2026-12-06 · 0.07 s faster than the reference (≈1.74 s)",
      "30 m: 4.25 s on 2026-12-06 · 0.08 s slower than the reference (≈4.17 s)",
    ]);
    expect(men.distances[0].reference?.citation).toBe("Oleksy 2024");
    expect(men.verdict).toBe("First SmartSpeed 10 m sprint: 1.67 s");

    const women = buildSmartSpeedRead([row("2026-12-06", "sprint_10m", 1.85), row("2026-12-06", "sprint_30m", 4.9)], "female_football");
    expect(women.facts[0]).toBe("10 m: 1.85 s on 2026-12-06 · inside the reference range (1.81–1.89 s)");
    expect(women.facts[1]).toBe("30 m: 4.90 s on 2026-12-06 · 0.12 s slower than the reference (4.60–4.78 s)");

    for (const pop of ["male_basketball", "other", null] as const) {
      const r = buildSmartSpeedRead(rows, pop);
      expect(r.distances.every((d) => d.reference == null)).toBe(true);
      expect(r.facts[0]).toBe("10 m: 1.67 s on 2026-12-06");
    }
  });
});
