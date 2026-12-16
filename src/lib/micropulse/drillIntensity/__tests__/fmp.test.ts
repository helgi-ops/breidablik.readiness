import { describe, it, expect } from "vitest";
import type { DrillLoadRow } from "@/lib/micropulse/drillReport";
import { fmpRead, fmpText } from "../fmp";
import { indexMatchRates, STIMULUS_LABEL, stimulusOfRows, type MatchRateRow, type MeasuredStimulus } from "../stimulus";
import { buildDrillWhy } from "../why";

const DATE = "2026-12-15", P = ["p1", "p2", "p3", "p4"];
// The rows' accelerations and braking are all of medium intensity and their changes of direction all gentle, unless said.
const bands = (r: DrillLoadRow): DrillLoadRow => ({ ima_accel_med: r.ima_accel, ima_decel_med: r.ima_decel, ima_cod_low: r.ima_cod_total, ...r });
const label = (t: MeasuredStimulus, l: "en" | "is") => STIMULUS_LABEL[t][l].toLowerCase();
// Match, per minute: 8 m high-speed, 2 starts and stops, 2 s fast running in a line, 6 s sharp movement.
const rates = (o: Partial<MatchRateRow> = {}): MatchRateRow[] => P.flatMap((p) => ["2026-09-01", "2026-09-08", "2026-09-15"].map((date) => ({ player_id: p, date, minutes: 90, hsr: 720, ima: 180, dist: 10800, fmpRun: 180, fmpDyn: 540, ...o })));
const row = (p: string, hsr: number, run: number | null, dyn: number | null, o: Partial<DrillLoadRow> = {}): DrillLoadRow => bands({
  player_id: p, period_norm: "l1", period_name: "P11 L1", period_order: 1, drill_id: "d", drill_code: "P11", bout_no: 1, matched_by: "code",
  duration_min: 10, player_load: 140, distance_m: 1400, vel_b5: hsr, vel_b6: 0, max_velocity: 25, ima_accel: 10, ima_decel: 20, ima_cod_total: 60, long_runs: 0,
  fmp_running_high_s: run, fmp_dynamic_high_s: dyn, ...o,
});
const text = (rows: DrillLoadRow[], idx = indexMatchRates(rates())) => {
  const m = fmpRead(rows, DATE, idx), s = stimulusOfRows(rows, DATE, idx);
  return m && s ? fmpText(m, s, label) : null;
};

describe("the movement line (FMP)", () => {
  it("reads seconds a minute against the players' matches, and says what it adds", () => {
    const few = { ima_accel: 8, ima_decel: 12 }; // 2 hard movements a minute = match level
    const rows = P.map((p) => row(p, 60, 30, 90, few));
    const m = fmpRead(rows, DATE, indexMatchRates(rates()));
    expect(m).toEqual({ run: { drill: 3, match: 2, pct: 150 }, dyn: { drill: 9, match: 6, pct: 150 }, players: 4 });
    const t = text(rows)!;
    expect(t.en).toContain("3.0 s a minute of fast running in a line, 150% of the players' match level, and 9.0 s of sharp speed changes and turns, 150%.");
    expect(t.en).toContain("The running supports locomotive.");
    expect(t.en).toContain("more than the high-speed running shows (75%)");
    expect(t.en).toContain("not running alone");
    expect(t.is).toContain("Hlaupin styðja gerðina „hlaupaálag“.");
    expect(t.en).toContain("does not count in the type");
  });

  it("says when it points the other way, but not across a line by a few points", () => {
    expect(text(P.map((p) => row(p, 8, 16, 60)))!.en).toContain("points to more running than mechanical says"); // 10% high-speed, 80% movement
    expect(text(P.map((p) => row(p, 56, 4, 60, { ima_accel: 8, ima_decel: 12 })))!.en).toContain("points to less running than locomotive says"); // 70% against 20%
    expect(text(P.map((p) => row(p, 24, 8, 60)))!.en).toContain("The little fast running fits mechanical; the sharp movement was about the same"); // 30% and 40%: two sides of 35%, ten points apart
  });

  it("reads mechanical and light on the sharp movement too", () => {
    const t = (dyn: number, o: Partial<DrillLoadRow> = {}) => text(P.map((p) => row(p, 8, 2, dyn, o)))!.en;
    expect(t(90)).toContain("more sharp movement than in a match: that supports mechanical");
    expect(t(48)).toContain("the two sensors' readings do not fully agree"); // a rondo: many, not sharp
    const light = { ima_accel: 5, ima_decel: 10 };
    expect(t(48, light)).toContain("that supports light / technical");
    expect(t(90, light)).toContain("harder than the type says");
  });

  it("is silent without a reading, and never changes the type", () => {
    expect(text(P.map((p) => row(p, 60, null, null)))).toBeNull();
    expect(text(P.map((p) => row(p, 60, 30, 90)), indexMatchRates(rates({ fmpRun: null, fmpDyn: null })))).toBeNull();
    expect(text([row("p1", 60, 30, 90), row("p2", 60, 30, 90)])).toBeNull();
    const idx = indexMatchRates(rates());
    const type = (rows: DrillLoadRow[]) => stimulusOfRows(rows, DATE, idx)?.type;
    expect(type(P.map((p) => row(p, 8, 90, 90)))).toBe(type(P.map((p) => row(p, 8, 0, 0))));
  });

  it("stands in the explanation after the hard movements and the running, with its two sums last", () => {
    const rows = P.map((p) => row(p, 60, 30, 90)), idx = indexMatchRates(rates());
    const w = buildDrillWhy({
      drill: { id: "d", code: "P11", name: "P", category: "possession", format: "10v7+1", lengthM: 40, widthM: 30, areaPerPlayer: 67 },
      planned: null, idx, rows, run: { date: DATE, sets: 1, min: 10, maxV: 25, pm: { dist: 140, hsr: 6, accel: 1, decel: 2, cod: 6 }, stimulus: stimulusOfRows(rows, DATE, idx) },
    });
    const keys = w!.points.map((p) => p.key);
    expect(keys.indexOf("movement")).toBe(keys.indexOf("running") + 1);
    expect(w!.sums.map((s) => [s.key, s.pct]).slice(-2)).toEqual([["fmpRun", 150], ["fmpDyn", 150]]);
  });
});
