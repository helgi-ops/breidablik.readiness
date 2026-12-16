import { describe, expect, it } from "vitest";
import { attachStimulus } from "../stimulus";
import { attachWhy } from "../why";
import { buildDrillReport, type DrillLoadRow, type LibDrill } from "../index";
import { indexMatchRates, type MatchRateRow } from "@/lib/micropulse/drillIntensity/stimulus";
import type { IntensityRow } from "@/lib/micropulse/drillIntensity";

const DATE = "2026-12-15", P = ["a", "b", "c", "d"];
const rates: MatchRateRow[] = P.flatMap((p) => ["2026-10-01", "2026-10-08", "2026-10-15"].map((date) => ({ player_id: p, date, minutes: 90, hsr: 720, ima: 180, dist: 10800 })));
const idx = indexMatchRates(rates);
const bands = (r: DrillLoadRow): DrillLoadRow => ({ ima_accel_med: r.ima_accel, ima_decel_med: r.ima_decel, ima_cod_low: r.ima_cod_total, ...r });
const row = (p: string, set: number, hsr: number, o: Partial<DrillLoadRow> = {}): DrillLoadRow => bands({
  player_id: p, period_norm: `l${set}`, period_name: `P11 L${set}`, period_order: set, drill_id: "d1", drill_code: "P11", bout_no: set, matched_by: "code",
  duration_min: 3, player_load: 42, distance_m: 420, vel_b5: hsr, vel_b6: 0, max_velocity: 25, ima_accel: 3, ima_decel: 5, ima_cod_total: 20, long_runs: 0, ...o,
} as DrillLoadRow);
const lib = (id: string, code: string, m2: number): LibDrill => ({ id, drill_name: `${code} Possession`, drill_code: code, player_load: null, duration_min: null, rest_between_reps_s: null, category: "possession", drill_format: "10v7+1", field_length_m: 40, field_width_m: 30, area_per_player_m2: m2 } as LibDrill);
const on = (date: string, rows: DrillLoadRow[], id = "d1"): IntensityRow[] => rows.map((r) => ({ ...r, drill_id: id, session_date: date }));
const set = (hsr: number, o: Partial<DrillLoadRow> = {}) => P.flatMap((p) => [row(p, 1, hsr, o), row(p, 2, hsr, o)]);
const MANY = { ima_decel: 9 }; // 4 hard movements a minute = 200% of match

function run(history: IntensityRow[], o: { rows?: DrillLoadRow[] } = {}) {
  const rows = o.rows ?? set(18), drills = [lib("d1", "P11", 67)];
  const report = buildDrillReport({ sessionDate: DATE, rows, drills, plan: null, players: P.map((id) => ({ id, name: id, position: null })), judged: [], sport: "football", hrMax: new Map(), dayRows: [] });
  attachStimulus(report, rows, drills, idx);
  return attachWhy(report, rows, drills, idx, rates, { games: [lib("d2", "P08", 69)], rows: history }).units[0];
}
const point = (u: ReturnType<typeof run>, k: string) => u.why?.points.find((p) => p.key === k)?.text.en;

describe("why on the Post-Training report", () => {
  it("explains the drill from its own sets, the run before and the team's games on the same space", () => {
    const u = run([...on(DATE, set(18)), ...on("2026-12-08", set(4, MANY)), ...on("2026-12-11", set(2, MANY), "d2")]);
    expect(u.why?.type).toBe("locomotive");
    expect(u.why?.headline.en).toContain("6.0 m a minute per player against 8.0");
    expect(point(u, "before")).toContain("8 Dec read mechanical");
    expect(point(u, "space")).toContain("P08 (10v7+1, 11 Dec) mechanical");
    expect(u.why?.runs.map((r) => r.who)).toEqual(["this", "before", "space"]);
  });

  it("never reads a run after the session's day, and carries no player list", () => {
    const u = run([...on("2026-12-16", set(2)), ...on("2026-12-17", set(2), "d2")]);
    expect(u.why?.runs.map((r) => r.who)).toEqual(["this"]);
    expect(u.why?.players).toEqual([]);
  });

  it("explains a period not tied to a drill, without the space", () => {
    const u = run([], { rows: set(18).map((r) => ({ ...r, drill_id: null, drill_code: null, matched_by: null, period_name: "Game", period_norm: "game" + r.bout_no })) });
    expect(u.why?.headline.en).toContain("Much high-speed running without many hard movements decided it");
    expect(point(u, "space")).toBeUndefined();
  });
});
