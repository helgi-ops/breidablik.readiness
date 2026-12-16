import { describe, expect, it } from "vitest";
import { attachStimulus } from "../stimulus";
import { indexMatchRates, type MatchRateRow } from "@/lib/micropulse/drillIntensity/stimulus";
import type { DrillLoadRow, DrillReport, DrillUnit } from "../index";

const match = (p: string): MatchRateRow[] => ["2026-10-01", "2026-10-08", "2026-10-15"].map((date) => ({ player_id: p, date, minutes: 90, hsr: 900, ima: 180 }));
const bands = (r: DrillLoadRow): DrillLoadRow => ({ ima_accel_med: r.ima_accel, ima_decel_med: r.ima_decel, ima_cod_low: r.ima_cod_total, ...r });
const row = (p: string, norm: string, o: Partial<DrillLoadRow> = {}): DrillLoadRow => bands({
  player_id: p, period_norm: norm, period_name: norm, period_order: 1, drill_id: "d1", drill_code: null, bout_no: null, matched_by: "code",
  duration_min: 4, player_load: 40, distance_m: 480, vel_b5: 8, vel_b6: 0, ima_accel: 4, ima_decel: 4, ...o,
} as DrillLoadRow);
const unit = (label: string, norms: string[], o: Partial<DrillUnit> = {}): DrillUnit => ({
  key: label, drillId: "d1", code: null, label, tied: true, warmup: false, kind: "ssg" as DrillUnit["kind"], order: 1, players: 3,
  sets: norms.map((n, i) => ({ label: `Set ${i + 1}`, norm: n, boutNo: i + 1, players: 3, resting: 0, m: {} as DrillUnit["m"], plPerMin: null, hr: null, pm: {} as DrillUnit["pm"] })),
  m: {} as DrillUnit["m"], plPerMin: null, explPerMin: null, pm: {} as DrillUnit["pm"], share: {}, setChangePct: null, plan: null, stoodOut: [], missedSets: [], hr: null, ...o,
});

describe("drill type on the Post-Training report", () => {
  it("types each drill and set against the players' match level, with the plan and a fact", () => {
    const players = ["a", "b", "c"];
    const idx = indexMatchRates(players.flatMap(match)); // match: 10 m HSR/min, 2 acc+brk/min
    const rows = players.flatMap((p) => [row(p, "s1"), row(p, "s2")]); // 2 m HSR/min = 20%, 2 acc+brk/min = 100% → light
    const report = { state: "ok", sessionDate: "2026-12-14", facts: [], units: [unit("SSG 5v5", ["s1", "s2"]), unit("Cool down", ["c1"])] } as unknown as DrillReport;
    attachStimulus(report, rows, [{ id: "d1", drill_name: "SSG 5v5", drill_code: "S12", player_load: null, duration_min: null, rest_between_reps_s: null, category: "ssg", area_per_player_m2: 75, drill_format: "5v5" }], idx);
    const u = report.units[0];
    expect(u.stimulus).toMatchObject({ type: "light", hsrPct: 20, imaPct: 100, players: 3 });
    expect(u.sets.map((s) => s.stimulus?.type)).toEqual(["light", "light"]);
    expect(u.planned?.type).toBe("mechanical");
    expect(u.asPlanned).toBe(false);
    expect(report.units[1].stimulus).toBeUndefined();
    expect(report.facts.at(-1)?.en).toBe("Type against the players' own match level: SSG 5v5 light / technical (planned mechanical).");
  });

  it("gives no type to a drill read on fewer than 3 players", () => {
    const idx = indexMatchRates(["a", "b"].flatMap(match));
    const report = { state: "ok", sessionDate: "2026-12-14", facts: [], units: [unit("Fitness", ["f1"])] } as unknown as DrillReport;
    attachStimulus(report, ["a", "b"].map((p) => row(p, "f1")), [], idx);
    expect(report.units[0].stimulus).toBeUndefined();
    expect(report.facts).toEqual([]);
  });
});
