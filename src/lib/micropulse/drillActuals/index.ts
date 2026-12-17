/**
 * Per-drill ACTUAL load from Catapult OpenField "periods".
 *
 * A coach splits a performed session into periods in OpenField (one per drill).
 * On CSV upload / API sync we read each period's per-athlete metrics, collapse
 * them to a squad MEAN-PER-PLAYER (matching how drill templates and session
 * totals are per-player), match each period to a drill, and write the result
 * onto `saved_sessions.items[].actual` so the coach sees planned vs actual.
 *
 * Matching, in order (drill catalogue 2027, drillCatalogue.ts):
 *   1. code — the period starts with a drill code ("S04 4v4+2 30x25 L2"); bouts L1…Ln of one drill are
 *      summed. Works against the team's whole library, with or without a built session that day.
 *   2. name — period name == drill name.
 *   3. order — leftover periods zipped with leftover drills; skipped when any period carries a code,
 *      because a coded day is named on purpose and guessing by order would mislabel it.
 * A coach's manual match (player_drill_load.matched_by = 'manual') is kept on every re-sync.
 *
 * The CSV path and the API path both produce `PeriodRow[]`, so the matching and
 * write-back logic below is shared and provider-agnostic.
 */

import { bandsAtOrAbove } from "@/lib/integrations/catapult/freeRunningBands";
import { LONG_RUN_MIN_S } from "@/lib/micropulse/longRuns";
import { nameClashesWithCard, parseNamedSet, parsePeriodCode, periodBoutNo, type CardShape } from "@/lib/micropulse/drillCatalogue";
import { drillsFromPeriodNames } from "@/lib/micropulse/drillSpecServer";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";
import { normPeriodName } from "./names";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- accept any Supabase client (admin or server)
type Sb = any;

/** Canonical per-drill metric keys — aligned with the drill_library columns. */
export type PeriodMetrics = {
  // GPS / load (every tier)
  player_load: number | null;
  player_load_per_min: number | null;
  distance_m: number | null;
  hir_total: number | null;          // high-intensity running distance (m)
  vel_b5: number | null;             // high-speed distance (m)
  vel_b6: number | null;             // sprint distance (m)
  max_velocity: number | null;
  accel_b23: number | null;
  decel_b23: number | null;
  accel_total: number | null;
  decel_total: number | null;
  hmld_m: number | null;             // high metabolic load distance (m)
  metabolic_power_avg: number | null;
  metabolic_power_peak: number | null;
  duration_min: number | null;
  // IMA — Pro / Vector Pro only (stay null on Core, which has no IMA)
  ima_accel: number | null;
  ima_decel: number | null;
  ima_cod_total: number | null;
  high_ima: number | null;           // hard changes of direction (IMA CoD left + right, band 3)
  jumps: number | null;
  // IMA detail (added 2026-11). Catapult intensity bands: 1 = low, 2 = medium, 3 = hard.
  // Inertial, so real indoors where GPS has no lock. low + med + high = the total.
  ima_accel_low: number | null;
  ima_accel_med: number | null;
  ima_accel_high: number | null;
  ima_decel_low: number | null;
  ima_decel_med: number | null;
  ima_decel_high: number | null;
  ima_cod_left: number | null;       // all intensities; left + right = ima_cod_total
  ima_cod_right: number | null;
  ima_cod_med: number | null;        // left + right, medium (hard = high_ima)
  ima_cod_low: number | null;        // left + right, low
  // Long runs (IMA Free Running, runs lasting ≥18 s) and the strides in them. Counted from the per-band
  // run counts with the player's own band edges (applyLongRuns). Per drill Catapult gives no distance or
  // time for these runs, so their pace is unknown: jogs included, never running load.
  long_runs: number | null;
  long_run_strides: number | null;
  // Catapult "Explosive Efforts" (count): band 3 only (IMA high accel + decel + CoD left + right). Null when not sent.
  explosive_efforts: number | null;
  // Catapult "Explosive Efforts (B2)" (IMA medium, 2026-12-09). B2 + B3 = OpenField's "Explosive Efforts B2-3".
  explosive_efforts_b2: number | null;
  // Football Movement Profile per drill (2026-12-08): seconds in each of Catapult's six inertial movement types
  // ("running" = straight running, "dynamic" = cutting, turning, short bursts). Null when not sent for the period.
  fmp_very_low_s: number | null;
  fmp_low_s: number | null;
  fmp_running_medium_s: number | null;
  fmp_running_high_s: number | null;
  fmp_dynamic_medium_s: number | null;
  fmp_dynamic_high_s: number | null;
  fmp_total_s: number | null;
};

/** The IMA detail keys (stored on player_drill_load and drill_library under the same names). */
export const IMA_DETAIL_KEYS = [
  "ima_accel_low", "ima_accel_med", "ima_accel_high",
  "ima_decel_low", "ima_decel_med", "ima_decel_high",
  "ima_cod_left", "ima_cod_right", "ima_cod_med", "ima_cod_low",
] as const satisfies readonly (keyof PeriodMetrics)[];

/** FMP duration keys (player_drill_load only; seconds, summed across sets like any total). */
export const FMP_KEYS = [
  "fmp_very_low_s", "fmp_low_s", "fmp_running_medium_s", "fmp_running_high_s",
  "fmp_dynamic_medium_s", "fmp_dynamic_high_s", "fmp_total_s",
] as const satisfies readonly (keyof PeriodMetrics)[];

/** Long-run keys (same names on player_drill_load and drill_library). */
export const LONG_RUN_KEYS = ["long_runs", "long_run_strides"] as const satisfies readonly (keyof PeriodMetrics)[];

export const PERIOD_METRIC_KEYS: (keyof PeriodMetrics)[] = [
  "player_load", "player_load_per_min", "distance_m", "hir_total", "vel_b5", "vel_b6",
  "max_velocity", "accel_b23", "decel_b23", "accel_total", "decel_total", "hmld_m",
  "metabolic_power_avg", "metabolic_power_peak", "duration_min",
  "ima_accel", "ima_decel", "ima_cod_total", "high_ima", "jumps",
  ...IMA_DETAIL_KEYS,
  ...LONG_RUN_KEYS,
  "explosive_efforts",
  "explosive_efforts_b2",
  ...FMP_KEYS,
];

/** Metrics that need a satellite lock. Indoors they read 0 — a missing reading, not a 0-metre drill. */
export const GPS_METRIC_KEYS = [
  "distance_m", "hir_total", "vel_b5", "vel_b6", "max_velocity",
  "accel_b23", "decel_b23", "accel_total", "decel_total",
  "hmld_m", "metabolic_power_avg", "metabolic_power_peak", "explosive_efforts", "explosive_efforts_b2",
] as const satisfies readonly (keyof PeriodMetrics)[];

/** Squad-mean distance under this, with real Player Load, = no GPS reading for that drill (indoors).
 *  Same idea as `hasNoGpsReading` in periodization (200 m for a whole day); a drill is shorter, and an
 *  outdoor static drill (free kicks, tactics) still logs tens of metres. HK indoor drills read 0 m. */
export const NO_GPS_DRILL_MAX_M = 20;

/** True when a drill/period has Player Load but (almost) no distance: indoors, no satellite lock.
 *  A feed without a distance column at all (null) is not this case. */
export function periodHasNoGps(playerLoad: number | null, distanceM: number | null): boolean {
  return playerLoad != null && playerLoad > 0 && distanceM != null && distanceM < NO_GPS_DRILL_MAX_M;
}

/** One athlete's numbers for one period of a performed session. */
export type PeriodRow = {
  periodName: string;
  /** First-appearance order of the period in the export = drill order (for the order fallback). */
  order: number;
  /** Athlete identity — used to count squad coverage and average per player. */
  athleteKey: string;
  metrics: PeriodMetrics;
  /** Raw IMA Free Running counts per band (index 0 = band 1 … 7 = band 8), when the source sent them.
   *  Turned into long_runs / long_run_strides by `applyLongRuns` once the athlete's band edges are known. */
  frBands?: FrPeriodBands;
  /** Heart rate in this period, when the athlete wore a belt (Catapult API; CSV avg/max only). */
  hr?: PeriodHr;
};

export type FrPeriodBands = { events: Array<number | null>; strides: Array<number | null> };

/**
 * Heart rate for one athlete in one period (Catapult per-period HR, belt worn). Kept OFF PeriodMetrics on
 * purpose: it lands on player_drill_load only and never feeds drill-library averages or template
 * calibration. zones = seconds in OpenField HR bands 1..8 (index 0 = band 1).
 */
export type PeriodHr = {
  avg: number | null;
  max: number | null;
  pctAvg: number | null;
  pctMax: number | null;
  zones: Array<number | null>;
};

/** player_drill_load HR columns, in write order. */
export const PERIOD_HR_COLUMNS = [
  "avg_heart_rate", "max_heart_rate", "pct_avg_heart_rate", "pct_max_heart_rate",
  "hr_zone_1_time_s", "hr_zone_2_time_s", "hr_zone_3_time_s", "hr_zone_4_time_s",
  "hr_zone_5_time_s", "hr_zone_6_time_s", "hr_zone_7_time_s", "hr_zone_8_time_s",
] as const;

/**
 * One athlete's period parts (normally one; two when a period name repeats) → one HR reading.
 * Average and %-of-max-average are weighted by each part's minutes (1 when unknown); peak and %-of-max-peak
 * are the highest; zone seconds are summed. Parts without a belt reading are ignored; none → null.
 */
export function combinePeriodHr(parts: Array<{ hr: PeriodHr | undefined | null; durationMin: number | null }>): PeriodHr | null {
  const worn = parts.filter((p) => p.hr && (p.hr.avg != null || p.hr.max != null));
  if (!worn.length) return null;
  const wAvg = (pick: (h: PeriodHr) => number | null): number | null => {
    let s = 0, w = 0;
    for (const p of worn) {
      const v = pick(p.hr!);
      if (v == null) continue;
      const wt = p.durationMin != null && p.durationMin > 0 ? p.durationMin : 1;
      s += v * wt; w += wt;
    }
    return w > 0 ? Math.round((s / w) * 10) / 10 : null;
  };
  const peak = (pick: (h: PeriodHr) => number | null): number | null => {
    const vs = worn.map((p) => pick(p.hr!)).filter((v): v is number => v != null);
    return vs.length ? Math.max(...vs) : null;
  };
  const zones = Array.from({ length: 8 }, (_, i) => {
    const vs = worn.map((p) => p.hr!.zones[i] ?? null);
    return vs.every((v) => v == null) ? null : Math.round(vs.reduce((a: number, v) => a + (v ?? 0), 0));
  });
  return { avg: wAvg((h) => h.avg), max: peak((h) => h.max), pctAvg: wAvg((h) => h.pctAvg), pctMax: peak((h) => h.pctMax), zones };
}

/** PeriodHr → the player_drill_load HR columns (all null when no belt reading). */
export function periodHrColumns(hr: PeriodHr | null): Record<(typeof PERIOD_HR_COLUMNS)[number], number | null> {
  const z = (i: number) => hr?.zones[i] ?? null;
  return {
    avg_heart_rate: hr?.avg ?? null,
    max_heart_rate: hr?.max ?? null,
    pct_avg_heart_rate: hr?.pctAvg ?? null,
    pct_max_heart_rate: hr?.pctMax ?? null,
    hr_zone_1_time_s: z(0), hr_zone_2_time_s: z(1), hr_zone_3_time_s: z(2), hr_zone_4_time_s: z(3),
    hr_zone_5_time_s: z(4), hr_zone_6_time_s: z(5), hr_zone_7_time_s: z(6), hr_zone_8_time_s: z(7),
  };
}

/**
 * Long runs (≥18 s) and their strides for one period, from its per-band counts and the band edges the
 * athlete's session was classified with. Null when the edges have no 18 s edge (Catapult's 3-band default)
 * or the source sent no band counts — a missing reading, never 0.
 */
export function longRunsFromBands(fr: FrPeriodBands | undefined, bounds: readonly number[] | null): { long_runs: number | null; long_run_strides: number | null } {
  const none = { long_runs: null, long_run_strides: null };
  if (!fr || !bounds) return none;
  const bands = bandsAtOrAbove(bounds, LONG_RUN_MIN_S);
  if (!bands) return none;
  const sum = (xs: Array<number | null>) => {
    const v = bands.map((b) => xs[b - 1]).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) : null;
  };
  return { long_runs: sum(fr.events), long_run_strides: sum(fr.strides) };
}

/**
 * The band edges of a player's day row (player_external_load_daily), or null when they can't be trusted:
 * missing, malformed, or `ima_fr_bounds_source = 'unknown'` (the row fits no known config). A drill is part
 * of the same session, so Catapult classified its runs with the same edges as the day.
 */
export function boundsFromDayRow(row: { ima_fr_band_bounds?: unknown; ima_fr_bounds_source?: unknown } | null | undefined): number[] | null {
  if (!row || row.ima_fr_bounds_source === "unknown") return null;
  const b = row.ima_fr_band_bounds;
  if (!Array.isArray(b) || b.length !== 9) return null;
  const n = b.map((x) => (typeof x === "string" ? Number(x) : x));
  return n.every((x) => typeof x === "number" && Number.isFinite(x)) ? (n as number[]) : null;
}

/** Each player's band edges on a date (catapult day rows), keyed by player id. Best-effort: empty on error. */
export async function loadDayBandBounds(sb: Sb, dateISO: string, playerIds: string[]): Promise<Map<string, number[] | null>> {
  const out = new Map<string, number[] | null>();
  if (!playerIds.length) return out;
  const { data, error } = await sb
    .from("player_external_load_daily")
    .select("player_id, ima_fr_band_bounds, ima_fr_bounds_source")
    .eq("date", dateISO)
    .eq("source", "catapult")
    .in("player_id", playerIds);
  if (error) return out;
  for (const r of (data ?? []) as Array<{ player_id: string; ima_fr_band_bounds: unknown; ima_fr_bounds_source: unknown }>) {
    out.set(r.player_id, boundsFromDayRow(r));
  }
  return out;
}

/** Fill long_runs / long_run_strides on every period row whose athlete's band edges are known. */
export function applyLongRuns(rows: PeriodRow[], boundsFor: (athleteKey: string) => readonly number[] | null): PeriodRow[] {
  return rows.map((r) => {
    if (!r.frBands) return r;
    const lr = longRunsFromBands(r.frBands, boundsFor(r.athleteKey));
    return { ...r, metrics: { ...r.metrics, ...lr } };
  });
}

/** A period aggregated across the squad → mean per player. */
export type PeriodGroup = {
  periodName: string;
  norm: string;
  order: number;
  nPlayers: number;
  perPlayer: PeriodMetrics;
};

/** How a period was tied to a drill. */
export type MatchedBy = "code" | "name" | "order" | "manual";

/** What lands on saved_sessions.items[].actual. */
export type DrillActual = PeriodMetrics & {
  n_players: number;
  matched_by: MatchedBy;
  period_name: string;
  /** Sets (code "L2" or named "SSG 11v11 3"): how many periods were summed; the drill code on code matches. */
  bouts?: number;
  drill_code?: string;
  /** Sets: each set's length in minutes (mean per player), in set order. null = no time in that period. */
  bout_minutes?: Array<number | null>;
  /** Indoors: Player Load but no distance → GPS metrics are a missing reading (absent on older actuals). */
  no_gps?: boolean;
};

export type SessionItem = {
  drill_id?: string | null;
  drill_name?: string | null;
  sets?: number;
  actual?: DrillActual | null;
  [k: string]: unknown;
};

/** Which drill (if any) a normalized period matched to — the map that lets the
 *  per-player write reuse writeSessionActuals's matching, no duplication. */
export type DrillMatch = {
  drillId: string | null;
  matchedBy: MatchedBy | null;
  periodName: string;
  /** Bout number from the period name ("… L2" → 2), when it has one. */
  boutNo?: number | null;
  drillCode?: string | null;
};

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

export { normPeriodName };

/** A period name that is really a whole-session total, not a drill. */
export function isSessionTotalName(name: string | null | undefined): boolean {
  const n = normPeriodName(String(name ?? ""));
  return n === "" || n === "session" || n === "whole session" || n === "total";
}

/** Null-safe sum of two optional numbers (null when both are null). */
const sum2 = (a: number | null, b: number | null): number | null => (a == null && b == null ? null : (a ?? 0) + (b ?? 0));
const sumN = (...xs: (number | null)[]): number | null => (xs.every((x) => x == null) ? null : xs.reduce((s, x) => (s ?? 0) + (x ?? 0), 0 as number | null));

/**
 * Map a Catapult CSV `raw` metric bag (canonical keys from catalog.ts) to the
 * per-drill metric shape. IMA columns are only present on Pro/Vector Pro exports
 * (Core has none) and stay null there.
 */
export function csvRawToMetrics(raw: Record<string, string>): PeriodMetrics {
  return {
    player_load: num(raw.playerLoad),
    player_load_per_min: num(raw.playerLoadPerMinute),
    distance_m: num(raw.totalDistance),
    hir_total: num(raw.highSpeedDistance),
    vel_b5: num(raw.velocityBand5Distance),
    vel_b6: num(raw.velocityBand6Distance) ?? num(raw.sprintDistance),
    max_velocity: num(raw.maxVelocity),
    accel_b23: num(raw.accelB23Efforts),
    decel_b23: num(raw.decelB23Efforts),
    accel_total: num(raw.totalAccelerations),
    decel_total: num(raw.totalDecelerations),
    hmld_m: num(raw.hmld),
    metabolic_power_avg: num(raw.metabolicPower),
    metabolic_power_peak: null,
    duration_min: num(raw.durationMinutes),
    ima_accel: sumN(num(raw.imaAccelBand1), num(raw.imaAccelBand2), num(raw.imaAccelBand3)),
    ima_decel: sumN(num(raw.imaDecelBand1), num(raw.imaDecelBand2), num(raw.imaDecelBand3)),
    ima_cod_total: sumN(
      num(raw.imaCodLeftHigh), num(raw.imaCodLeftMedium), num(raw.imaCodLeftLow),
      num(raw.imaCodRightHigh), num(raw.imaCodRightMedium), num(raw.imaCodRightLow),
    ),
    high_ima: sum2(num(raw.imaCodLeftHigh), num(raw.imaCodRightHigh)),
    jumps: null,
    ima_accel_low: num(raw.imaAccelBand1),
    ima_accel_med: num(raw.imaAccelBand2),
    ima_accel_high: num(raw.imaAccelBand3),
    ima_decel_low: num(raw.imaDecelBand1),
    ima_decel_med: num(raw.imaDecelBand2),
    ima_decel_high: num(raw.imaDecelBand3),
    ima_cod_left: sumN(num(raw.imaCodLeftHigh), num(raw.imaCodLeftMedium), num(raw.imaCodLeftLow)),
    ima_cod_right: sumN(num(raw.imaCodRightHigh), num(raw.imaCodRightMedium), num(raw.imaCodRightLow)),
    ima_cod_med: sum2(num(raw.imaCodLeftMedium), num(raw.imaCodRightMedium)),
    ima_cod_low: sum2(num(raw.imaCodLeftLow), num(raw.imaCodRightLow)),
    // The OpenField CSV export has no per-band run counts and no band edges → no long runs per drill.
    long_runs: null,
    long_run_strides: null,
    explosive_efforts: num(raw.explosiveEfforts),
    explosive_efforts_b2: null,
    // The OpenField CSV export has no FMP per period.
    fmp_very_low_s: null, fmp_low_s: null, fmp_running_medium_s: null, fmp_running_high_s: null,
    fmp_dynamic_medium_s: null, fmp_dynamic_high_s: null, fmp_total_s: null,
  };
}

/** CSV heart rate: the OpenField export carries avg/max only (no bands). Null when no belt reading. */
export function csvRawToHr(raw: Record<string, string>): PeriodHr | null {
  const ok = (v: number | null, lo: number, hi: number) => (v != null && v >= lo && v <= hi ? v : null);
  const avg = ok(num(raw.avgHeartRate), 30, 220);
  const max = ok(num(raw.maxHeartRate), 30, 230);
  if (avg == null && max == null) return null;
  return { avg, max, pctAvg: null, pctMax: null, zones: Array(8).fill(null) };
}

/**
 * Convert parsed Catapult CSV rows to PeriodRow[], dropping session-total and
 * unnamed rows. `order` is assigned by first appearance of each period name
 * (OpenField exports periods in chronological = drill order).
 */
export function csvRowsToPeriodRows(
  rows: Array<{ periodName: string | null; athleteId: string | null; athleteName: string | null; raw: Record<string, string> }>,
): PeriodRow[] {
  const orderByNorm = new Map<string, number>();
  let nextOrder = 0;
  const out: PeriodRow[] = [];
  for (const r of rows) {
    const periodName = (r.periodName ?? "").trim();
    if (isSessionTotalName(periodName)) continue;
    const athleteKey = r.athleteId ?? r.athleteName ?? "";
    if (!athleteKey) continue;
    const norm = normPeriodName(periodName);
    if (!orderByNorm.has(norm)) orderByNorm.set(norm, nextOrder++);
    const hr = csvRawToHr(r.raw);
    out.push({ periodName, order: orderByNorm.get(norm)!, athleteKey, metrics: csvRawToMetrics(r.raw), ...(hr ? { hr } : {}) });
  }
  return out;
}

/** Group period rows by (normalised) name and average each metric per player. */
export function aggregatePeriodsPerPlayer(rows: PeriodRow[]): PeriodGroup[] {
  const map = new Map<string, { periodName: string; order: number; athletes: Set<string>; sum: Partial<Record<keyof PeriodMetrics, number>> }>();
  for (const r of rows) {
    const norm = normPeriodName(r.periodName);
    if (!norm) continue;
    let g = map.get(norm);
    if (!g) { g = { periodName: r.periodName, order: r.order, athletes: new Set(), sum: {} }; map.set(norm, g); }
    g.order = Math.min(g.order, r.order);
    g.athletes.add(r.athleteKey);
    for (const k of PERIOD_METRIC_KEYS) {
      const v = r.metrics[k];
      if (v != null) g.sum[k] = (g.sum[k] ?? 0) + v;
    }
  }
  const out: PeriodGroup[] = [];
  for (const [norm, g] of map) {
    const n = g.athletes.size || 1;
    const perPlayer = {} as PeriodMetrics;
    for (const k of PERIOD_METRIC_KEYS) perPlayer[k] = g.sum[k] != null ? Math.round(((g.sum[k] as number) / n) * 10) / 10 : null;
    out.push({ periodName: g.periodName, norm, order: g.order, nPlayers: g.athletes.size, perPlayer });
  }
  return out.sort((a, b) => a.order - b.order);
}

function toActual(g: PeriodGroup, matched_by: MatchedBy): DrillActual {
  const actual: DrillActual = { ...g.perPlayer, n_players: g.nPlayers, matched_by, period_name: g.periodName };
  if (periodHasNoGps(g.perPlayer.player_load, g.perPlayer.distance_m)) actual.no_gps = true;
  return actual;
}

/** Metrics that are a peak, not a total: across bouts the highest counts. */
const PEAK_KEYS = new Set<keyof PeriodMetrics>(["max_velocity", "metabolic_power_peak"]);

/**
 * Bouts of one drill → the whole drill, per player: totals summed, peaks the highest, PL/min and average
 * metabolic power re-derived over the summed time. Each bout is already a per-player mean.
 */
export function combineBouts(groups: PeriodGroup[]): { perPlayer: PeriodMetrics; nPlayers: number } {
  const perPlayer = {} as PeriodMetrics;
  for (const k of PERIOD_METRIC_KEYS) {
    const vals = groups.map((g) => g.perPlayer[k]).filter((v): v is number => v != null);
    if (!vals.length) { perPlayer[k] = null; continue; }
    perPlayer[k] = PEAK_KEYS.has(k) ? Math.max(...vals) : Math.round(vals.reduce((a, b) => a + b, 0) * 10) / 10;
  }
  const dur = perPlayer.duration_min;
  perPlayer.player_load_per_min = perPlayer.player_load != null && dur != null && dur > 0
    ? Math.round((perPlayer.player_load / dur) * 100) / 100
    : null;
  // Average metabolic power: weighted by each bout's time (a plain sum would be meaningless).
  const mp = groups.filter((g) => g.perPlayer.metabolic_power_avg != null && (g.perPlayer.duration_min ?? 0) > 0);
  const mpT = mp.reduce((a, g) => a + (g.perPlayer.duration_min as number), 0);
  perPlayer.metabolic_power_avg = mpT > 0
    ? Math.round((mp.reduce((a, g) => a + (g.perPlayer.metabolic_power_avg as number) * (g.perPlayer.duration_min as number), 0) / mpT) * 10) / 10
    : null;
  return { perPlayer, nPlayers: Math.max(0, ...groups.map((g) => g.nPlayers)) };
}

/** Sets in set order: by the number in the name ("L2", "SSG 11v11 3"), then by period order; a set without a number comes last. */
function sortBouts(groups: PeriodGroup[], setNo?: (g: PeriodGroup) => number | null | undefined): PeriodGroup[] {
  const no = (g: PeriodGroup) => setNo?.(g) ?? periodBoutNo(g.periodName) ?? Number.POSITIVE_INFINITY;
  return [...groups].sort((a, b) => no(a) - no(b) || a.order - b.order);
}

/** The sets of one drill → its actual: totals summed, in set order. A code match carries the code. */
function boutsActual(groups: PeriodGroup[], matchedBy: "code" | "name", code?: string, setNo?: (g: PeriodGroup) => number | null | undefined): DrillActual {
  const sorted = sortBouts(groups, setNo);
  const { perPlayer, nPlayers } = combineBouts(sorted);
  const actual: DrillActual = {
    ...perPlayer, n_players: nPlayers, matched_by: matchedBy, period_name: sorted[0].periodName, bouts: sorted.length,
    ...(code ? { drill_code: code } : {}),
    bout_minutes: sorted.map((g) => (g.perPlayer.duration_min != null ? Math.round(g.perPlayer.duration_min * 10) / 10 : null)),
  };
  if (periodHasNoGps(perPlayer.player_load, perPlayer.distance_m)) actual.no_gps = true;
  return actual;
}

export function codeActual(groups: PeriodGroup[], code: string): DrillActual {
  return boutsActual(groups, "code", code);
}

/**
 * Attach `.actual` to each session item: drill code first (bouts summed), then name (period name ==
 * drill name), then sets named after the drill ("SSG 11v11 3" = set 3 of "SSG 11v11", sets summed), then
 * the leftover periods/items zipped by order — the order pass only when no period carries a code or ends in
 * a set number (a day cut into sets is never paired by guesswork). Each period is used at most once. `codeToDrill` maps a drill code to its drill id
 * (the team's library plus the session's own drills). `codeMatches` lists every period tied by code,
 * including drills that were not in the plan. `setMatches` lists every period tied as a named set. `specMatches` are
 * periods whose name is a drill's whole definition ("SSG 6v6 40x30 L1", drillsFromPeriodNames): after the code and the
 * names, before the order.
 */
export function matchPeriodsToItems(
  items: SessionItem[],
  groups: PeriodGroup[],
  codeToDrill?: Map<string, string>,
  specMatches?: Map<string, DrillMatch>,
): { items: SessionItem[]; matchedCount: number; unmatchedPeriods: PeriodGroup[]; codeMatches: Map<string, DrillMatch>; setMatches: Map<string, DrillMatch> } {
  const used = new Set<string>(); // norm names consumed
  const result: SessionItem[] = items.map((it) => ({ ...it, actual: null }));
  const codeMatches = new Map<string, DrillMatch>();

  // Pass 0 — drill code. Periods of the same drill (bouts) are summed onto its item.
  const coded = groups
    .map((g) => ({ g, pc: parsePeriodCode(g.periodName) }))
    .filter((x): x is { g: PeriodGroup; pc: { code: string; bout: number | null } } => x.pc != null);
  const anyCode = coded.length > 0;
  if (codeToDrill?.size) {
    const byDrill = new Map<string, { code: string; groups: PeriodGroup[] }>();
    for (const { g, pc } of coded) {
      const drillId = codeToDrill.get(pc.code);
      if (!drillId) continue;
      codeMatches.set(g.norm, { drillId, matchedBy: "code", periodName: g.periodName, boutNo: pc.bout, drillCode: pc.code });
      used.add(g.norm);
      const hit = byDrill.get(drillId) ?? { code: pc.code, groups: [] };
      hit.groups.push(g);
      byDrill.set(drillId, hit);
    }
    const done = new Set<string>();
    for (const it of result) {
      const id = it.drill_id ? String(it.drill_id) : null;
      if (!id || done.has(id)) continue;
      const hit = byDrill.get(id);
      if (!hit) continue;
      it.actual = codeActual(hit.groups, hit.code);
      done.add(id);
    }
  }

  // Pass 1 — name match.
  for (const it of result) {
    const dn = normPeriodName(String(it.drill_name ?? ""));
    if (!dn) continue;
    const g = groups.find((gr) => gr.norm === dn && !used.has(gr.norm));
    if (g) { it.actual = toActual(g, "name"); used.add(g.norm); }
  }

  // Pass 1b — sets named after the drill: "SSG 11v11 1", "SSG 11v11 2" … are the sets of "SSG 11v11".
  const setMatches = new Map<string, DrillMatch>();
  for (const it of result) {
    if (it.actual) continue;
    const dn = normPeriodName(String(it.drill_name ?? ""));
    if (!dn) continue;
    const hits = groups.filter((g) => {
      if (used.has(g.norm)) return false;
      const ns = parseNamedSet(g.periodName);
      return ns != null && normPeriodName(ns.base) === dn;
    });
    if (!hits.length) continue;
    it.actual = boutsActual(hits, "name");
    for (const g of hits) {
      used.add(g.norm);
      setMatches.set(g.norm, { drillId: (it.drill_id ?? null) as string | null, matchedBy: "name", periodName: g.periodName, boutNo: parseNamedSet(g.periodName)!.set });
    }
  }

  // Pass 1c — the name is the drill's whole definition.
  if (specMatches?.size) {
    const byDrill = new Map<string, { code: string | null; groups: PeriodGroup[] }>();
    for (const g of groups) {
      const m = specMatches.get(g.norm);
      if (!m?.drillId || used.has(g.norm)) continue;
      used.add(g.norm);
      setMatches.set(g.norm, m);
      const hit = byDrill.get(m.drillId) ?? { code: m.drillCode ?? null, groups: [] };
      hit.groups.push(g);
      byDrill.set(m.drillId, hit);
    }
    for (const it of result) {
      const hit = it.drill_id ? byDrill.get(String(it.drill_id)) : undefined;
      if (it.actual || !hit) continue;
      it.actual = boutsActual(hit.groups, "name", hit.code ?? undefined, (g) => specMatches.get(g.norm)?.boutNo);
      byDrill.delete(String(it.drill_id));
    }
  }

  // Pass 2 — order fallback for still-unmatched items ↔ leftover periods. Not on a day cut into sets (a code,
  // or any period name ending in a set number): there the periods are deliberate and order is a guess.
  const anySet = groups.some((g) => parseNamedSet(g.periodName) != null);
  const leftovers = anyCode || anySet || specMatches?.size ? [] : groups.filter((g) => !used.has(g.norm)).sort((a, b) => a.order - b.order);
  let gi = 0;
  for (const it of result) {
    if (it.actual || gi >= leftovers.length) continue;
    const g = leftovers[gi++];
    it.actual = toActual(g, "order");
    used.add(g.norm);
  }

  const matchedCount = result.filter((it) => it.actual).length;
  const unmatchedPeriods = groups.filter((g) => !used.has(g.norm));
  return { items: result, matchedCount, unmatchedPeriods, codeMatches, setMatches };
}

type CodeCard = CardShape & { id: string; drill_code: string | null };

/**
 * Codes whose periods all name a pitch or format the card does not have: the coach reused a code that is
 * another drill, so the code is not trusted and the periods stay unmatched (Unmatched periods says why).
 */
export function trustedCodeCards(groups: PeriodGroup[], cards: CodeCard[]): CodeCard[] {
  const namesByCode = new Map<string, string[]>();
  for (const g of groups) {
    const c = parsePeriodCode(g.periodName)?.code;
    if (c) namesByCode.set(c, [...(namesByCode.get(c) ?? []), g.periodName]);
  }
  return cards.filter((r) => {
    const names = r.drill_code ? namesByCode.get(r.drill_code) ?? [] : [];
    return !(names.length && names.every((n) => nameClashesWithCard(n, r)));
  });
}

/** A period name without its code and set: "P01 Build Up Center L2" → "buildupcenter" (letters and digits only). */
export function periodRestName(periodName: string | null | undefined): string {
  return String(periodName ?? "").trim()
    .replace(/^[A-Za-z]\d{2,3}(?![\dA-Za-z])/, "")
    .replace(/\s+L\d{1,2}\s*$/i, "")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * The one name every period of a code carries after the code ("P01 Build Up Center L1/L2/L3" → "buildupcenter"),
 * or null when they differ or it is too short to name a drill.
 */
export function sharedRestName(names: string[]): string | null {
  const rest = [...new Set(names.map(periodRestName))];
  return rest.length === 1 && rest[0].length >= 4 ? rest[0] : null;
}

/**
 * Drill code → drill id for the codes in a day's period names: the team's library, then the session's own
 * drills (a coach's personal drill used in the plan wins over a team drill with the same code). A code whose
 * periods name another pitch or format than its card is left out (trustedCodeCards). When the rest of the
 * period name IS another drill's name, the name wins over the code (2026-12-14: "P01 Build Up Center" is the
 * coach's Build Up Center, not the library's P01 6v4 possession): a team drill of that name, else a coach's own
 * drill with that code and name that this team has already run.
 */
export async function loadCodeToDrill(sb: Sb, teamId: string, groups: PeriodGroup[], itemDrillIds: string[]): Promise<Map<string, string>> {
  const codes = [...new Set(groups.map((g) => parsePeriodCode(g.periodName)?.code).filter((c): c is string => !!c))];
  const out = new Map<string, string>();
  if (!codes.length) return out;
  const cols = "id, drill_code, drill_name, drill_format, field_length_m, field_width_m";
  const { data: team } = await sb
    .from("drill_library")
    .select(cols)
    .eq("team_id", teamId)
    .in("drill_code", codes)
    .is("deleted_at", null);
  for (const r of trustedCodeCards(groups, (team ?? []) as CodeCard[])) if (r.drill_code) out.set(r.drill_code, r.id);

  // The name names the drill.
  const restByCode = new Map<string, string>();
  for (const c of codes) {
    const rest = sharedRestName(groups.filter((g) => parsePeriodCode(g.periodName)?.code === c).map((g) => g.periodName));
    if (rest) restByCode.set(c, rest);
  }
  if (restByCode.size) {
    const cardName = new Map(((team ?? []) as Array<CodeCard & { drill_name?: string }>).map((r) => [r.id, r.drill_name ?? ""]));
    const { data: names } = await sb.from("drill_library").select("id, drill_name").eq("team_id", teamId).is("deleted_at", null).limit(1000);
    const teamByName = new Map<string, string[]>();
    for (const d of (names ?? []) as Array<{ id: string; drill_name: string | null }>) {
      const k = periodRestName(`X00 ${d.drill_name ?? ""}`);
      if (k) teamByName.set(k, [...(teamByName.get(k) ?? []), d.id]);
    }
    for (const [c, rest] of restByCode) {
      const mapped = out.get(c);
      if (mapped && periodRestName(`X00 ${cardName.get(mapped) ?? ""}`) === rest) continue; // the card is the drill named
      const hits = teamByName.get(rest) ?? [];
      if (hits.length === 1) { out.set(c, hits[0]); continue; }
      const { data: own } = await sb.from("drill_library").select("id, drill_name").eq("owner_type", "coach").eq("drill_code", c).is("deleted_at", null).limit(20);
      for (const d of (own ?? []) as Array<{ id: string; drill_name: string | null }>) {
        if (periodRestName(`X00 ${d.drill_name ?? ""}`) !== rest) continue;
        // Only a drill this team has run (its own rows): never another club's drill.
        const { data: used } = await sb.from("player_drill_load").select("drill_id").eq("team_id", teamId).eq("drill_id", d.id).limit(1);
        if (used?.length) { out.set(c, d.id); break; }
      }
    }
  }
  if (itemDrillIds.length) {
    const { data: own } = await sb
      .from("drill_library")
      .select(cols)
      .in("id", itemDrillIds)
      .in("drill_code", codes)
      .is("deleted_at", null);
    for (const r of trustedCodeCards(groups, (own ?? []) as CodeCard[])) if (r.drill_code) out.set(r.drill_code, r.id);
  }
  return out;
}

/**
 * Find the built session for (team, date) and write per-drill actuals onto it.
 * Prefers a published session, else the most recently updated. No-op when there
 * is no session that day or no periods to apply.
 */
export type WriteSessionActualsResult = {
  ok: boolean;
  matched: number;
  sessionId: string | null;
  templatesUpdated?: number;
  reason?: string;
  /** norm period name → the drill it matched (for the per-player write). */
  matchByNorm: Map<string, DrillMatch>;
};

export async function writeSessionActuals(
  sb: Sb,
  teamId: string,
  dateISO: string,
  groups: PeriodGroup[],
): Promise<WriteSessionActualsResult> {
  if (!groups.length) return { ok: false, matched: 0, sessionId: null, reason: "no_periods", matchByNorm: new Map() };

  const { data, error } = await sb
    .from("saved_sessions")
    .select("id, items, published_at, updated_at")
    .eq("team_id", teamId)
    .eq("session_date", dateISO)
    .is("deleted_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false });
  if (error) return { ok: false, matched: 0, sessionId: null, reason: error.message, matchByNorm: new Map() };

  const sessions = (data ?? []) as Array<{ id: string; items: SessionItem[] | null }>;
  const chosen = sessions[0] ?? null; // published first (nullsFirst:false), else most recent
  const itemDrillIds = [...new Set((chosen?.items ?? []).map((it) => it.drill_id).filter((x): x is string => typeof x === "string" && !!x))];
  let codeToDrill = new Map<string, string>();
  try { codeToDrill = await loadCodeToDrill(sb, teamId, groups, itemDrillIds); } catch { /* codes are best-effort */ }

  // Periods named with a whole definition ("SSG 6v6 40x30 L1") get their drill, made when the library lacks it
  // (2026-12-17). Not those a code or the coach already ties. Best-effort: without it they wait in Unmatched periods.
  let specMatches = new Map<string, DrillMatch>();
  try {
    if ((await resolveTeamSport(sb, teamId)) === "football") {
      const { data: byHand, error: handErr } = await sb.from("player_drill_load").select("period_norm")
        .eq("team_id", teamId).eq("session_date", dateISO).eq("matched_by", "manual").limit(1000);
      if (handErr) throw new Error(handErr.message);
      const taken = new Set<string>(((byHand ?? []) as Array<{ period_norm: string }>).map((r) => r.period_norm));
      for (const g of groups) { const c = parsePeriodCode(g.periodName)?.code; if (c && codeToDrill.has(c)) taken.add(g.norm); }
      specMatches = await drillsFromPeriodNames(sb, teamId, dateISO, groups, { taken, planned: (chosen?.items ?? []).map((it) => String(it.drill_name ?? "")), itemDrillIds });
    }
  } catch { /* the periods stay unmatched */ }

  // No built session that day: coded and defined periods still tie to their drills (per-player rows only).
  if (!chosen) {
    const { codeMatches, setMatches } = matchPeriodsToItems([], groups, codeToDrill, specMatches);
    const matchByNorm = new Map<string, DrillMatch>([...codeMatches, ...setMatches]);
    for (const g of groups) if (!matchByNorm.has(g.norm)) matchByNorm.set(g.norm, { drillId: null, matchedBy: null, periodName: g.periodName });
    return { ok: false, matched: 0, sessionId: null, reason: "no_session", matchByNorm };
  }

  const { items, matchedCount, unmatchedPeriods, codeMatches, setMatches } = matchPeriodsToItems(chosen.items ?? [], groups, codeToDrill, specMatches);

  // Build the period→drill map the per-player write reuses: coded periods and named sets (every set, with
  // its number) first, then matched items with the resolved drill_id + how it matched; unmatched periods map
  // to no drill.
  const matchByNorm = new Map<string, DrillMatch>([...codeMatches, ...setMatches]);
  for (const it of items) {
    if (it.actual && it.actual.matched_by !== "code" && !matchByNorm.has(normPeriodName(it.actual.period_name))) {
      matchByNorm.set(normPeriodName(it.actual.period_name), {
        drillId: (it.drill_id ?? null) as string | null,
        matchedBy: it.actual.matched_by,
        periodName: it.actual.period_name,
      });
    }
  }
  for (const g of unmatchedPeriods) {
    if (!matchByNorm.has(g.norm)) matchByNorm.set(g.norm, { drillId: null, matchedBy: null, periodName: g.periodName });
  }

  const { error: updErr } = await sb
    .from("saved_sessions")
    .update({ items, actuals_synced_at: new Date().toISOString() })
    .eq("id", chosen.id);
  if (updErr) return { ok: false, matched: 0, sessionId: chosen.id, reason: updErr.message, matchByNorm };

  // Calibrate the drill_library templates from the measured actuals so the
  // drills themselves carry a real load for the next session they're used in.
  const templatesUpdated = await updateDrillTemplatesFromActuals(sb, items, dateISO);

  return { ok: true, matched: matchedCount, sessionId: chosen.id, templatesUpdated, matchByNorm };
}

/**
 * Write each matched drill's ACTUAL (mean-per-player) load back onto its
 * drill_library template, so a drill built without numbers gets a real profile
 * once it's been performed. Maps the actual metric keys onto the template
 * columns; only writes the values we have. Returns how many templates updated.
 */
/** actual metric key → drill_library column. */
const TEMPLATE_MAP: Array<[keyof PeriodMetrics, string]> = [
  ["player_load", "player_load"],
  ["distance_m", "distance_m"],
  ["duration_min", "duration_min"],
  ["hir_total", "hir_total"],
  ["vel_b5", "vel_b5"],
  ["vel_b6", "vel_b6"],
  ["max_velocity", "max_velocity"],
  ["accel_b23", "accel_b23"],
  ["accel_b23", "accel_b23_avg"],   // the drill card shows the per-player avg
  ["decel_b23", "decel_b23"],
  ["decel_b23", "decel_b23_avg"],
  ["vel_b5", "vel_b5_avg"],
  ["vel_b6", "vel_b6_avg"],
  ["accel_total", "accel_total"],
  ["decel_total", "decel_total"],
  ["hmld_m", "hmld_m"],
  ["metabolic_power_avg", "metabolic_power_avg"],
  ["metabolic_power_peak", "metabolic_power_peak"],
  ["ima_accel", "ima_accel"],
  ["ima_decel", "ima_decel"],
  ["ima_cod_total", "ima_cod_total"],
  ["high_ima", "high_ima"],
  ["jumps", "jump_count"],
  ...IMA_DETAIL_KEYS.map((k) => [k, k] as [keyof PeriodMetrics, string]),
  ...LONG_RUN_KEYS.map((k) => [k, k] as [keyof PeriodMetrics, string]),
  ["explosive_efforts", "explosive_efforts"],
];

const GPS_KEY_SET = new Set<keyof PeriodMetrics>(GPS_METRIC_KEYS);

/**
 * The drill_library patch for one matched actual (pure). Only present values are written. An indoor
 * actual (`no_gps`) leaves every GPS column as it was — its zeros are a missing reading and would wipe a
 * real outdoor profile — while Player Load, duration and IMA are written. Records where the numbers came
 * from (date, players, indoors) so the card can say so. Returns null when there is nothing to write.
 */
export function templatePatchFromActual(a: DrillActual, dateISO: string | null): Record<string, number | string | boolean | null> | null {
  const noGps = a.no_gps === true || periodHasNoGps(a.player_load, a.distance_m);
  const patch: Record<string, number | string | boolean | null> = {};
  for (const [mk, col] of TEMPLATE_MAP) {
    if (noGps && GPS_KEY_SET.has(mk)) continue;
    const v = a[mk];
    if (v != null) patch[col] = v;
  }
  // Derive PL/min if we have both but the source didn't provide it.
  if (a.player_load_per_min != null) patch.player_load_per_min = a.player_load_per_min;
  else if (a.player_load != null && a.duration_min != null && a.duration_min > 0) {
    patch.player_load_per_min = Math.round((a.player_load / a.duration_min) * 100) / 100;
  }
  if (!Object.keys(patch).length) return null;
  if (dateISO) patch.measured_on = dateISO;
  if (a.n_players > 0) patch.measured_players = a.n_players;
  patch.measured_no_gps = noGps;
  return patch;
}

/**
 * One bout of a code-matched drill (the template is per set: the planner multiplies it by sets). Totals are
 * divided by the bouts; peaks, PL/min and average power stay as they are. Other actuals pass through.
 */
export function perBoutActual(a: DrillActual): DrillActual {
  const n = a.bouts ?? 1;
  if (n <= 1) return a;
  const out: DrillActual = { ...a };
  for (const k of PERIOD_METRIC_KEYS) {
    if (PEAK_KEYS.has(k) || k === "player_load_per_min" || k === "metabolic_power_avg") continue;
    const v = a[k];
    out[k] = v == null ? null : Math.round((v / n) * 10) / 10;
  }
  return out;
}

/**
 * The drill card shows the drill's LATEST run (every run is kept per day in player_drill_load and read in Drill
 * intensity). Re-syncing an older day must not put that day's numbers on the card over a newer run's (pure).
 */
export function olderThanCard(dateISO: string | null, measuredOn: string | null | undefined): boolean {
  return !!dateISO && !!measuredOn && dateISO < measuredOn.slice(0, 10);
}

export async function updateDrillTemplatesFromActuals(sb: Sb, items: SessionItem[], dateISO: string | null = null): Promise<number> {
  let updated = 0;
  for (const it of items) {
    const a = it.actual ? perBoutActual(it.actual) : null;
    const drillId = it.drill_id;
    if (!a || !drillId) continue;
    if (dateISO) {
      const { data: cur } = await sb.from("drill_library").select("measured_on").eq("id", drillId).maybeSingle();
      if (olderThanCard(dateISO, (cur as { measured_on?: string | null } | null)?.measured_on)) continue;
    }
    const patch = templatePatchFromActual(a, dateISO);
    if (!patch) continue;
    patch.updated_at = new Date().toISOString();
    const { error } = await sb.from("drill_library").update(patch).eq("id", drillId);
    if (!error) updated += 1;
  }
  return updated;
}

/**
 * Persist the PER-PLAYER per-drill load into player_drill_load — the raw
 * per-athlete period rows (before aggregatePeriodsPerPlayer collapses them to a
 * squad mean). Runs alongside writeSessionActuals: reuses its `matchByNorm` for
 * the period→drill match and the caller's athlete→player resolver. Idempotent
 * (upsert on player_id+session_date+period_norm+source). Best-effort — never
 * throws into the ingest path (callers wrap it, and a failed upsert just returns
 * ok:false). No-op when nothing resolves.
 */
export async function writePlayerDrillLoad(
  sb: Sb,
  args: { teamId: string; dateISO: string; sessionId: string | null; matchByNorm: Map<string, DrillMatch>; source?: string },
  periodRows: PeriodRow[],
  resolvePlayerId: (athleteKey: string) => string | null,
): Promise<{ ok: boolean; rows: number; players: number }> {
  const source = args.source ?? "catapult";

  type Acc = {
    playerId: string; norm: string; periodName: string; order: number; athleteKey: string;
    sum: Partial<Record<keyof PeriodMetrics, number>>; has: Set<keyof PeriodMetrics>;
    hrParts: Array<{ hr: PeriodHr | undefined; durationMin: number | null }>;
  };
  const groups = new Map<string, Acc>();
  for (const r of periodRows) {
    const norm = normPeriodName(r.periodName);
    if (!norm) continue;
    const playerId = resolvePlayerId(r.athleteKey);
    if (!playerId) continue; // unmatched athlete — skip (same as the daily path)
    const key = `${playerId}::${norm}`;
    let g = groups.get(key);
    if (!g) { g = { playerId, norm, periodName: r.periodName, order: r.order, athleteKey: r.athleteKey, sum: {}, has: new Set(), hrParts: [] }; groups.set(key, g); }
    g.order = Math.min(g.order, r.order);
    for (const k of PERIOD_METRIC_KEYS) {
      const v = r.metrics[k];
      if (v != null) { g.sum[k] = (g.sum[k] ?? 0) + v; g.has.add(k); }
    }
    g.hrParts.push({ hr: r.hr, durationMin: r.metrics.duration_min });
  }
  if (!groups.size) return { ok: true, rows: 0, players: 0 };

  // A coach's manual match for a period (Unmatched periods) survives every re-sync, with the set number it was
  // given ("Quarter 7" tied as set 4 stays set 4). If it cannot be read, nothing is written rather than overwrite it.
  const manual = new Map<string, { drillId: string | null; drillCode: string | null; boutNo: number | null }>();
  {
    const { data, error } = await sb
      .from("player_drill_load")
      .select("period_norm, drill_id, drill_code, bout_no")
      .eq("team_id", args.teamId)
      .eq("session_date", args.dateISO)
      .eq("source", source)
      .eq("matched_by", "manual");
    if (error) return { ok: false, rows: 0, players: 0 };
    for (const m of (data ?? []) as Array<{ period_norm: string; drill_id: string | null; drill_code: string | null; bout_no?: number | null }>) {
      manual.set(m.period_norm, { drillId: m.drill_id, drillCode: m.drill_code, boutNo: m.bout_no ?? null });
    }
  }

  const rows: Record<string, unknown>[] = [];
  const players = new Set<string>();
  for (const g of groups.values()) {
    players.add(g.playerId);
    const man = manual.get(g.norm);
    const match: DrillMatch | undefined = man
      ? { drillId: man.drillId, matchedBy: "manual", periodName: g.periodName, drillCode: man.drillCode, boutNo: man.boutNo }
      : args.matchByNorm.get(g.norm);
    const row: Record<string, unknown> = {
      player_id: g.playerId,
      session_date: args.dateISO,
      period_norm: g.norm,
      source,
      team_id: args.teamId,
      saved_session_id: args.sessionId,
      drill_id: match?.drillId ?? null,
      period_name: g.periodName,
      period_order: g.order,
      matched_by: match?.matchedBy ?? null,
      bout_no: match?.boutNo ?? (match?.drillId ? periodBoutNo(g.periodName) : parsePeriodCode(g.periodName)?.bout) ?? null,
      drill_code: match?.drillCode ?? null,
      external_athlete_id: g.athleteKey || null,
    };
    for (const k of PERIOD_METRIC_KEYS) row[k] = g.has.has(k) ? (g.sum[k] as number) : null;
    Object.assign(row, periodHrColumns(combinePeriodHr(g.hrParts)));
    rows.push(row);
  }

  const { error } = await sb.from("player_drill_load").upsert(rows, { onConflict: "player_id,session_date,period_norm,source" });
  if (error) return { ok: false, rows: 0, players: 0 };
  // A period renamed in OpenField since the last sync of this day is written under its new name; its old row is
  // the same numbers twice. Remove only such exact copies — never a different run, never another day.
  try { await dropRenamedPeriodCopies(sb, { teamId: args.teamId, dateISO: args.dateISO, source }, rows as unknown as StoredPeriodRow[]); } catch { /* best effort */ }
  return { ok: true, rows: rows.length, players: players.size };
}

/** The fields that tell one stored period row from another. */
export type StoredPeriodRow = {
  player_id: string; period_norm: string; period_order: number | null;
  distance_m: number | null; player_load: number | null; duration_min: number | null;
  drill_id?: string | null; drill_code?: string | null; matched_by?: string | null;
};

const sameNum = (a: number | null | undefined, b: number | null | undefined) =>
  a != null && b != null && Math.abs(Number(a) - Number(b)) < 0.01;

/**
 * Rows already stored for a day that are the same period as a row just written under another name (pure): same
 * player, same place in the session, the same distance, Player Load and minutes. A real second run of a drill —
 * another set, another day — always differs in its numbers, so it is never picked. A coach's manual match on the
 * old name is carried to the new row when the new row has none.
 */
export function renamedPeriodCopies(stored: StoredPeriodRow[], written: StoredPeriodRow[]): {
  drop: StoredPeriodRow[]; carryManual: Array<{ to: StoredPeriodRow; from: StoredPeriodRow }>;
} {
  const writtenKeys = new Set(written.map((w) => `${w.player_id}|${w.period_norm}`));
  const drop: StoredPeriodRow[] = [];
  const carryManual: Array<{ to: StoredPeriodRow; from: StoredPeriodRow }> = [];
  for (const old of stored) {
    if (writtenKeys.has(`${old.player_id}|${old.period_norm}`)) continue;
    if (old.distance_m == null && old.player_load == null) continue; // nothing to compare on
    const twin = written.find((w) =>
      w.player_id === old.player_id && w.period_order === old.period_order && w.period_norm !== old.period_norm &&
      (old.distance_m == null ? w.distance_m == null : sameNum(w.distance_m, old.distance_m)) &&
      (old.player_load == null ? w.player_load == null : sameNum(w.player_load, old.player_load)) &&
      (old.duration_min == null ? w.duration_min == null : sameNum(w.duration_min, old.duration_min)));
    if (!twin) continue;
    drop.push(old);
    if (old.matched_by === "manual" && !twin.drill_id && old.drill_id) carryManual.push({ to: twin, from: old });
  }
  return { drop, carryManual };
}

export async function dropRenamedPeriodCopies(
  sb: Sb, args: { teamId: string; dateISO: string; source: string }, written: StoredPeriodRow[],
): Promise<number> {
  if (!written.length) return 0;
  const { data, error } = await sb
    .from("player_drill_load")
    .select("player_id, period_norm, period_order, distance_m, player_load, duration_min, drill_id, drill_code, matched_by")
    .eq("team_id", args.teamId)
    .eq("session_date", args.dateISO)
    .eq("source", args.source);
  if (error || !Array.isArray(data)) return 0;
  const { drop, carryManual } = renamedPeriodCopies(data as StoredPeriodRow[], written);
  for (const { to, from } of carryManual) {
    await sb.from("player_drill_load")
      .update({ drill_id: from.drill_id ?? null, drill_code: from.drill_code ?? null, matched_by: "manual" })
      .eq("player_id", to.player_id).eq("session_date", args.dateISO).eq("period_norm", to.period_norm).eq("source", args.source);
  }
  let n = 0;
  for (const r of drop) {
    const { error: e } = await sb.from("player_drill_load").delete()
      .eq("team_id", args.teamId).eq("player_id", r.player_id).eq("session_date", args.dateISO)
      .eq("period_norm", r.period_norm).eq("source", args.source);
    if (!e) n++;
  }
  return n;
}

/**
 * Per-player rows → one row per drill: sets of a drill (same drill, bout_no set) are summed — totals added,
 * peaks the highest, the name without its set suffix ("L2" or a trailing "3"). Other rows pass through.
 */
export function collapseBouts<R extends { drill_id: string | null; bout_no?: number | null; period_name?: string | null; period_order?: number | null }>(
  rows: R[],
): Array<R & { bouts: number }> {
  const out: Array<R & { bouts: number }> = [];
  const byDrill = new Map<string, R & { bouts: number }>();
  for (const r of rows) {
    if (!r.drill_id || r.bout_no == null) { out.push({ ...r, bouts: 1 }); continue; }
    const acc = byDrill.get(r.drill_id);
    if (!acc) {
      const first = { ...r, bouts: 1, period_name: r.period_name != null ? r.period_name.replace(/\s+L?\d{1,2}\s*$/i, "") : r.period_name };
      byDrill.set(r.drill_id, first);
      out.push(first);
      continue;
    }
    acc.bouts += 1;
    const rec = acc as Record<string, unknown>;
    for (const [k, v] of Object.entries(r)) {
      if (typeof v !== "number" || k === "bout_no") continue;
      const cur = rec[k];
      if (k === "period_order") rec[k] = typeof cur === "number" ? Math.min(cur, v) : v;
      else if (PEAK_KEYS.has(k as keyof PeriodMetrics)) rec[k] = typeof cur === "number" ? Math.max(cur, v) : v;
      else rec[k] = typeof cur === "number" ? cur + v : v;
    }
  }
  return out;
}
