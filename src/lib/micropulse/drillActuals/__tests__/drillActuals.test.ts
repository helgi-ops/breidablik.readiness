import { describe, it, expect } from "vitest";
import {
  csvRowsToPeriodRows,
  aggregatePeriodsPerPlayer,
  matchPeriodsToItems,
  combineBouts,
  collapseBouts,
  perBoutActual,
  isSessionTotalName,
  periodHasNoGps,
  templatePatchFromActual,
  longRunsFromBands,
  applyLongRuns,
  boundsFromDayRow,
  PERIOD_METRIC_KEYS,
  IMA_DETAIL_KEYS,
  type DrillActual,
  type SessionItem,
  type DrillMatch,
} from "../index";

// Minimal CSV row helper (only the fields csvRowsToPeriodRows reads).
function row(period: string, athlete: string, pl: number, dist: number) {
  return { periodName: period, athleteId: athlete, athleteName: athlete, raw: { playerLoad: String(pl), totalDistance: String(dist) } };
}

describe("csvRowsToPeriodRows + isSessionTotalName", () => {
  it("drops Session-total and unnamed rows, keeps drills in first-appearance order", () => {
    const rows = [
      row("Session", "A", 300, 5000),
      row("Warm-up", "A", 80, 700),
      row("Rondo", "A", 120, 900),
      row("", "A", 10, 10),
    ];
    const out = csvRowsToPeriodRows(rows);
    expect(out.map((r) => r.periodName)).toEqual(["Warm-up", "Rondo"]);
    expect(out[0].order).toBe(0);
    expect(out[1].order).toBe(1);
  });
  it("isSessionTotalName catches session/total/blank", () => {
    expect(isSessionTotalName("Session")).toBe(true);
    expect(isSessionTotalName("Total")).toBe(true);
    expect(isSessionTotalName("")).toBe(true);
    expect(isSessionTotalName("Rondo")).toBe(false);
  });
});

describe("aggregatePeriodsPerPlayer", () => {
  it("averages each metric per player across the squad", () => {
    const rows = csvRowsToPeriodRows([
      row("Rondo", "A", 100, 800),
      row("Rondo", "B", 140, 1000),
      row("Rondo", "C", 120, 900),
    ]);
    const [g] = aggregatePeriodsPerPlayer(rows);
    expect(g.nPlayers).toBe(3);
    expect(g.perPlayer.player_load).toBe(120); // (100+140+120)/3
    expect(g.perPlayer.distance_m).toBe(900);
  });
});

describe("matchPeriodsToItems", () => {
  const groups = aggregatePeriodsPerPlayer(
    csvRowsToPeriodRows([
      row("Warm-up", "A", 80, 700),
      row("Rondo", "A", 120, 900),
      row("SSG 10v10", "A", 200, 1800),
    ]),
  );

  it("matches by name regardless of order/case/punctuation", () => {
    const items: SessionItem[] = [
      { drill_id: "d1", drill_name: "SSG 10v10", sets: 1 },
      { drill_id: "d2", drill_name: "warm up", sets: 1 }, // punctuation/case differs
      { drill_id: "d3", drill_name: "Rondo", sets: 1 },
    ];
    const { items: out, matchedCount, unmatchedPeriods } = matchPeriodsToItems(items, groups);
    expect(matchedCount).toBe(3);
    expect(unmatchedPeriods).toHaveLength(0);
    expect(out[0].actual?.period_name).toBe("SSG 10v10");
    expect(out[0].actual?.matched_by).toBe("name");
    expect(out[1].actual?.period_name).toBe("Warm-up");
    expect(out[2].actual?.player_load).toBe(120);
  });

  it("falls back to order when names differ", () => {
    const items: SessionItem[] = [
      { drill_id: "d1", drill_name: "Activation", sets: 1 },
      { drill_id: "d2", drill_name: "Possession box", sets: 1 },
      { drill_id: "d3", drill_name: "Big game", sets: 1 },
    ];
    const { items: out, matchedCount } = matchPeriodsToItems(items, groups);
    expect(matchedCount).toBe(3);
    // Order fallback zips by first-appearance: Warm-up, Rondo, SSG 10v10
    expect(out[0].actual?.period_name).toBe("Warm-up");
    expect(out[0].actual?.matched_by).toBe("order");
    expect(out[2].actual?.period_name).toBe("SSG 10v10");
  });

  it("surfaces unmatched periods when there are fewer drills", () => {
    const items: SessionItem[] = [{ drill_id: "d1", drill_name: "Rondo", sets: 1 }];
    const { matchedCount, unmatchedPeriods } = matchPeriodsToItems(items, groups);
    expect(matchedCount).toBe(1);
    expect(unmatchedPeriods.map((g) => g.periodName).sort()).toEqual(["SSG 10v10", "Warm-up"]);
  });

  it("is idempotent (re-running yields the same actuals)", () => {
    const items: SessionItem[] = [{ drill_id: "d1", drill_name: "Rondo", sets: 1 }];
    const once = matchPeriodsToItems(items, groups).items;
    const twice = matchPeriodsToItems(once, groups).items;
    expect(twice[0].actual).toEqual(once[0].actual);
  });
});

// ── IMA detail + indoor rule (2026-11) ───────────────────────────────────────

function imaRow(period: string, athlete: string, raw: Record<string, number>) {
  return { periodName: period, athleteId: athlete, athleteName: athlete, raw: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)])) };
}

describe("CSV → IMA detail per drill", () => {
  it("keeps accel/decel by band and CoD by side, and averages them per player", () => {
    const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([
      imaRow("Rondo", "A", { playerLoad: 80, totalDistance: 0, imaAccelBand1: 6, imaAccelBand2: 2, imaAccelBand3: 2, imaDecelBand3: 4,
        imaCodLeftHigh: 1, imaCodLeftMedium: 3, imaCodLeftLow: 10, imaCodRightHigh: 1, imaCodRightMedium: 1, imaCodRightLow: 4 }),
      imaRow("Rondo", "B", { playerLoad: 100, totalDistance: 0, imaAccelBand1: 4, imaAccelBand2: 2, imaAccelBand3: 0, imaDecelBand3: 2,
        imaCodLeftHigh: 1, imaCodLeftMedium: 1, imaCodLeftLow: 6, imaCodRightHigh: 3, imaCodRightMedium: 3, imaCodRightLow: 8 }),
    ]));
    const p = groups[0].perPlayer;
    expect(p.ima_accel).toBe(8);          // (10 + 6) / 2
    expect([p.ima_accel_low, p.ima_accel_med, p.ima_accel_high]).toEqual([5, 2, 1]);
    expect(p.ima_decel_high).toBe(3);
    expect(p.ima_cod_left).toBe(11);      // (14 + 8) / 2
    expect(p.ima_cod_right).toBe(10);     // (6 + 14) / 2
    expect((p.ima_cod_left ?? 0) + (p.ima_cod_right ?? 0)).toBe(p.ima_cod_total);
  });
  it("every IMA detail key rides through aggregation and the per-player write", () => {
    for (const k of IMA_DETAIL_KEYS) expect(PERIOD_METRIC_KEYS).toContain(k);
  });
});

describe("periodHasNoGps", () => {
  it("is true for load with no distance, false outdoors or without a distance column", () => {
    expect(periodHasNoGps(80, 0)).toBe(true);
    expect(periodHasNoGps(80, 12)).toBe(true);
    expect(periodHasNoGps(80, 217)).toBe(false); // outdoor tactic drill
    expect(periodHasNoGps(80, null)).toBe(false); // no distance column (basketball)
    expect(periodHasNoGps(0, 0)).toBe(false);     // nothing recorded
  });
  it("flags an indoor drill's actual", () => {
    const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([imaRow("Rondo", "A", { playerLoad: 80, totalDistance: 0 })]));
    const { items } = matchPeriodsToItems([{ drill_id: "d1", drill_name: "Rondo" }], groups);
    expect(items[0].actual?.no_gps).toBe(true);
  });
});

describe("templatePatchFromActual", () => {
  const base = (o: Partial<DrillActual>): DrillActual => ({
    player_load: null, player_load_per_min: null, distance_m: null, hir_total: null, vel_b5: null, vel_b6: null,
    max_velocity: null, accel_b23: null, decel_b23: null, accel_total: null, decel_total: null, hmld_m: null,
    metabolic_power_avg: null, metabolic_power_peak: null, duration_min: null, ima_accel: null, ima_decel: null,
    ima_cod_total: null, high_ima: null, jumps: null,
    ima_accel_low: null, ima_accel_med: null, ima_accel_high: null, ima_decel_low: null, ima_decel_med: null, ima_decel_high: null,
    ima_cod_left: null, ima_cod_right: null, ima_cod_med: null, ima_cod_low: null, long_runs: null, long_run_strides: null,
    explosive_efforts: null, explosive_efforts_b2: null,
    fmp_very_low_s: null, fmp_low_s: null, fmp_running_medium_s: null, fmp_running_high_s: null,
    fmp_dynamic_medium_s: null, fmp_dynamic_high_s: null, fmp_total_s: null,
    n_players: 11, matched_by: "name", period_name: "Rondo", ...o,
  });

  it("indoors: writes load + IMA, leaves every GPS column alone, records where it came from", () => {
    const p = templatePatchFromActual(base({ player_load: 74, duration_min: 15, distance_m: 0, hir_total: 0, vel_b5: 0, max_velocity: 0,
      accel_b23: 0, ima_accel: 12, ima_decel: 19, ima_cod_left: 30, ima_cod_right: 27, no_gps: true }), "2026-11-05")!;
    expect(p.player_load).toBe(74);
    expect(p.player_load_per_min).toBeCloseTo(4.93, 2);
    expect(p.ima_accel).toBe(12);
    expect(p.ima_cod_left).toBe(30);
    for (const col of ["distance_m", "hir_total", "vel_b5", "vel_b5_avg", "max_velocity", "accel_b23", "accel_b23_avg"]) expect(p).not.toHaveProperty(col);
    expect(p.measured_on).toBe("2026-11-05");
    expect(p.measured_players).toBe(11);
    expect(p.measured_no_gps).toBe(true);
  });

  it("outdoors: writes GPS and IMA, measured_no_gps false", () => {
    const p = templatePatchFromActual(base({ player_load: 142, distance_m: 641, ima_accel: 13 }), "2026-09-12")!;
    expect(p.distance_m).toBe(641);
    expect(p.ima_accel).toBe(13);
    expect(p.measured_no_gps).toBe(false);
  });

  it("an older actual without the no_gps flag is still treated as indoors when distance is ~0", () => {
    const p = templatePatchFromActual(base({ player_load: 74, distance_m: 0 }), null)!;
    expect(p).not.toHaveProperty("distance_m");
    expect(p).not.toHaveProperty("measured_on");
  });

  it("returns null when there is nothing to write", () => {
    expect(templatePatchFromActual(base({}), "2026-11-05")).toBeNull();
  });
});

describe("long runs per drill (≥18 s under the player's own band edges)", () => {
  const LEGACY = [0, 8, 12, 15, 18, 21, 24, 27, 100];
  const NEW = [0, 2.5, 5, 8, 12, 18, 24, 30, 1000];
  const CATAPULT_DEFAULT = [0, 2.5, 5, 1000, 1000, 1000, 1000, 1000, 1000];
  const fr = { events: [9, 5, 3, 2, 1, 1, 0, 0], strides: [90, 60, 40, 30, 20, 25, 0, 0] };

  it("counts bands 5–8 under the legacy edges and 6–8 under the new ones", () => {
    expect(longRunsFromBands(fr, LEGACY)).toEqual({ long_runs: 2, long_run_strides: 45 });
    expect(longRunsFromBands(fr, NEW)).toEqual({ long_runs: 1, long_run_strides: 25 });
  });
  it("is null, not 0, without an 18 s edge, without edges, or without band counts", () => {
    expect(longRunsFromBands(fr, CATAPULT_DEFAULT)).toEqual({ long_runs: null, long_run_strides: null });
    expect(longRunsFromBands(fr, null)).toEqual({ long_runs: null, long_run_strides: null });
    expect(longRunsFromBands(undefined, LEGACY)).toEqual({ long_runs: null, long_run_strides: null });
  });
  it("0 runs of 18 s+ is a real 0", () => {
    expect(longRunsFromBands({ events: [4, 1, 0, 0, 0, 0, 0, 0], strides: [40, 9, 0, 0, 0, 0, 0, 0] }, LEGACY)).toEqual({ long_runs: 0, long_run_strides: 0 });
  });
  it("applyLongRuns uses each athlete's own edges, then averages per player", () => {
    const base = csvRowsToPeriodRows([
      { periodName: "Rondo", athleteId: "A", athleteName: "A", raw: { playerLoad: "50", totalDistance: "0" } },
      { periodName: "Rondo", athleteId: "B", athleteName: "B", raw: { playerLoad: "60", totalDistance: "0" } },
    ]).map((r) => ({ ...r, frBands: fr }));
    const rows = applyLongRuns(base, (k) => (k === "A" ? LEGACY : NEW));
    expect(rows.map((r) => r.metrics.long_runs)).toEqual([2, 1]);
    expect(aggregatePeriodsPerPlayer(rows)[0].perPlayer.long_runs).toBe(1.5);
  });
  it("boundsFromDayRow trusts only well-formed, known edges", () => {
    expect(boundsFromDayRow({ ima_fr_band_bounds: LEGACY, ima_fr_bounds_source: "detected" })).toEqual(LEGACY);
    expect(boundsFromDayRow({ ima_fr_band_bounds: ["0", "8", "12", "15", "18", "21", "24", "27", "100"], ima_fr_bounds_source: "player" })).toEqual(LEGACY);
    expect(boundsFromDayRow({ ima_fr_band_bounds: LEGACY, ima_fr_bounds_source: "unknown" })).toBeNull();
    expect(boundsFromDayRow({ ima_fr_band_bounds: null })).toBeNull();
    expect(boundsFromDayRow(null)).toBeNull();
  });
  it("an indoor drill's long runs reach the drill template", () => {
    const groups = aggregatePeriodsPerPlayer(applyLongRuns(
      csvRowsToPeriodRows([{ periodName: "Rondo", athleteId: "A", athleteName: "A", raw: { playerLoad: "50", totalDistance: "0" } }]).map((r) => ({ ...r, frBands: fr })),
      () => LEGACY,
    ));
    const { items } = matchPeriodsToItems([{ drill_id: "d1", drill_name: "Rondo" }], groups);
    const patch = templatePatchFromActual(items[0].actual!, "2026-11-05")!;
    expect(patch.long_runs).toBe(2);
    expect(patch.long_run_strides).toBe(45);
    expect(patch.measured_no_gps).toBe(true);
  });
});

describe("drill codes (catalogue 2027)", () => {
  // 4v4+2 played as four bouts, two players; plus an uncoded warm-up and an unplanned coded drill.
  const rowsRaw = [
    row("Upphitun", "A", 60, 900), row("Upphitun", "B", 60, 900),
    ...[1, 2, 3, 4].flatMap((b) => [row(`S04 4v4+2 30x25 L${b}`, "A", 30, 400), row(`S04 4v4+2 30x25 L${b}`, "B", 34, 440)]),
    row("R07 5v2", "A", 20, 200),
  ];
  const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows(rowsRaw));
  const codeToDrill = new Map([["S04", "d-s04"], ["R07", "d-r07"]]);

  it("sums the bouts of a coded drill onto its item", () => {
    const items: SessionItem[] = [
      { drill_id: "d-warm", drill_name: "Warm-up drill", sets: 1 },
      { drill_id: "d-s04", drill_name: "4v4 small goals", sets: 4 },
    ];
    const { items: out, codeMatches, unmatchedPeriods } = matchPeriodsToItems(items, groups, codeToDrill);
    const a = out[1].actual as DrillActual;
    expect(a.matched_by).toBe("code");
    expect(a.bouts).toBe(4);
    expect(a.drill_code).toBe("S04");
    expect(a.player_load).toBe(128); // 4 bouts × (30+34)/2
    expect(a.distance_m).toBe(1680); // 4 × 420
    expect(a.n_players).toBe(2);
    // A coded day: no guessing by order, so the warm-up item stays unmatched.
    expect(out[0].actual).toBeNull();
    expect(unmatchedPeriods.map((g) => g.periodName)).toEqual(["Upphitun"]);
    // Every bout and the unplanned R07 are tied to their drills.
    expect(codeMatches.size).toBe(5);
    expect(codeMatches.get("s04 4v4+2 30x25 l3")).toMatchObject({ drillId: "d-s04", boutNo: 3, drillCode: "S04", matchedBy: "code" });
    expect(codeMatches.get("r07 5v2")).toMatchObject({ drillId: "d-r07", boutNo: null });
  });

  it("a code that is not in the library ties nothing, and still stops the order guess", () => {
    const { items: out, codeMatches } = matchPeriodsToItems([{ drill_id: "x", drill_name: "Other", sets: 1 }], groups, new Map());
    expect(codeMatches.size).toBe(0);
    expect(out[0].actual).toBeNull();
  });

  it("combines bouts: totals add, peaks take the highest, PL/min over the summed time", () => {
    const g = (pl: number, dur: number, vmax: number) => ({ periodName: "x", norm: "x", order: 0, nPlayers: 3, perPlayer: { ...Object.fromEntries(PERIOD_METRIC_KEYS.map((k) => [k, null])), player_load: pl, duration_min: dur, max_velocity: vmax } as DrillActual });
    const { perPlayer, nPlayers } = combineBouts([g(30, 4, 26.1), g(34, 4, 28.4)]);
    expect(perPlayer.player_load).toBe(64);
    expect(perPlayer.duration_min).toBe(8);
    expect(perPlayer.max_velocity).toBe(28.4);
    expect(perPlayer.player_load_per_min).toBe(8);
    expect(nPlayers).toBe(3);
  });

  it("the drill template is calibrated per bout", () => {
    const base = Object.fromEntries(PERIOD_METRIC_KEYS.map((k) => [k, null])) as unknown as DrillActual;
    const a: DrillActual = { ...base, player_load: 128, duration_min: 16, max_velocity: 28, player_load_per_min: 8, n_players: 2, matched_by: "code", period_name: "S04", bouts: 4 };
    const one = perBoutActual(a);
    expect(one.player_load).toBe(32);
    expect(one.duration_min).toBe(4);
    expect(one.max_velocity).toBe(28);
    expect(one.player_load_per_min).toBe(8);
    const single = { ...a, bouts: 1 };
    expect(perBoutActual(single)).toBe(single);
  });

  it("player rows: bouts of one drill read as one drill", () => {
    const rows = [
      { drill_id: "d-s04", bout_no: 1, period_name: "S04 4v4+2 L1", period_order: 1, distance_m: 400, max_velocity: 26 },
      { drill_id: "d-s04", bout_no: 2, period_name: "S04 4v4+2 L2", period_order: 2, distance_m: 420, max_velocity: 28 },
      { drill_id: "d-warm", bout_no: null, period_name: "Warm-up", period_order: 0, distance_m: 900, max_velocity: 20 },
      { drill_id: null, bout_no: null, period_name: "Something", period_order: 3, distance_m: 100, max_velocity: 15 },
    ];
    const out = collapseBouts(rows);
    expect(out).toHaveLength(3);
    const s04 = out.find((r) => r.drill_id === "d-s04")!;
    expect(s04).toMatchObject({ bouts: 2, period_name: "S04 4v4+2", period_order: 1, distance_m: 820, max_velocity: 28 });
  });
});

describe("sets named after the drill (\"SSG 11v11 3\" = set 3)", () => {
  // 7 Dec 2026 shape: warm-up by name, two drills cut into numbered sets, two periods for drills not in the plan.
  const rowsRaw = [
    row("Warm Up", "A", 60, 900),
    row("3 Short,  1 long game", "A", 50, 600),
    row("ARB finishing 1", "A", 20, 200),
    ...[1, 2].map((n) => row(`Build-up center ${n}`, "A", 25 + n, 300)),
    ...[3, 1, 2].map((n) => row(`SSG 11V11 ${n}`, "A", 40 + n, 500)),
  ];
  const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows(rowsRaw));
  const items: SessionItem[] = [
    { drill_id: "d-warm", drill_name: "Warm up", sets: 1 },
    { drill_id: "d-p01", drill_name: "Build Up Center", sets: 2 },
    { drill_id: "d-m01", drill_name: "SSG 11v11", sets: 3 },
  ];

  it("sums the numbered sets onto the drill, in set order", () => {
    const { items: out, setMatches } = matchPeriodsToItems(items, groups);
    expect(out[0].actual?.matched_by).toBe("name");
    const bu = out[1].actual as DrillActual;
    expect(bu).toMatchObject({ matched_by: "name", bouts: 2, player_load: 53, distance_m: 600 });
    expect(bu.drill_code).toBeUndefined();
    const ssg = out[2].actual as DrillActual;
    expect(ssg).toMatchObject({ matched_by: "name", bouts: 3, player_load: 126, period_name: "SSG 11V11 1" });
    expect(setMatches.get("ssg 11v11 3")).toMatchObject({ drillId: "d-m01", matchedBy: "name", boutNo: 3 });
    expect(setMatches.get("build up center 2")).toMatchObject({ drillId: "d-p01", boutNo: 2 });
    expect(setMatches.size).toBe(5);
  });

  it("a day cut into named sets is never paired by order: other periods stay unmatched", () => {
    const { items: out, unmatchedPeriods } = matchPeriodsToItems(
      [...items, { drill_id: "d-x", drill_name: "Finishing", sets: 1 }],
      groups,
    );
    expect(out[3].actual).toBeNull();
    expect(unmatchedPeriods.map((g) => g.periodName).sort()).toEqual(["3 Short,  1 long game", "ARB finishing 1"]);
  });

  it("only the exact drill name counts as the base: \"11V11\" does not take \"SSG 11V11 n\"", () => {
    const { items: out } = matchPeriodsToItems([{ drill_id: "d-m01", drill_name: "11V11", sets: 1 }], groups);
    expect(out[0].actual).toBeNull();
  });

  it("an exact name still wins over a numbered set", () => {
    const g2 = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([row("Rondo 2", "A", 10, 100), row("Rondo", "A", 20, 200)]));
    const { items: out } = matchPeriodsToItems([{ drill_id: "d1", drill_name: "Rondo 2", sets: 1 }], g2);
    expect(out[0].actual).toMatchObject({ matched_by: "name", player_load: 10 });
    expect(out[0].actual?.bouts).toBeUndefined();
  });

  it("collapses named sets for the player view and drops the set number from the name", () => {
    const out = collapseBouts([
      { drill_id: "d-m01", bout_no: 1, period_name: "SSG 11V11 1", period_order: 4, player_load: 40 },
      { drill_id: "d-m01", bout_no: 2, period_name: "SSG 11V11 2", period_order: 6, player_load: 42 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ bouts: 2, period_name: "SSG 11V11", player_load: 82, period_order: 4 });
  });
});

describe("matchPeriodsToItems: periods whose name is a drill's whole definition", () => {
  const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([
    row("Rondo", "A", 50, 400), row("SSG 6v6 40x25", "A", 60, 500), row("SSG 6v6 40x25 1", "A", 70, 600), row("Cool Down", "A", 5, 100),
  ]));
  const m = (n: string, bout: number): [string, DrillMatch] => [n, { drillId: "s15", matchedBy: "name", periodName: n, boutNo: bout, drillCode: "S15" }];
  const spec = new Map<string, DrillMatch>([m("ssg 6v6 40x25", 1), m("ssg 6v6 40x25 1", 2)]);
  it("ties them without a planned session", () => {
    const { setMatches } = matchPeriodsToItems([], groups, new Map(), spec);
    expect([...setMatches.values()].map((x) => [x.drillId, x.boutNo])).toEqual([["s15", 1], ["s15", 2]]);
  });
  it("fills the planned drill with its sets, and the order never guesses for the others", () => {
    const { items, unmatchedPeriods } = matchPeriodsToItems([{ drill_id: "s15", drill_name: "Small game" }, { drill_id: "x", drill_name: "Finishing" }], groups, new Map(), spec);
    expect(items[0].actual).toMatchObject({ bouts: 2, matched_by: "name", drill_code: "S15", player_load: 130, period_name: "SSG 6v6 40x25" });
    expect(items[1].actual).toBeFalsy();
    expect(unmatchedPeriods.map((g) => (typeof g === "string" ? g : (g as { periodName: string }).periodName))).toEqual(["Rondo", "Cool Down"]);
  });
});
