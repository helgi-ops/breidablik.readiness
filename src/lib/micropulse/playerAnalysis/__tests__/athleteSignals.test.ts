import { describe, it, expect } from "vitest";
import { reduceGps, reduceForceDecks, reduceImtp, reduceVbt, reduceBilateral, reduceMatchDurability, mergeSignals, type GpsRow } from "../athleteSignals";

const gps = (o: Partial<GpsRow> & { player_id: string; date: string }): GpsRow => ({
  max_velocity: null, ima_accel: null, accelerations: null, ima_decel: null, decelerations: null,
  ima_cod: null, cod_events: null, high_speed_distance: null, hir_dist: null,
  total_distance: null, session_duration_minutes: null, ...o,
});

describe("reduceGps", () => {
  it("takes best plausible top speed and drops bad fixes", () => {
    const m = reduceGps([
      gps({ player_id: "a", date: "2026-06-01", max_velocity: 31.2, total_distance: 5000, session_duration_minutes: 90 }),
      gps({ player_id: "a", date: "2026-06-08", max_velocity: 99, total_distance: 5000, session_duration_minutes: 90 }), // implausible → ignored
    ]);
    expect(m.get("a")!.speed!.value).toBe(31.2);
    expect(m.get("a")!.speed!.unit).toBe("km/h");
  });

  it("computes per-90 rates only from valid-GPS sessions and needs a minimum count", () => {
    const rows = [1, 2, 3].map((i) => gps({
      player_id: "a", date: `2026-06-0${i}`, ima_accel: 45, high_speed_distance: 600,
      total_distance: 6000, session_duration_minutes: 90,
    }));
    const m = reduceGps(rows);
    expect(m.get("a")!.acceleration!.value).toBeCloseTo(45, 0); // 45 per 90 min
    expect(m.get("a")!.work_capacity!.value).toBeCloseTo(600, 0);
    expect(m.get("a")!.acceleration!.sampleSize).toBe(3);
  });

  it("skips per-90 when a session has no GPS lock (~0 distance) and count falls short", () => {
    const m = reduceGps([
      gps({ player_id: "a", date: "2026-06-01", ima_accel: 40, total_distance: 5, session_duration_minutes: 90 }), // ~0 dist
    ]);
    expect(m.get("a")!.acceleration).toBeUndefined();
  });
});

describe("reduceForceDecks", () => {
  it("uses the latest test day's trial MEAN for reactive power and abs asymmetry for robustness", () => {
    const m = reduceForceDecks([
      { microplayer_id: "a", test_timestamp: "2026-05-01T10:00:00Z", test_type: "CMJ", rsi_mod: 0.30, relative_peak_power_w_kg: 50, asymmetry_percent: 8, is_valid: true },
      { microplayer_id: "a", test_timestamp: "2026-07-01T10:00:00Z", test_type: "CMJ", rsi_mod: 0.40, relative_peak_power_w_kg: 55, asymmetry_percent: -4, is_valid: true },
      { microplayer_id: "a", test_timestamp: "2026-07-01T10:05:00Z", test_type: "CMJ", rsi_mod: 0.50, relative_peak_power_w_kg: 57, asymmetry_percent: 2, is_valid: true },
    ]);
    expect(m.get("a")!.reactive_power!.value).toBeCloseTo(0.45, 2); // mean of the two 07-01 trials
    expect(m.get("a")!.robustness!.value).toBeCloseTo(3, 1);         // mean(|−4|, |2|) = 3
  });
});

describe("reduceImtp", () => {
  const row = (pid: string, code: string, value: number, limb: string, ts = "2026-07-01T10:00:00Z") =>
    ({ microplayer_id: pid, test_timestamp: ts, metric_code: code, value, limb });

  it("reads VALD's own N/kg from whole-test trials only (never the Left/Right/Asym rows)", () => {
    const m = reduceImtp([
      row("a", "ISO_BM_REL_FORCE_PEAK", 26, "Trial"), row("a", "ISO_BM_REL_FORCE_PEAK", 28, "Trial"),
      row("a", "PEAK_VERTICAL_FORCE", 2000, "Trial"), row("a", "PEAK_VERTICAL_FORCE", 1000, "Left"),
      row("a", "PEAK_VERTICAL_FORCE", 1000, "Right"), row("a", "PEAK_VERTICAL_FORCE", -2, "Asym"),
    ]);
    expect(m.get("a")!.max_strength).toMatchObject({ value: 27, unit: "N/kg", sampleSize: 2 });
  });

  it("leaves out a per-kg value no player can pull (the plate had no body mass, 2026-12-17)", () => {
    const m = reduceImtp([row("a", "ISO_BM_REL_FORCE_PEAK", 2224, "Trial"), row("a", "ISO_BM_REL_FORCE_PEAK", 28, "Trial", "2026-07-01T10:01:00Z")]);
    expect(m.get("a")!.max_strength).toMatchObject({ value: 28, sampleSize: 1 });
  });

  it("takes the latest test day and keeps every day on the trend series", () => {
    const m = reduceImtp([
      row("a", "ISO_BM_REL_FORCE_PEAK", 24, "Trial", "2026-01-10T10:00:00Z"),
      row("a", "ISO_BM_REL_FORCE_PEAK", 30, "Trial", "2026-07-01T10:00:00Z"),
    ]);
    expect(m.get("a")!.max_strength!.value).toBe(30);
    expect(m.get("a")!.max_strength!.series).toEqual([{ date: "2026-01-10", value: 24 }, { date: "2026-07-01", value: 30 }]);
  });

  it("divides absolute force by a recorded body mass for a player without VALD's N/kg", () => {
    const m = reduceImtp([
      row("a", "ISO_BM_REL_FORCE_PEAK", 27, "Trial"), row("a", "PEAK_VERTICAL_FORCE", 2100, "Trial"),
      row("b", "PEAK_VERTICAL_FORCE", 2000, "Trial"),
    ], new Map([["b", 80]]));
    expect(m.get("b")!.max_strength).toMatchObject({ value: 25, unit: "N/kg", source: "IMTP ÷ body mass" });
  });

  it("never assumes a mass: absolute newtons for the whole squad when N/kg is the thinner read", () => {
    const m = reduceImtp([
      row("a", "ISO_BM_REL_FORCE_PEAK", 27, "Trial"), row("a", "PEAK_VERTICAL_FORCE", 2100, "Trial"),
      row("b", "PEAK_VERTICAL_FORCE", 2000, "Trial"), row("c", "PEAK_VERTICAL_FORCE", 2400, "Trial"),
    ]);
    expect(m.get("a")!.max_strength).toMatchObject({ value: 2100, unit: "N" });
    expect(m.get("b")!.max_strength).toMatchObject({ value: 2000, unit: "N" });
  });

  it("uses 'Both' only for a test with no 'Trial' rows (older imports)", () => {
    const m = reduceImtp([row("a", "PEAK_VERTICAL_FORCE", 1900, "Both")]);
    expect(m.get("a")!.max_strength!.value).toBe(1900);
  });
});

describe("reduceBilateral", () => {
  it("means (left + right) / 2 across the latest day's trials and skips one-sided trials", () => {
    const m = reduceBilateral([
      { playerId: "a", ts: "2026-03-01T09:00:00Z", leftN: 300, rightN: 320 },
      { playerId: "a", ts: "2026-06-01T09:00:00Z", leftN: 340, rightN: 360 },
      { playerId: "a", ts: "2026-06-01T09:05:00Z", leftN: 360, rightN: 380 },
      { playerId: "a", ts: "2026-06-01T09:10:00Z", leftN: 500, rightN: null }, // one side only → skipped
    ], "hamstring_strength", "NordBord");
    const h = m.get("a")!.hamstring_strength!;
    expect(h).toMatchObject({ value: 360, unit: "N", source: "NordBord", date: "2026-06-01", sampleSize: 2 });
    expect(h.series).toEqual([{ date: "2026-03-01", value: 310 }, { date: "2026-06-01", value: 360 }]);
  });
});

describe("reduceMatchDurability", () => {
  it("needs 3 matches and keeps the typical 2nd-half change", () => {
    const m = reduceMatchDurability([
      { playerId: "a", typicalPctChangeHigh: -12.34, nMatches: 5, latestDate: "2026-10-01" },
      { playerId: "b", typicalPctChangeHigh: -30, nMatches: 2, latestDate: "2026-10-01" },
    ]);
    expect(m.get("a")!.match_durability).toMatchObject({ value: -12.3, sampleSize: 5 });
    expect(m.has("b")).toBe(false);
  });
});

describe("reduceVbt", () => {
  it("ranks on the squad's most-common lift and takes the player's best power", () => {
    const m = reduceVbt([
      { player_id: "a", session_date: "2026-06-01", exercise_name: "Deadlift (Trap Bar)", peak_power: 2000 },
      { player_id: "a", session_date: "2026-06-08", exercise_name: "Deadlift (Trap Bar)", peak_power: 2300 },
      { player_id: "a", session_date: "2026-06-08", exercise_name: "Bench Press", peak_power: 900 }, // not the dominant lift
    ]);
    expect(m.get("a")!.vbt_power!.value).toBe(2300);
    expect(m.get("a")!.vbt_power!.unit).toContain("Deadlift (Trap Bar)");
  });
});

describe("mergeSignals", () => {
  it("merges per-source maps into one set per player", () => {
    const merged = mergeSignals([
      reduceGps([gps({ player_id: "a", date: "2026-06-01", max_velocity: 32, total_distance: 5000, session_duration_minutes: 90 })]),
      reduceImtp([{ microplayer_id: "a", test_timestamp: "2026-07-01T00:00:00Z", metric_code: "PEAK_VERTICAL_FORCE", value: 2100 }]),
    ]);
    expect(merged.get("a")!.speed!.value).toBe(32);
    expect(merged.get("a")!.max_strength!.value).toBe(2100);
  });
});
