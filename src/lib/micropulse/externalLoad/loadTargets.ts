/**
 * Weekly Load Target computation (server-only).
 *
 * Given a team's `team_load_targets` config, produce a per-KPI weekly target
 * that the `CoachWeeklyLoadCard` UI can compare the current-week cumulative
 * totals against.
 *
 * Four modes:
 *
 *   4. periodization_plan — the team's own season plan for the CURRENT week
 *                      (pre-season ramp / in-season volume / off-season
 *                      maintenance), via planWeeklyTarget. Closes the loop:
 *                      plan (Periodization Hub) → live weekly tracking.
 *
 *   1. baseline      — return null. The card falls back to its existing
 *                      historical rolling average (`typicalWeekTotal`).
 *
 *   2. coach_weekly  — hand-set values from `coach_weekly_targets` jsonb,
 *                      multiplied by `mesocycle_multiplier`. Missing KPIs
 *                      fall back to baseline for that KPI only.
 *
 *   3. match_demand  — compute the average match demand from the last N
 *                      matches (via week_plans.day_type='GAME' or
 *                      team_schedule_events.event_type='match', else fallback
 *                      to top-TD days), then sum across the template's
 *                      MD-day percentages to produce a weekly total per KPI,
 *                      then apply mesocycle multiplier.
 *
 * References:
 *   - Martín-García et al. 2018 (Barcelona B) — MD-day demand distribution
 *   - Akenhead et al. 2016 — within-week load incl. accelerations (highest 5 days before the match, lowest the day before)
 *   - Stevens et al. 2017 — Per-KPI demand percentages differ
 */

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { MARTIN_GARCIA_TEMPLATE } from "./loadTemplatePresets";
import type { WeeklyLoadMetricKey } from "./weeklyLoadTypes";
import { getActiveWeeklyLoadMetrics, KINEXON_WEEKLY_METRIC_KEYS } from "./weeklyLoadTypes";
import { KINEXON_CATALOG, readKinexonMetric, type KinexonMetric } from "@/lib/integrations/kinexon/metricCatalog";
import { EXCLUDE_PREV_CLUB_OR } from "@/lib/micropulse/load/previousClub";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { sumBandsBetween } from "@/lib/integrations/catapult/freeRunningBands";
import { loadPeriodization } from "@/lib/micropulse/periodization/loader";
import { planWeeklyTarget } from "@/lib/micropulse/periodization/planWeeklyTarget";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";
import { cleanBlockKpi } from "@/lib/micropulse/periodization/inSeasonKpiAdjust";

// ─── Types ──────────────────────────────────────────────────────────────────

export type LoadTargetMode = "baseline" | "match_demand" | "coach_weekly" | "periodization_plan";

export type LoadTargetConfig = {
  team_id: string;
  mode: LoadTargetMode;
  corridor_pct: number;
  mesocycle_phase: "build" | "maintain" | "taper" | null;
  mesocycle_multiplier: number;
  coach_weekly_targets: Partial<Record<WeeklyLoadMetricKey, number>>;
  match_demand_lookback_days: number;
  match_day_detection_min_td: number;
  /** Squad-average Player Load threshold used as a match-detection fallback
   *  when the team is in indoor mode (GPS distance is ~0 indoors, so TD
   *  cannot be used). Default 550 — distinguishes a competitive 90-min
   *  match (~550-850 PL) from a typical training session (~250-500 PL). */
  match_day_detection_min_player_load: number;
  /** Minimum minutes played in a match for a player row to be included in
   *  match demand averaging (≈ "FULL" game filter, default 75 min). */
  match_demand_min_minutes: number;
  match_demand_template: Record<string, Partial<Record<WeeklyLoadMetricKey, number>>>;
  match_demand_overrides: Partial<Record<WeeklyLoadMetricKey, number>>;
  /** When true, the baseline "typical week" rolling average excludes detected
   *  match days so the baseline represents a typical *training* week only.
   *  Recommended for indoor teams where a 90-min match significantly skews
   *  weekly totals. Default false preserves historical behavior. */
  baseline_exclude_match_days: boolean;
  updated_at: string;
};

export type TargetComputation = {
  mode: LoadTargetMode;
  corridor_pct: number;
  mesocycle_phase: LoadTargetConfig["mesocycle_phase"];
  mesocycle_multiplier: number;
  /** Per-KPI weekly target value (null when unavailable — falls back to baseline). */
  target_week_total: Partial<Record<WeeklyLoadMetricKey, number | null>>;
  /** Per-KPI average match demand used as the anchor (match_demand mode only). */
  match_demand_avg?: Partial<Record<WeeklyLoadMetricKey, number>>;
  /** Number of matches found when computing match demand average. */
  matches_sampled?: number;
  /** Number of player-match rows that passed the min-minutes filter. */
  full_match_rows_used?: number;
  /** Number of player-match rows skipped because they did not play enough. */
  rows_skipped_partial?: number;
  /** Minimum minutes threshold used for the FULL filter. */
  min_minutes_used?: number;
  /** Weekly sum of template percentages per KPI — shows how the week adds up. */
  template_week_sum?: Partial<Record<WeeklyLoadMetricKey, number>>;
  /** Which periodization-plan phase/week the target came from (periodization_plan mode only). */
  plan_source?: { phase: "preseason" | "inseason" | "offseason"; label: { en: string; is: string }; weekIndex?: number; totalWeeks?: number; multipleOfMatch?: number | null } | null;
  /** Indoor mode flag — selects FMP/IMA KPI set. */
  indoor?: boolean;
};

// ─── Defaults ───────────────────────────────────────────────────────────────

const DEFAULT_CONFIG: Omit<LoadTargetConfig, "team_id" | "updated_at"> = {
  mode: "baseline",
  corridor_pct: 0.15,
  mesocycle_phase: null,
  mesocycle_multiplier: 1.0,
  coach_weekly_targets: {},
  match_demand_lookback_days: 120,
  match_day_detection_min_td: 8000,
  match_day_detection_min_player_load: 550,
  match_demand_min_minutes: 75,
  // Indoor FMP/IMA keys are merged into the same jsonb template — the compute step
  // iterates over whichever KPI subset is active for the team. Sourced from the pure
  // presets module (single source, client-safe) — the Martín-García 2018 default.
  match_demand_template: MARTIN_GARCIA_TEMPLATE,
  match_demand_overrides: {},
  baseline_exclude_match_days: false,
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function metricFromRow(row: Record<string, unknown>, key: WeeklyLoadMetricKey): number | null {
  const get = (k: string): number | null => {
    const v = row[k];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  switch (key) {
    // Outdoor (GPS)
    case "totalDistance":     return get("total_distance");
    case "totalPlayerLoad":   return get("total_player_load") ?? get("player_load");
    case "velocityBand5":     return get("velocity_band5_total_distance");
    case "velocityBand6":     return get("velocity_band6_total_distance");
    case "accelB23":          return get("accel_b2_3_tot_effs_gen2");
    case "decelB23":          return get("decel_b2_3_tot_effs_gen2");
    // Indoor (FMP / IMA)
    case "fmpDynamicHigh":    return get("fmp_dynamic_high_s");
    case "fmpDynamicMedium":  return get("fmp_dynamic_medium_s");
    case "fmpRunningHigh":    return get("fmp_running_high_s");
    case "imaTotal":          return get("ima_total");
    // IMA breakdown (driver)
    case "imaAccel":          return get("ima_accel");
    case "imaDecel":          return get("ima_decel");
    case "imaCod": {
      // Total CoD = sum of the six directional buckets (the aggregate ima_cod
      // column is NULL on our tiers). Null only when all six are null.
      const parts = [
        get("ima_cod_left_high"), get("ima_cod_left_medium"), get("ima_cod_left_low"),
        get("ima_cod_right_high"), get("ima_cod_right_medium"), get("ima_cod_right_low"),
      ];
      return parts.every((v) => v == null) ? null : parts.reduce((s: number, v) => s + (v ?? 0), 0);
    }
    case "imaStrideBand6":
    case "imaStrideBand7":
    case "imaStrideBand8":    return imaStrideTierOf(row, key);
    // Titan indoor IMU (basketball). Movement-Profile buckets live in raw_payload_json.movement_profile.
    case "jumps":             return get("jumps");
    case "impacts":           return get("impacts");
    case "settled":
    case "lowIntensity":
    case "midIntensity":
    case "highIntensity": {
      const mp = (row.raw_payload_json as { movement_profile?: { settled?: number | null; low?: number | null; mid?: number | null; high?: number | null } | null } | null)?.movement_profile;
      const field = key === "settled" ? mp?.settled : key === "lowIntensity" ? mp?.low : key === "midIntensity" ? mp?.mid : mp?.high;
      return typeof field === "number" && Number.isFinite(field) ? field : null;
    }
    default: {
      // Kinexon (indoor LPS) keys read via the catalog (raw_payload_json / typed
      // col). Null-safe when raw_payload_json isn't selected for this path.
      const catalogKey = KINEXON_WEEKLY_METRIC_KEYS[key];
      const m = catalogKey ? KINEXON_METRIC_BY_KEY[catalogKey] : undefined;
      return m ? readKinexonMetric(row, m) : null;
    }
  }
}

/**
 * The three IMA stride tiles, read by RUN LENGTH (seconds of one continuous run), not by band number.
 * IMA Free Running bands are bout-duration bands whose edges are configurable; Breiðablik moved from
 * 0-8-12-15-18-21-24-27-100 to 0-2.5-5-8-12-18-24-30-1000 on 9 Nov 2026, so "band 6" no longer means one
 * run length. The tile keys stay (stored targets/templates are keyed by them) but their meaning is now
 * config-independent, built from edges present in every config (12, 18, 24 s):
 *   imaStrideBand6 = strides in runs of 12–18 s   (was band 6 = 21–24 s)
 *   imaStrideBand7 = strides in runs of 18–24 s   (was band 7 = 24–27 s)
 *   imaStrideBand8 = strides in runs ≥24 s        (was band 8 = ≥27 s; = ima_fr_ge24_stride_count)
 * Sustained running, NOT sprinting (sprint = GPS velocity band 6). Needs the row's ima_fr_band_bounds and
 * per-band stride columns (IMA_STRIDE_TIER_COLS). Null = no reading.
 */
export const IMA_STRIDE_TIER_COLS = [
  "ima_fr_band_bounds",
  "ima_fr_band1_stride_count", "ima_fr_band2_stride_count", "ima_fr_band3_stride_count", "ima_fr_band4_stride_count",
  "ima_fr_band5_stride_count", "ima_fr_band6_stride_count", "ima_fr_band7_stride_count", "ima_fr_band8_stride_count",
  "ima_fr_ge24_stride_count",
] as const;

export function imaStrideTierOf(row: Record<string, unknown>, key: "imaStrideBand6" | "imaStrideBand7" | "imaStrideBand8"): number | null {
  if (key === "imaStrideBand6") return sumBandsBetween(row, "stride_count", 12, 18);
  if (key === "imaStrideBand7") return sumBandsBetween(row, "stride_count", 18, 24);
  const ge24 = row.ima_fr_ge24_stride_count;
  return typeof ge24 === "number" && Number.isFinite(ge24) ? ge24 : sumBandsBetween(row, "stride_count", 24);
}

// Flat catalog lookup so a Kinexon weekly key resolves to its read recipe once.
const KINEXON_METRIC_BY_KEY: Record<string, KinexonMetric> = {};
for (const g of KINEXON_CATALOG) for (const m of g.metrics) KINEXON_METRIC_BY_KEY[m.key] = m;

/** Columns we need to select from `player_external_load_daily` for match
 *  demand averaging — union of outdoor + indoor columns. */
const MATCH_DEMAND_SELECT_COLS = [
  "date",
  // Outdoor
  "total_distance",
  "total_player_load",
  "player_load",
  "velocity_band5_total_distance",
  "velocity_band6_total_distance",
  "accel_b2_3_tot_effs_gen2",
  "decel_b2_3_tot_effs_gen2",
  // Indoor (FMP + IMA)
  "fmp_dynamic_high_s",
  "fmp_dynamic_medium_s",
  "fmp_running_high_s",
  "ima_total", "ima_accel", "ima_decel",
  "ima_cod_left_high", "ima_cod_left_medium", "ima_cod_left_low",
  "ima_cod_right_high", "ima_cod_right_medium", "ima_cod_right_low",
  // IMA stride tiles by run length (12–18 / 18–24 / ≥24 s) — need the row's band edges, see imaStrideTierOf.
  ...IMA_STRIDE_TIER_COLS,
  // Titan indoor IMU (basketball)
  "jumps", "impacts", "raw_payload_json",
  // FULL-game filter duration sources
  "fmp_total_duration_s",
  "player_load_per_minute",
].join(", ");

// ─── Load the team's config (with defaults) ────────────────────────────────

/**
 * Merge saved template with defaults per-day-per-KPI so existing teams that
 * were seeded with outdoor-only keys still get indoor defaults filled in
 * without requiring a schema change on every upgrade.
 */
function mergeTemplateWithDefaults(
  saved: LoadTargetConfig["match_demand_template"] | null | undefined,
): LoadTargetConfig["match_demand_template"] {
  if (!saved || typeof saved !== "object") return DEFAULT_CONFIG.match_demand_template;
  const merged: LoadTargetConfig["match_demand_template"] = {};
  const allDays = new Set<string>([
    ...Object.keys(DEFAULT_CONFIG.match_demand_template),
    ...Object.keys(saved),
  ]);
  for (const day of allDays) {
    const defRow = DEFAULT_CONFIG.match_demand_template[day] ?? {};
    const savedRow = (saved as Record<string, Partial<Record<WeeklyLoadMetricKey, number>>>)[day] ?? {};
    merged[day] = { ...defRow, ...savedRow };
  }
  return merged;
}

/** Fetch `team_settings.indoor_mode` (with sport_type=basketball override). */
export async function getTeamIndoorMode(teamId: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  try {
    const { data } = await sb
      .from("team_settings")
      .select("indoor_mode, sport_type")
      .eq("team_id", teamId)
      .maybeSingle();
    if (!data) return false;
    // Basketball is always indoor regardless of toggle
    if ((data as { sport_type?: string }).sport_type === "basketball") return true;
    return (data as { indoor_mode?: boolean }).indoor_mode === true;
  } catch {
    return false;
  }
}

export async function getTeamLoadTargetConfig(teamId: string): Promise<LoadTargetConfig> {
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("team_load_targets")
    .select("*")
    .eq("team_id", teamId)
    .maybeSingle();

  if (!data) {
    return {
      team_id: teamId,
      ...DEFAULT_CONFIG,
      updated_at: new Date().toISOString(),
    };
  }

  const row = data as Record<string, unknown>;
  return {
    team_id: teamId,
    mode: (row.mode as LoadTargetMode) ?? DEFAULT_CONFIG.mode,
    corridor_pct: Number(row.corridor_pct ?? DEFAULT_CONFIG.corridor_pct),
    mesocycle_phase: (row.mesocycle_phase as LoadTargetConfig["mesocycle_phase"]) ?? null,
    mesocycle_multiplier: Number(row.mesocycle_multiplier ?? 1.0),
    coach_weekly_targets: (row.coach_weekly_targets as LoadTargetConfig["coach_weekly_targets"]) ?? {},
    match_demand_lookback_days: Number(row.match_demand_lookback_days ?? DEFAULT_CONFIG.match_demand_lookback_days),
    match_day_detection_min_td: Number(row.match_day_detection_min_td ?? DEFAULT_CONFIG.match_day_detection_min_td),
    match_day_detection_min_player_load: Number(
      row.match_day_detection_min_player_load ?? DEFAULT_CONFIG.match_day_detection_min_player_load,
    ),
    match_demand_min_minutes: Number(row.match_demand_min_minutes ?? DEFAULT_CONFIG.match_demand_min_minutes),
    match_demand_template: mergeTemplateWithDefaults(
      row.match_demand_template as LoadTargetConfig["match_demand_template"] | null,
    ),
    match_demand_overrides: (row.match_demand_overrides as LoadTargetConfig["match_demand_overrides"]) ?? {},
    baseline_exclude_match_days: Boolean(row.baseline_exclude_match_days ?? DEFAULT_CONFIG.baseline_exclude_match_days),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

// ─── Match-day discovery ───────────────────────────────────────────────────

/**
 * Public wrapper around match-date discovery for other server modules
 * (e.g. the weekly load tracker's baseline-exclusion logic).
 *
 * Given a team and a date range, returns the dates on which the team played a
 * match, using the same priority chain as the match_demand mode:
 *   1. team_schedule_events.event_type = 'match'
 *   2. week_plans.day_type = 'GAME'
 *   3. Squad-average TD (outdoor) / Player Load (indoor) threshold fallback
 *
 * Reads thresholds + indoor flag from the team's saved `team_load_targets`
 * config so behavior matches what coaches see in the modal.
 */
export async function findTeamMatchDates(args: {
  teamId: string;
  fromDate: string;
  toDate: string;
  /** Override auto-detected indoor mode. Falls back to team_settings. */
  indoor?: boolean;
}): Promise<string[]> {
  const { teamId, fromDate, toDate } = args;
  const cfg = await getTeamLoadTargetConfig(teamId);
  const indoor = args.indoor ?? (await getTeamIndoorMode(teamId));
  return findRecentMatchDates({
    teamId,
    fromDate,
    toDate,
    minTdFallback: cfg.match_day_detection_min_td,
    minPlayerLoadFallback: cfg.match_day_detection_min_player_load,
    indoor,
  });
}

async function findRecentMatchDates(args: {
  teamId: string;
  fromDate: string;
  toDate: string;
  minTdFallback: number;
  /** Squad-average Player Load threshold used as fallback when indoor. */
  minPlayerLoadFallback: number;
  /** Indoor teams cannot rely on Total Distance (GPS); switch to PL-based fallback. */
  indoor: boolean;
}): Promise<string[]> {
  const { teamId, fromDate, toDate, minTdFallback, minPlayerLoadFallback, indoor } = args;
  const sb = getSupabaseAdmin();

  const dateSet = new Set<string>();

  // 1. team_schedule_events.event_type = 'match'
  try {
    const { data: events } = await sb
      .from("team_schedule_events")
      .select("event_date, event_type")
      .eq("team_id", teamId)
      .gte("event_date", fromDate)
      .lte("event_date", toDate)
      .ilike("event_type", "match");
    for (const r of (events ?? []) as Array<{ event_date: string }>) {
      if (r.event_date) dateSet.add(r.event_date);
    }
  } catch {
    /* table may not exist or be queryable — continue */
  }

  // 2. week_plans.day_type = 'GAME' — column is `day_date` (NOT `plan_date`)
  try {
    const { data: plans } = await sb
      .from("week_plans")
      .select("day_date, day_type")
      .eq("team_id", teamId)
      .gte("day_date", fromDate)
      .lte("day_date", toDate)
      .ilike("day_type", "game");
    for (const r of (plans ?? []) as Array<{ day_date: string }>) {
      if (r.day_date) dateSet.add(r.day_date);
    }
  } catch {
    /* continue */
  }

  // 3. Fallback — days where squad-average load metric exceeds a threshold
  //    (catches matches even if schedule metadata is missing).
  //    Indoor teams have no GPS, so TD is ~0; use Player Load instead.
  if (dateSet.size === 0) {
    const fallbackCol = indoor ? "total_player_load" : "total_distance";
    const plFallbackCol = "player_load"; // fallback when total_player_load is null
    const threshold = indoor ? minPlayerLoadFallback : minTdFallback;

    // Team-wide over a long lookback (default 120d) → page past the 1000-row cap.
    // Cast: the dynamic template `.select()` defeats supabase-js's type-level
    // select parser (a compile-time-only ParserError), so pin the awaited shape.
    const loadRows = await fetchAllPages<Record<string, unknown>>((from, to) =>
      sb
        .from("player_external_load_daily")
        .select(`date, ${fallbackCol}${indoor ? `, ${plFallbackCol}` : ""}`)
        .eq("team_id", teamId)
        .or(EXCLUDE_PREV_CLUB_OR) // per-date squad avg (match-date detection) — exclude pre-transfer rows
        .gte("date", fromDate)
        .lte("date", toDate)
        .in("source", ["catapult", "manual", "titan", "kinexon"])
        .order("date", { ascending: true })
        .order("player_id").order("source").range(from, to) as unknown as PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>,
    );

    const perDay = new Map<string, number[]>();
    for (const row of (loadRows ?? []) as unknown as Array<Record<string, unknown>>) {
      const date = String(row.date ?? "");
      if (!date) continue;
      // Prefer total_player_load, fall back to player_load when indoor.
      let v: number | null = null;
      const primary = row[fallbackCol];
      if (typeof primary === "number" && Number.isFinite(primary)) {
        v = primary;
      } else if (indoor) {
        const alt = row[plFallbackCol];
        if (typeof alt === "number" && Number.isFinite(alt)) v = alt;
      }
      if (v == null) continue;
      if (!perDay.has(date)) perDay.set(date, []);
      perDay.get(date)!.push(v);
    }
    for (const [date, vals] of perDay) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      if (avg >= threshold) dateSet.add(date);
    }
  }

  return [...dateSet].sort();
}

// ─── Per-KPI match demand average ──────────────────────────────────────────

/**
 * Derive how many minutes a player row represents.
 *
 * Priority order:
 *   1. fmp_total_duration_s (seconds) → /60
 *   2. total_player_load ÷ player_load_per_minute
 *
 * Returns null if neither can be computed. Callers should treat null as
 * "cannot verify match minutes" and exclude the row when a FULL filter
 * is active (safer than assuming they played full).
 */
function deriveMinutes(row: Record<string, unknown>): number | null {
  const fmpSec = row.fmp_total_duration_s;
  if (typeof fmpSec === "number" && Number.isFinite(fmpSec) && fmpSec > 0) {
    return fmpSec / 60;
  }
  const tpl = row.total_player_load ?? row.player_load;
  const plPm = row.player_load_per_minute;
  if (
    typeof tpl === "number" && Number.isFinite(tpl) && tpl > 0 &&
    typeof plPm === "number" && Number.isFinite(plPm) && plPm > 0
  ) {
    return tpl / plPm;
  }
  return null;
}

type MatchDemandAverageResult = {
  avg: Partial<Record<WeeklyLoadMetricKey, number>>;
  fullMatchRowsUsed: number;
  rowsSkippedPartial: number;
};

async function computeMatchDemandAverage(args: {
  teamId: string;
  matchDates: string[];
  minMinutes: number;
  activeMetrics: readonly WeeklyLoadMetricKey[];
}): Promise<MatchDemandAverageResult> {
  const { teamId, matchDates, minMinutes, activeMetrics } = args;
  if (matchDates.length === 0) {
    return { avg: {}, fullMatchRowsUsed: 0, rowsSkippedPartial: 0 };
  }

  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("player_external_load_daily")
    .select(MATCH_DEMAND_SELECT_COLS)
    .eq("team_id", teamId)
    .or(EXCLUDE_PREV_CLUB_OR) // per-date squad avg (team match demand) — exclude pre-transfer rows
    .in("date", matchDates)
    .in("source", ["catapult", "manual", "titan", "kinexon"]);

  // Apply the FULL filter row-by-row, then squad-average per match date,
  // then mean across dates.
  const byDate = new Map<string, Map<WeeklyLoadMetricKey, number[]>>();
  let fullMatchRowsUsed = 0;
  let rowsSkippedPartial = 0;

  for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
    const minutes = deriveMinutes(row);
    // Strict FULL filter: if we cannot verify duration OR duration is below
    // threshold, skip the row. The coach can lower the threshold (or set it
    // to 0) to disable the filter entirely.
    if (minMinutes > 0) {
      if (minutes == null || minutes < minMinutes) {
        rowsSkippedPartial += 1;
        continue;
      }
    }
    fullMatchRowsUsed += 1;

    const date = String(row.date ?? "");
    if (!byDate.has(date)) byDate.set(date, new Map());
    const bucket = byDate.get(date)!;
    for (const key of activeMetrics) {
      const v = metricFromRow(row, key);
      if (v != null) {
        if (!bucket.has(key)) bucket.set(key, []);
        bucket.get(key)!.push(v);
      }
    }
  }

  const perDateAvg: Array<Partial<Record<WeeklyLoadMetricKey, number>>> = [];
  for (const [, bucket] of byDate) {
    const avg: Partial<Record<WeeklyLoadMetricKey, number>> = {};
    for (const key of activeMetrics) {
      const arr = bucket.get(key);
      if (arr && arr.length) avg[key] = arr.reduce((a, b) => a + b, 0) / arr.length;
    }
    perDateAvg.push(avg);
  }

  const result: Partial<Record<WeeklyLoadMetricKey, number>> = {};
  for (const key of activeMetrics) {
    const vals = perDateAvg.map((a) => a[key]).filter((v): v is number => v != null);
    if (vals.length) result[key] = vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  return { avg: result, fullMatchRowsUsed, rowsSkippedPartial };
}

// ─── Main: compute target week total ───────────────────────────────────────

/**
 * The periodization-PLAN weekly per-KPI target for the current week — computed on its own so it can be
 * shown as a mode-independent REFERENCE on the Weekly Load card (option B: the research-shaped plan is
 * never invisible), not only when `periodization_plan` is the active mode. Mirrors the hub (saved season
 * window + meso tuning). Returns empty/null when there's no match unit / plan week for today.
 */
export async function computePlanTarget(
  teamId: string,
  referenceDate: string,
  activeMetrics: readonly WeeklyLoadMetricKey[],
  meso = 1,
): Promise<{ target_week_total: Partial<Record<WeeklyLoadMetricKey, number | null>>; plan_source: TargetComputation["plan_source"] }> {
  const sb = getSupabaseAdmin();
  const loadedYear = new Date(`${referenceDate}T00:00:00Z`).getUTCFullYear();
  const { data: saved } = await sb
    .from("season_plans").select("overrides")
    .eq("team_id", teamId).eq("season_year", loadedYear)
    .maybeSingle();
  type Ov = { preseasonStart?: string; seasonEnd?: string; nextPreseasonStart?: string; offseasonWeeks?: number; preseasonWeek1Mult?: number; preseasonSessions?: number; preWeek1Kpi?: Record<string, number> | null; preMesoTail?: number[] | null; preTaperPct?: number | null; stepPct?: number; deloadCadence?: number; blockWeeks?: Record<string, number>; blockDeload?: Record<string, string>; blockGoals?: Record<string, string> };
  const ov = (saved as { overrides?: Ov } | null)?.overrides ?? {};
  const plan = await loadPeriodization(sb, {
    teamId,
    preseasonStart: ov.preseasonStart ?? null, seasonEnd: ov.seasonEnd ?? null,
    nextPreseasonStart: ov.nextPreseasonStart ?? null, offseasonWeeks: ov.offseasonWeeks ?? null,
    deloadCadence: ov.deloadCadence ?? null, blockWeeksByStart: ov.blockWeeks ?? null, deloadByStart: ov.blockDeload ?? null,
  });
  const d = new Date(`${referenceDate}T00:00:00Z`);
  const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const sunday = new Date(monday); sunday.setUTCDate(monday.getUTCDate() + 6);
  const wkStart = monday.toISOString().slice(0, 10), wkEnd = sunday.toISOString().slice(0, 10);
  const matchesThisWeek = plan.fixtures.filter((f) => f >= wkStart && f <= wkEnd).length;

  // The upcoming pre-season's choices live on the row of the season it opens (the hub writes them there).
  let ovNext: Ov | null = null;
  if (plan.nextSeasonYear != null && plan.nextSeasonYear !== loadedYear) {
    const { data: savedNext } = await sb.from("season_plans").select("overrides").eq("team_id", teamId).eq("season_year", plan.nextSeasonYear).maybeSingle();
    ovNext = (savedNext as { overrides?: Ov } | null)?.overrides ?? {};
  }

  // Basketball uses a shorter MD micro-cycle for the in-season weekly target.
  const sport = await resolveTeamSport(sb, teamId);
  const pt = planWeeklyTarget({
    phases: plan.phases, blocks: plan.blocks, matchUnits: plan.players.map((p) => p.matchUnit),
    today: referenceDate, matchesThisWeek,
    seasonYear: loadedYear, nextSeasonYear: plan.nextSeasonYear, nextFirstFixture: plan.nextFirstFixture,
    savedWindow: ov, savedWindowNext: ovNext,
    stepPct: ov.stepPct ?? undefined,
    blockGoals: ov.blockGoals ?? null,
    sport,
    blockKpi: cleanBlockKpi((ov as { blockKpi?: unknown }).blockKpi),
  });
  const target: Partial<Record<WeeklyLoadMetricKey, number | null>> = {};
  for (const key of activeMetrics) {
    const v = pt?.byKpi[key];
    target[key] = v != null && Number.isFinite(v) ? v * meso : null;
  }
  return {
    target_week_total: target,
    plan_source: pt ? { phase: pt.phase, label: pt.label, weekIndex: pt.weekIndex, totalWeeks: pt.totalWeeks, multipleOfMatch: pt.multipleOfMatch } : null,
  };
}

export async function computeWeeklyTarget(args: {
  teamId: string;
  referenceDate: string; // typically today, used to bound match-demand lookback
  /** Override auto-detected indoor mode. Falls back to team_settings. */
  indoor?: boolean;
}): Promise<TargetComputation> {
  const { teamId, referenceDate } = args;
  const cfg = await getTeamLoadTargetConfig(teamId);
  const indoor = args.indoor ?? (await getTeamIndoorMode(teamId));
  const activeMetrics = getActiveWeeklyLoadMetrics(indoor);

  const meso = Number(cfg.mesocycle_multiplier || 1.0);

  // ─── baseline ────────────────────────────────────────────────────────────
  if (cfg.mode === "baseline") {
    return {
      mode: "baseline",
      corridor_pct: cfg.corridor_pct,
      mesocycle_phase: cfg.mesocycle_phase,
      mesocycle_multiplier: meso,
      target_week_total: {},
      indoor,
    };
  }

  // ─── coach_weekly ────────────────────────────────────────────────────────
  if (cfg.mode === "coach_weekly") {
    const target: Partial<Record<WeeklyLoadMetricKey, number | null>> = {};
    for (const key of activeMetrics) {
      const v = cfg.coach_weekly_targets[key];
      target[key] = v != null && Number.isFinite(Number(v)) ? Number(v) * meso : null;
    }
    return {
      mode: "coach_weekly",
      corridor_pct: cfg.corridor_pct,
      mesocycle_phase: cfg.mesocycle_phase,
      mesocycle_multiplier: meso,
      target_week_total: target,
      indoor,
    };
  }

  // ─── periodization_plan ───────────────────────────────────────────────────
  // Pull the weekly per-KPI target from the coach's own season plan for the CURRENT week (pre-season
  // ramp / in-season volume / off-season maintenance). Closes the loop: what the coach planned in the
  // Periodization Hub is what the live week is measured against. Falls back to baseline when there's no
  // match unit / plan week for today.
  if (cfg.mode === "periodization_plan") {
    // Mirror the hub: the coach's saved season window + meso tuning (inside computePlanTarget).
    const { target_week_total, plan_source } = await computePlanTarget(teamId, referenceDate, activeMetrics, meso);
    return {
      mode: "periodization_plan",
      corridor_pct: cfg.corridor_pct,
      mesocycle_phase: cfg.mesocycle_phase,
      mesocycle_multiplier: meso,
      target_week_total,
      plan_source,
      indoor,
    };
  }

  // ─── match_demand ────────────────────────────────────────────────────────
  // 1. Compute template weekly sum per KPI (sum of percentages across all
  //    MD-days in the template). This is the "number of match-equivalents"
  //    expected in the week, broken down per metric.
  const templateWeekSum: Partial<Record<WeeklyLoadMetricKey, number>> = {};
  for (const dayKey of Object.keys(cfg.match_demand_template)) {
    const dayRow = cfg.match_demand_template[dayKey] ?? {};
    for (const key of activeMetrics) {
      const pct = Number(dayRow[key] ?? 0);
      if (Number.isFinite(pct)) {
        templateWeekSum[key] = (templateWeekSum[key] ?? 0) + pct;
      }
    }
  }

  // 2. Average match demand per KPI — either coach override, or auto-computed
  //    from recent matches.
  const from = new Date(`${referenceDate}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - cfg.match_demand_lookback_days);
  const fromDate = toDateStr(from);

  const matchDates = await findRecentMatchDates({
    teamId,
    fromDate,
    toDate: referenceDate,
    minTdFallback: cfg.match_day_detection_min_td,
    minPlayerLoadFallback: cfg.match_day_detection_min_player_load,
    indoor,
  });

  const matchAvgResult = await computeMatchDemandAverage({
    teamId,
    matchDates,
    minMinutes: cfg.match_demand_min_minutes,
    activeMetrics,
  });
  const autoMatchAvg = matchAvgResult.avg;

  const matchAvg: Partial<Record<WeeklyLoadMetricKey, number>> = {};
  for (const key of activeMetrics) {
    const override = cfg.match_demand_overrides[key];
    if (override != null && Number.isFinite(Number(override))) {
      matchAvg[key] = Number(override);
    } else if (autoMatchAvg[key] != null) {
      matchAvg[key] = autoMatchAvg[key];
    }
  }

  // 3. target = match_avg × template_week_sum × meso
  const target: Partial<Record<WeeklyLoadMetricKey, number | null>> = {};
  for (const key of activeMetrics) {
    const avg = matchAvg[key];
    const sum = templateWeekSum[key];
    if (avg != null && sum != null) {
      target[key] = avg * sum * meso;
    } else {
      target[key] = null;
    }
  }

  return {
    mode: "match_demand",
    corridor_pct: cfg.corridor_pct,
    mesocycle_phase: cfg.mesocycle_phase,
    mesocycle_multiplier: meso,
    target_week_total: target,
    match_demand_avg: matchAvg,
    matches_sampled: matchDates.length,
    full_match_rows_used: matchAvgResult.fullMatchRowsUsed,
    rows_skipped_partial: matchAvgResult.rowsSkippedPartial,
    min_minutes_used: cfg.match_demand_min_minutes,
    template_week_sum: templateWeekSum,
    indoor,
  };
}

// Steep-taper (after Owen) + Martin-Garcia distribution presets live in the pure, client-safe module
// loadTemplatePresets.ts (so the settings modal can import them without pulling server code).
export { OWEN_CUPS_TEMPLATE, MARTIN_GARCIA_TEMPLATE, LOAD_TEMPLATE_PRESETS } from "./loadTemplatePresets";
export type { LoadTemplatePresetKey } from "./loadTemplatePresets";

/**
 * Part 2 (Owen) — per-session MD-day appropriateness flag.
 *
 * Reuses the EXISTING match_demand_template band (no new template system): for one KPI,
 * the expected single-session value for an MD day = matchDemandAvg × template[mdDay][kpi] ×
 * mesocycleMultiplier. Compares the session's ACTUAL value to that and returns above /
 * as_expected / below with a tolerance. Pure; null-safe.
 *
 * Descriptive load context — the flag never touches the readiness colour or the daily decision.
 * Cite: Owen et al. 2017 (mesocycle taper); Martín-García 2018 (the per-MD-day distribution).
 */
export function flagSessionVsMdBand(
  actual: number | null | undefined,
  matchDemandAvg: number | null | undefined,
  templatePct: number | null | undefined,
  mesocycleMultiplier = 1,
  tolerancePct = 0.15,
): { band: "above" | "as_expected" | "below" | "unknown"; expected: number | null; pctOfExpected: number | null } {
  const a = typeof actual === "number" && isFinite(actual) ? actual : null;
  const avg = typeof matchDemandAvg === "number" && isFinite(matchDemandAvg) ? matchDemandAvg : null;
  const pct = typeof templatePct === "number" && isFinite(templatePct) ? templatePct : null;
  const meso = typeof mesocycleMultiplier === "number" && isFinite(mesocycleMultiplier) && mesocycleMultiplier > 0 ? mesocycleMultiplier : 1;
  if (a === null || avg === null || pct === null || avg <= 0 || pct <= 0) {
    return { band: "unknown", expected: null, pctOfExpected: null };
  }
  const expected = avg * pct * meso;
  if (expected <= 0) return { band: "unknown", expected: null, pctOfExpected: null };
  const ratio = a / expected;
  const band = ratio > 1 + tolerancePct ? "above" : ratio < 1 - tolerancePct ? "below" : "as_expected";
  return { band, expected, pctOfExpected: Math.round(ratio * 100) };
}
