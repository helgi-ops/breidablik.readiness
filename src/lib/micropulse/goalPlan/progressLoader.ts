import "server-only";

/**
 * Goal plan, lota 4: server reads for progress and outcome. Read-only (ticks and coach results are written by
 * `store.ts`).
 *   - Ticks and coach results: the goal tables.
 *   - Jump height: VALD force plates, CMJ, the mean of each test's valid trials (Claudino 2017), in the window around
 *     the start (4 weeks before to week 1) and around the end (week 7 to 2 weeks after). Copied nowhere.
 *   - Mid-thigh pull (gym-only goals, 2026-11-18): VALD IMTP relative peak force, the mean of the test's trials (the
 *     same read as the RTP assessment), same two windows. Copied nowhere.
 *   - GPS context, per day: top speed (the same validity filter as the top-speed signal); braking / acceleration as
 *     the count of top-band efforts (IMA Dec / Acc band 3) when the player has it, otherwise the peak in m/s².
 *   - The team calendar over the plan, to count the sessions the rules placed (adherence).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { mergeSpeedDays } from "@/lib/micropulse/nearMaxExposure";
import { aggregateTrialsByTest } from "@/lib/micropulse/vald/trialAggregate";
import { BATTERY_CODES, batteryMetricMean, isPlausibleNkg } from "@/lib/integrations/vald/battery";
import { GPS_SOURCES } from "./loader";
import { goalResults, goalResultsForPlans, goalSessionMarks, playerGoalHistoryRows, teamGoalTestCandidates } from "./store";
import { buildGoalTestDue, inTestWindow, type GoalTestDue } from "./testsDue";
import { HISTORY_MAX, buildGoalHistoryItem, isHistoryRow, type GoalHistoryItem } from "./history";
import { addDays, placedSessionsUpTo, toTeamDayType, type TeamCalendar } from "./today";
import { goalSeasonForTeam } from "./season";
import { noMatchWeekSince, sanitizeMdStructures, sanitizeNoMatchWeek } from "@/lib/micropulse/strengthProgramming/structures";
import { RESULT_AFTER_END_DAYS, adherence, effortDays, goalOutcome, gpsContext, isNoiseReadQuality, outcomeFromTestProfile, type GoalMeasure, type NoiseReadQuality, type GoalOutcome, type GoalProgress, type GoalResult, type GpsDay, type GpsKind, type GpsMetric } from "./outcome";
import { goalOutcome as testProfileOutcome, type GoalOutcome as TpGoalOutcome, type GoalTestPoint, type MetricKey } from "@/lib/micropulse/testProfile";
import { loadTeamTestProfileCached, type TeamTestProfile } from "@/lib/micropulse/testProfile/loader";
import type { GoalPlanRow } from "./requests";
import type { GoalQuality } from "./types";

type Sb = SupabaseClient;

/** The team's training-week days and matches between two dates, plus the coach's weekday plan for weeks without a
 *  match (strength send; it steers which day session B goes on when no match is near). */
export async function loadTeamCalendarRange(sb: Sb, teamId: string, from: string, to: string): Promise<TeamCalendar> {
  const [fixtures, plans, palette] = await Promise.all([
    sb.from("match_schedule").select("match_date").eq("team_id", teamId).gte("match_date", from).lte("match_date", to),
    sb.from("week_plans").select("day_date, day_type").eq("team_id", teamId).gte("day_date", from).lte("day_date", to).limit(1000),
    sb.from("team_strength_palette").select("no_match_week, md_structures").eq("team_id", teamId).maybeSingle(),
  ]);
  const games = new Set<string>();
  for (const r of (fixtures.data ?? []) as { match_date: string | null }[]) if (r.match_date) games.add(String(r.match_date).slice(0, 10));
  const days: TeamCalendar["days"] = {};
  for (const r of (plans.data ?? []) as { day_date: string; day_type: string | null }[]) {
    const t = toTeamDayType(r.day_type);
    if (!t) continue;
    const d = String(r.day_date).slice(0, 10);
    days[d] = t;
    if (t === "game") games.add(d);
  }
  // A read error (e.g. the column not there yet) just means no weekday plan: placement as before.
  const row = palette.data as { no_match_week?: unknown; md_structures?: unknown } | null;
  const raw = row?.no_match_week;
  const noMatchWeek = sanitizeNoMatchWeek(raw);
  // The team's method per MD day: which heavy days have a heavy lift (the heavy-day rule, 2026-11-20).
  const mdStructures = sanitizeMdStructures(row?.md_structures);
  const cal: TeamCalendar = { days, games: [...games], ...(Object.keys(mdStructures).length ? { mdStructures } : {}) };
  if (!Object.keys(noMatchWeek).length) return cal;
  const since = noMatchWeekSince(raw);
  return since ? { ...cal, noMatchWeek, noMatchWeekSince: since } : { ...cal, noMatchWeek };
}

/** VALD CMJ jump height as start / retest rows (mean of the test's trials). */
export async function valdJumpResults(sb: Sb, playerId: string, startDate: string, endDate: string, todayIso: string): Promise<GoalResult[]> {
  const from = addDays(startDate, -28);
  const to = addDays(endDate, 14) < todayIso ? addDays(endDate, 14) : todayIso;
  const { data, error } = await sb.from("vald_forcedecks_results")
    .select("raw_test_id, test_timestamp, jump_height_cm, is_valid")
    .eq("microplayer_id", playerId).eq("test_type", "CMJ")
    .gte("test_timestamp", `${from}T00:00:00Z`).lte("test_timestamp", `${to}T23:59:59Z`)
    .not("jump_height_cm", "is", null).limit(500);
  if (error) throw new Error(error.message);
  const rows = ((data ?? []) as { raw_test_id: string | null; test_timestamp: string; jump_height_cm: number | string | null; is_valid: boolean | null }[])
    .filter((r) => r.is_valid !== false)
    .map((r) => ({ rawTestId: r.raw_test_id, testTimestamp: r.test_timestamp, metrics: { jump_height_cm: r.jump_height_cm == null ? null : Number(r.jump_height_cm) } }));
  const tests = aggregateTrialsByTest(rows, ["jump_height_cm"]) // newest first
    .map((t) => ({ id: `vald:${t.rawTestId ?? t.testTimestamp}`, date: t.testTimestamp.slice(0, 10), cm: t.metrics.jump_height_cm, n: t.trialCount }))
    .filter((t): t is { id: string; date: string; cm: number; n: number } => t.cm != null && t.cm > 0);
  const out: GoalResult[] = [];
  const base = tests.find((t) => t.date >= from && t.date <= addDays(startDate, 6));
  const re = tests.find((t) => t.date >= addDays(startDate, 42) && t.date <= to);
  const row = (t: typeof tests[number], phase: GoalResult["phase"]): GoalResult => ({
    id: t.id, measure: "cmj_cm", phase, value: Math.round(t.cm * 10) / 10, test_date: t.date,
    note: `VALD, mean of ${t.n} jump${t.n === 1 ? "" : "s"}`, source: "vald",
  });
  if (base) out.push(row(base, "baseline"));
  if (re) out.push(row(re, "retest"));
  return out;
}

/** VALD IMTP relative peak force (N/kg) as start / retest rows: the trial mean of each test, the same windows as jump
 *  height (4 weeks before the start to week 1; week 7 to 2 weeks after the end). */
export async function valdImtpResults(sb: Sb, playerId: string, startDate: string, endDate: string, todayIso: string): Promise<GoalResult[]> {
  const from = addDays(startDate, -28);
  const to = addDays(endDate, 14) < todayIso ? addDays(endDate, 14) : todayIso;
  const { data, error } = await sb.from("vald_test_metrics")
    .select("raw_test_id, test_timestamp, metric_code, limb, value")
    .eq("microplayer_id", playerId).eq("test_type", "IMTP").in("metric_code", [...BATTERY_CODES.imtpRelForcePeak])
    .gte("test_timestamp", `${from}T00:00:00Z`).lte("test_timestamp", `${to}T23:59:59Z`)
    .order("test_timestamp", { ascending: false }).limit(800);
  if (error) throw new Error(error.message);
  type R = { raw_test_id: string | null; test_timestamp: string; metric_code: string; limb: string; value: number | string | null };
  const byTest = new Map<string, R[]>();
  for (const r of (data ?? []) as R[]) {
    const k = r.raw_test_id ?? r.test_timestamp;
    byTest.set(k, [...(byTest.get(k) ?? []), r]);
  }
  const tests = [...byTest.entries()].map(([k, rows]) => {
    const vals = rows.map((r) => ({ ...r, value: r.value == null ? null : Number(r.value) }));
    const v = batteryMetricMean(vals, BATTERY_CODES.imtpRelForcePeak, "Trial") ?? batteryMetricMean(vals, BATTERY_CODES.imtpRelForcePeak, "Both");
    const n = vals.filter((r) => r.limb === "Trial").length || 1;
    return { id: `vald:${k}`, date: rows[0].test_timestamp.slice(0, 10), nkg: v, n };
  }).filter((t): t is { id: string; date: string; nkg: number; n: number } => isPlausibleNkg(t.nkg))
    .sort((a, b) => b.date.localeCompare(a.date)); // newest first, as the jump read
  const out: GoalResult[] = [];
  const base = tests.find((t) => t.date >= from && t.date <= addDays(startDate, 6));
  const re = tests.find((t) => t.date >= addDays(startDate, 42) && t.date <= to);
  const row = (t: typeof tests[number], phase: GoalResult["phase"]): GoalResult => ({
    id: t.id, measure: "imtp_nkg", phase, value: Math.round(t.nkg * 10) / 10, test_date: t.date,
    note: `VALD, mean of ${t.n} pull${t.n === 1 ? "" : "s"}`, source: "vald",
  });
  if (base) out.push(row(base, "baseline"));
  if (re) out.push(row(re, "retest"));
  return out;
}

/** The force-plate results a plan's tests use, read live (never copied): jump height and / or the mid-thigh pull. */
export async function valdGoalResults(sb: Sb, quality: GoalQuality, playerId: string, startDate: string, endDate: string, todayIso: string): Promise<GoalResult[]> {
  const jump = quality === "jump" || quality === "explosive" || quality === "strength_power";
  const pull = quality === "max_strength" || quality === "strength_power";
  const [j, p] = await Promise.all([
    jump ? valdJumpResults(sb, playerId, startDate, endDate, todayIso).catch(() => [] as GoalResult[]) : Promise.resolve([] as GoalResult[]),
    pull ? valdImtpResults(sb, playerId, startDate, endDate, todayIso).catch(() => [] as GoalResult[]) : Promise.resolve([] as GoalResult[]),
  ]);
  return [...j, ...p];
}

async function gpsDays(sb: Sb, playerId: string, kind: GpsKind, from: string, to: string): Promise<{ metric: GpsMetric; days: GpsDay[] }> {
  if (kind === "top_speed") {
    const rows = await fetchAllPages<Record<string, unknown>>((a, b) =>
      sb.from("player_external_load_daily").select("date, max_velocity, max_vel, player_load, total_distance")
        .eq("player_id", playerId).in("source", GPS_SOURCES).gte("date", from).lte("date", to).order("date", { ascending: true }).order("player_id").order("source").range(a, b));
    const days = mergeSpeedDays(rows.map((r) => ({
      date: String(r.date ?? "").slice(0, 10),
      maxVelocity: r.max_velocity == null ? null : Number(r.max_velocity), maxVel: r.max_vel == null ? null : Number(r.max_vel),
      playerLoad: r.player_load == null ? null : Number(r.player_load), totalDistance: r.total_distance == null ? null : Number(r.total_distance),
    }))).map((d) => ({ date: d.date, value: d.kmh }));
    return { metric: "peak", days };
  }
  // Braking / acceleration: top-band effort counts (Breiðablik, HK) or the peak in m/s² (Keflavík, Fylkir …).
  const [band3Col, peakCol] = kind === "braking"
    ? ["ima_band3_decel_count", "max_deceleration"] as const
    : ["ima_band3_accel_count", "max_acceleration"] as const;
  const rows = await fetchAllPages<Record<string, unknown>>((a, b) =>
    sb.from("player_external_load_daily").select(`date, ${band3Col}, ${peakCol}`)
      .eq("player_id", playerId).in("source", GPS_SOURCES).gte("date", from).lte("date", to).order("date", { ascending: true }).order("player_id").order("source").range(a, b));
  return effortDays(rows.map((r) => ({
    date: String(r.date ?? ""),
    band3: r[band3Col] == null ? null : Number(r[band3Col]),
    peak: r[peakCol] == null ? null : Number(r[peakCol]),
  })));
}

/** The coach's typed results that are the same test as a test-profile metric (the rest stay in the results list). */
const COACH_TO_METRIC: Partial<Record<GoalMeasure, MetricKey>> = { sprint_10m_s: "sprint_10m", cmj_cm: "cmj_jump_height", imtp_nkg: "imtp_peak_force_rel" };

/** Goals the test profile covers: the goal's own tests (VALD, sprint gates, the coach's typed results) read against
 *  each test's normal noise. Tests count up to 3 weeks after the end, as the fixed-mark outcome. One rule for the goal
 *  card and the coach's team table. */
export function noiseOutcomeFromProfile(
  tp: TeamTestProfile, playerId: string, quality: NoiseReadQuality,
  startDate: string, endDate: string, until: string, todayIso: string, coach: GoalResult[],
): GoalOutcome {
  return outcomeFromTestProfile(noiseReadFromProfile(tp, playerId, quality, startDate, endDate, until, todayIso, coach));
}

/** The engine's own read behind `noiseOutcomeFromProfile`, with each test's change (the team outcome report counts
 *  these). Same tests, same window. */
export function noiseReadFromProfile(
  tp: TeamTestProfile, playerId: string, quality: NoiseReadQuality,
  startDate: string, endDate: string, until: string, todayIso: string, coach: GoalResult[],
): TpGoalOutcome {
  const last = addDays(endDate, RESULT_AFTER_END_DAYS);
  const typed: GoalTestPoint[] = coach.flatMap((r) => { const m = COACH_TO_METRIC[r.measure]; return m ? [{ metric: m, date: r.test_date.slice(0, 10), value: r.value }] : []; });
  const tests = [...(tp.players.get(playerId)?.points ?? []), ...typed].filter((t) => t.date <= last && t.date <= todayIso);
  return testProfileOutcome({ quality, startDate, today: until, tests, pairs: tp.pairs });
}

async function noiseOutcome(
  sb: Sb, teamId: string, playerId: string, quality: NoiseReadQuality,
  startDate: string, endDate: string, until: string, todayIso: string, coach: GoalResult[],
): Promise<GoalOutcome> {
  const tp = await loadTeamTestProfileCached(sb, teamId, todayIso);
  return noiseOutcomeFromProfile(tp, playerId, quality, startDate, endDate, until, todayIso, coach);
}

/** The last day a plan's progress counts: today, the end, or the day it paused or stopped. */
export function planUntil(row: Pick<GoalPlanRow, "status" | "end_date" | "paused_at" | "closed_at">, todayIso: string): string {
  const stopAt = row.status === "paused" ? row.paused_at?.slice(0, 10) : row.status === "cancelled" ? row.closed_at?.slice(0, 10) : null;
  return [todayIso, row.end_date, stopAt].filter((d): d is string => !!d).sort()[0];
}

/** Progress of an approved, paused, finished or stopped plan. null before approval. */
export async function loadGoalProgress(
  sb: Sb, teamId: string, row: GoalPlanRow, todayIso: string, opts: { gps?: boolean } = {},
): Promise<GoalProgress | null> {
  if (!row.plan || !row.start_date || !row.end_date || row.plan.status !== "ok") return null;
  if (!["approved", "paused", "completed", "cancelled"].includes(row.status)) return null;
  const until = planUntil(row, todayIso);
  const wantGps = opts.gps !== false;
  const gpsKind: GpsKind | null = wantGps && (row.quality === "top_speed" || row.quality === "braking" || row.quality === "acceleration") ? row.quality : null;
  const noGps = { metric: "peak" as GpsMetric, days: [] as GpsDay[] };
  const [marks, coach, vald, cal, gps, season] = await Promise.all([
    goalSessionMarks(sb, row.id),
    goalResults(sb, row.id),
    valdGoalResults(sb, row.quality, row.player_id, row.start_date, row.end_date, todayIso),
    loadTeamCalendarRange(sb, teamId, addDays(row.start_date, -11), addDays(until, 11)),
    gpsKind ? gpsDays(sb, row.player_id, gpsKind, addDays(row.start_date, -28), until).catch(() => noGps) : Promise.resolve(noGps),
    // Session C (out of season only) and the heavy-day rule are due by the same rule as the Today card (season on `until`).
    goalSeasonForTeam(sb, teamId, until),
  ]);
  const results = [...vald, ...coach].sort((a, b) => a.test_date.localeCompare(b.test_date));
  const due = until >= row.start_date ? placedSessionsUpTo(row.plan, row.quality, row.start_date, until, cal, season) : [];
  const noise = isNoiseReadQuality(row.quality)
    ? await noiseOutcome(sb, teamId, row.player_id, row.quality, row.start_date, row.end_date, until, todayIso, coach).catch(() => null)
    : null;
  return {
    results,
    outcome: noise ?? goalOutcome(row.quality, results),
    adherence: adherence(due, marks, todayIso),
    marks,
    gps: gpsKind ? gpsContext(gpsKind, gps.days, row.start_date, row.end_date, until, gps.metric) : null,
    until,
  };
}

/**
 * Lota 6: the team's plans that still need a start test or a retest from the coach (Goal requests page, Today
 * chip, morning digest). Read only. Jump height and the mid-thigh pull count when VALD has them.
 */
export async function loadTeamGoalTestsDue(sb: Sb, teamId: string, todayIso: string): Promise<GoalTestDue[]> {
  const cands = (await teamGoalTestCandidates(sb, teamId, addDays(todayIso, -RESULT_AFTER_END_DAYS)))
    .filter((p) => inTestWindow(p, todayIso));
  if (!cands.length) return [];
  const coach = await goalResultsForPlans(sb, cands.map((p) => p.id));
  const out = await Promise.all(cands.map(async (p) => {
    const vald = p.start_date && p.end_date ? await valdGoalResults(sb, p.quality, p.player_id, p.start_date, p.end_date, todayIso) : [];
    return buildGoalTestDue(p, [...vald, ...(coach.get(p.id) ?? [])], todayIso);
  }));
  return out.filter((x): x is GoalTestDue => !!x)
    .sort((a, b) => (a.need === b.need ? a.daysToEnd - b.daysToEnd : a.need === "retest" ? -1 : 1));
}

/**
 * Lota 5: the player's earlier goals (finished, or stopped after approval) on their current team, newest first.
 * Same outcome and adherence as the coach's panel; no GPS on the player side.
 */
export async function loadGoalHistory(sb: Sb, teamId: string, playerId: string, todayIso: string): Promise<GoalHistoryItem[]> {
  const rows = (await playerGoalHistoryRows(sb, teamId, playerId, HISTORY_MAX)).filter(isHistoryRow);
  const items = await Promise.all(rows.map(async (row) => {
    const p = await loadGoalProgress(sb, teamId, row, todayIso, { gps: false });
    if (!p || !row.plan || !row.start_date || !row.end_date) return null;
    return buildGoalHistoryItem({
      id: row.id, quality: row.quality, status: row.status, startDate: row.start_date, endDate: row.end_date,
      closedAt: row.closed_at, coachNote: row.coach_note, outcome: p.outcome, adherence: p.adherence,
      testsWhat: row.plan.tests.what, testsChange: row.plan.tests.change,
    });
  }));
  return items.filter((x): x is GoalHistoryItem => !!x);
}
