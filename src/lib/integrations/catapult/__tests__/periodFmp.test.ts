import { describe, it, expect } from "vitest";
import { normalizeCatapultPeriodStats, periodFmp } from "../normalize";

describe("FMP per period (2026-12-08)", () => {
  it("reads the six raw durations and sums the total", () => {
    const f = { fmp_very_low_duration: 100, fmp_low_duration: 200, fmp_running_medium_duration: 150, fmp_running_high_duration: 60, fmp_dynamic_medium_duration: 120, fmp_dynamic_high_duration: 40 };
    expect(periodFmp(f)).toEqual({ fmp_very_low_s: 100, fmp_low_s: 200, fmp_running_medium_s: 150, fmp_running_high_s: 60, fmp_dynamic_medium_s: 120, fmp_dynamic_high_s: 40, fmp_total_s: 670 });
  });
  it("no FMP sent → every field null", () => {
    expect(periodFmp({ total_player_load: 50 }).fmp_total_s).toBeNull();
    expect(periodFmp({ total_player_load: 50 }).fmp_running_high_s).toBeNull();
  });
  it("lands on the period row's metrics", () => {
    const rows = normalizeCatapultPeriodStats({ payload: [{ athlete_id: "a1", period_name: "Pressing", start_time: 0, end_time: 1338, total_player_load: 160, fmp_running_high_duration: 90, fmp_dynamic_high_duration: 25 }] });
    expect(rows[0].metrics.fmp_running_high_s).toBe(90);
    expect(rows[0].metrics.fmp_dynamic_high_s).toBe(25);
    expect(rows[0].metrics.fmp_total_s).toBe(115);
  });
});
