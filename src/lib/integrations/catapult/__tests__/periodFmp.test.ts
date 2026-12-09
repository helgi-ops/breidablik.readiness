import { describe, it, expect } from "vitest";
import { normalizeCatapultPeriodStats, periodFmp } from "../normalize";

describe("FMP per period (2026-12-08)", () => {
  it("real medium values are kept and the total is the sum", () => {
    const f = { fmp_very_low_duration: 100, fmp_low_duration: 200, fmp_running_medium_duration: 150, fmp_running_high_duration: 60, fmp_dynamic_medium_duration: 120, fmp_dynamic_high_duration: 40 };
    expect(periodFmp(f)).toEqual({ fmp_very_low_s: 100, fmp_low_s: 200, fmp_running_medium_s: 150, fmp_running_high_s: 60, fmp_dynamic_medium_s: 120, fmp_dynamic_high_s: 40, fmp_total_s: 670 });
  });
  it("medium sent as 0 per period (Catapult) → null, and the total is the period's length", () => {
    const f = { fmp_very_low_duration: 9, fmp_low_duration: 63, fmp_running_medium_duration: 0, fmp_running_high_duration: 10, fmp_dynamic_medium_duration: 0, fmp_dynamic_high_duration: 45 };
    const r = periodFmp(f, 4.6);
    expect(r.fmp_running_medium_s).toBeNull();
    expect(r.fmp_dynamic_medium_s).toBeNull();
    expect(r.fmp_running_high_s).toBe(10);
    expect(r.fmp_total_s).toBe(276);
  });
  it("no FMP sent → every field null", () => {
    expect(periodFmp({ total_player_load: 50 }, 5).fmp_total_s).toBeNull();
    expect(periodFmp({ total_player_load: 50 }).fmp_running_high_s).toBeNull();
  });
  it("lands on the period row's metrics", () => {
    const rows = normalizeCatapultPeriodStats({ payload: [{ athlete_id: "a1", period_name: "Pressing", start_time: 0, end_time: 1338, total_player_load: 160, fmp_running_high_duration: 90, fmp_dynamic_high_duration: 25, fmp_running_medium_duration: 0, fmp_dynamic_medium_duration: 0 }] });
    expect(rows[0].metrics.fmp_running_high_s).toBe(90);
    expect(rows[0].metrics.fmp_dynamic_medium_s).toBeNull();
    expect(rows[0].metrics.fmp_total_s).toBe(1338);
  });
});
