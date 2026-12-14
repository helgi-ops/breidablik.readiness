import { describe, it, expect } from "vitest";
import { buildDrillReport, type DrillLoadRow, type LibDrill, type ReportPlayer } from "../index";
import { combineSamples, hottestDrillFact, hrLine, squadHr, type HrRead, type HrSample, type PlayerHrMax } from "../hr";
import { combinePeriodHr, periodHrColumns } from "@/lib/micropulse/drillActuals";
import { normalizeCatapultPeriodStats } from "@/lib/integrations/catapult/normalize";

const zones = (z6 = 0, low = 600) => [low, 0, 0, 0, 0, z6, 0, 0];
const base = (o: Partial<DrillLoadRow>): DrillLoadRow => ({
  player_id: "p1", period_norm: "x", period_name: "x", period_order: 0, drill_id: null, drill_code: null, bout_no: null, matched_by: null,
  duration_min: 10, player_load: 40, distance_m: 400, vel_b5: 20, vel_b6: 5, max_velocity: 25, ima_accel: 10, ima_decel: 10, ima_cod_total: 6, long_runs: 1,
  ...o,
});
const hrRow = (avg: number, max: number, z6 = 0, pct: number | null = null) => ({
  avg_heart_rate: avg, max_heart_rate: max, pct_avg_heart_rate: pct,
  hr_zone_1_time_s: 600, hr_zone_2_time_s: 0, hr_zone_3_time_s: 0, hr_zone_4_time_s: 0, hr_zone_5_time_s: 0, hr_zone_6_time_s: z6, hr_zone_7_time_s: 0, hr_zone_8_time_s: 0,
});
const players = (n: number): ReportPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, position: "CM" }));
const S04: LibDrill = { id: "d1", drill_name: "4v4+2", drill_code: "S04", player_load: 40, duration_min: 4, rest_between_reps_s: 120 };
const seen = (n: number): Map<string, PlayerHrMax> => new Map(Array.from({ length: n }, (_, i) => [`p${i + 1}`, { effective: 200, source: "observed" as const }]));

describe("drill report heart rate", () => {
  it("a set is the mean of the belted players only; no belt = —, never 0", () => {
    const rows = [
      base({ player_id: "p1", ...hrRow(150, 180) }),
      base({ player_id: "p2", ...hrRow(170, 190) }),
      base({ player_id: "p3" }), // no belt
    ];
    const r = buildDrillReport({ sessionDate: "2026-12-01", rows, drills: [], plan: null, players: players(3) });
    const h = r.units[0].hr!;
    expect(h.avg).toBe(160);
    expect(h.peak).toBe(190);
    expect(h.belts).toBe(2);
    expect(h.of).toBe(3);
    const none = buildDrillReport({ sessionDate: "2026-12-01", rows: [base({ player_id: "p1" })], drills: [], plan: null, players: players(1) });
    expect(none.units[0].hr).toBeNull();
    expect(hrLine(none.units[0].hr, "en")).toContain("—");
  });

  it("a drill weights each player's sets by minutes; peak is the highest; high minutes add up", () => {
    const set = (b: number, min: number, avg: number, max: number, z6: number) =>
      base({ player_id: "p1", period_norm: `s04 4v4+2 l${b}`, period_name: `S04 4v4+2 L${b}`, period_order: b, drill_id: "d1", drill_code: "S04", bout_no: b, matched_by: "code", duration_min: min, ...hrRow(avg, max, z6) });
    const r = buildDrillReport({ sessionDate: "2026-12-01", rows: [set(1, 6, 150, 170, 60), set(2, 2, 170, 195, 120)], drills: [S04], plan: null, players: players(1) });
    const u = r.units[0];
    expect(u.sets.map((s) => s.hr?.avg)).toEqual([150, 170]);
    expect(u.hr?.avg).toBe(155); // (150×6 + 170×2) / 8
    expect(u.hr?.peak).toBe(195);
    expect(u.hr?.tiers?.high).toBe(3); // (60 + 120) s
  });

  it("the squad's % of max counts age estimates too and says how many; % comes from our HRmax before Catapult's", () => {
    const rows = [base({ player_id: "p1", ...hrRow(170, 190, 0, 87) }), base({ player_id: "p2", ...hrRow(160, 185) }), base({ player_id: "p3", ...hrRow(150, 170) })];
    const hrMax = new Map<string, PlayerHrMax>([["p1", { effective: 200, source: "set" }], ["p2", { effective: 200, source: "estimated" }], ["p3", { effective: null, source: "none" }]]);
    const r = buildDrillReport({ sessionDate: "2026-12-01", rows, drills: [], plan: null, players: players(3), hrMax });
    expect(r.units[0].hr?.pctAvg).toBe(83); // (85 + 80) / 2 — p1 uses 170/200, not Catapult's 87; p3 has no max
    expect(r.units[0].hr?.pctPlayers).toBe(2);
    expect(r.units[0].hr?.pctEstimated).toBe(1);
    expect(r.units[0].hr?.atMatchIntensity).toBe(false); // 82.5% < 85% (Bangsbo 2014)
  });

  it("match intensity flag sits at 85%, not 84%", () => {
    const at = (avg: number) => squadHr(new Map<string, HrSample | null>([["p1", { avg, max: 190, pctAvg: null, zones: zones(), min: 10 }]]), seen(1));
    expect(at(170)?.atMatchIntensity).toBe(true); // 85%
    expect(at(168)?.atMatchIntensity).toBe(false); // 84%
  });

  it("the session uses each player's whole-day reading; the fact names the hottest drill, warm-up aside", () => {
    const rows = [
      base({ player_id: "p1", period_norm: "upphitun", period_name: "Upphitun", period_order: 0, ...hrRow(175, 185) }),
      base({ player_id: "p1", period_norm: "rondo", period_name: "Rondo", period_order: 1, ...hrRow(140, 160) }),
      base({ player_id: "p1", period_norm: "ssg", period_name: "SSG", period_order: 2, ...hrRow(165, 190) }),
      base({ player_id: "p2", period_norm: "ssg", period_name: "SSG", period_order: 2 }),
    ];
    const dayRows = [{ player_id: "p1", ...hrRow(158, 190, 300) }, { player_id: "p2", avg_heart_rate: null, max_heart_rate: null }];
    const r = buildDrillReport({ sessionDate: "2026-12-01", rows, drills: [], plan: null, players: players(2), dayRows });
    expect(r.hr.session?.avg).toBe(158);
    expect(r.hr.session?.belts).toBe(1);
    expect(r.hr.session?.of).toBe(2);
    expect(r.hr.session?.tiers?.high).toBe(5);
    // One belt per drill: no drill is named the hottest (MIN_HOTTEST_BELTS).
    expect(r.hr.fact).toBeNull();
  });

  it("names the hottest drill only among drills with 3 belts or more", () => {
    const read = (avg: number, belts: number) => ({ avg, belts, of: 18, peak: avg + 20, pctAvg: null, atMatchIntensity: false, tiers: null }) as unknown as HrRead;
    const units = [
      { label: "Individual Drill - Fitness", warmup: false, hr: read(190, 1) },
      { label: "SSG", warmup: false, hr: read(165, 14) },
      { label: "Rondo", warmup: false, hr: read(140, 12) },
      { label: "Warm Up", warmup: true, hr: read(170, 14) },
      { label: "Cool down", warmup: false, hr: read(175, 11) },
    ];
    expect(hottestDrillFact(units)?.en).toBe("Highest heart rate of the drills (warm-up aside): SSG, avg 165 bpm · 14 belts.");
    // Only one drill left with enough belts: nothing to compare, no line.
    expect(hottestDrillFact([units[0], units[1]])).toBeNull();
  });

  it("combineSamples with one part returns it unchanged", () => {
    const s: HrSample = { avg: 150, max: 170, pctAvg: null, zones: zones(), min: 5 };
    expect(combineSamples([s])).toBe(s);
    expect(combineSamples([])).toBeNull();
  });
});

describe("per-period heart rate on the write path", () => {
  it("two parts of one period: average weighted by minutes, peak the highest, bands added; no belt → all null", () => {
    const hr = combinePeriodHr([
      { hr: { avg: 150, max: 170, pctAvg: 75, pctMax: 85, zones: [60, 0, 0, 0, 0, 30, 0, 0] }, durationMin: 3 },
      { hr: { avg: 170, max: 190, pctAvg: 85, pctMax: 95, zones: [0, 0, 0, 0, 0, 60, 0, 0] }, durationMin: 1 },
      { hr: undefined, durationMin: 5 },
    ]);
    expect(hr).toEqual({ avg: 155, max: 190, pctAvg: 77.5, pctMax: 95, zones: [60, 0, 0, 0, 0, 90, 0, 0] });
    expect(combinePeriodHr([{ hr: undefined, durationMin: 4 }])).toBeNull();
    expect(Object.values(periodHrColumns(null)).every((v) => v == null)).toBe(true);
    expect(periodHrColumns(hr).hr_zone_6_time_s).toBe(90);
  });

  it("the Catapult period normalizer reads heart rate; an empty band with a belt on is a real 0", () => {
    const row = (id: string, hr: Record<string, number>) => ({ athlete_id: id, period_name: "SSG", start_time: 0, end_time: 600, total_player_load: 50, ...hr });
    const out = normalizeCatapultPeriodStats({ payload: [
      row("a1", { mean_heart_rate: 150, max_heart_rate: 180, percentage_avg_heart_rate: 75, percentage_max_heart_rate: 90, heart_rate_band1_total_duration: 500, heart_rate_band2_total_duration: 100, heart_rate_band6_total_duration: 0 }),
      row("a2", { mean_heart_rate: 0, max_heart_rate: 0 }),
    ] });
    const a1 = out.find((r) => r.athleteKey === "a1")!;
    expect(a1.hr).toEqual({ avg: 150, max: 180, pctAvg: 75, pctMax: 90, zones: [500, 100, 0, 0, 0, 0, 0, 0] });
    expect(out.find((r) => r.athleteKey === "a2")!.hr).toBeUndefined();
  });
});
