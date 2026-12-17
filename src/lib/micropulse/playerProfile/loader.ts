import "server-only";

/**
 * My profile: load ONE player's own test results and build the page. Reads only rows keyed to this player
 * (player_id / microplayer_id) plus the team's sex + sport for the published reference groups. Never another player's
 * row, never an injury or medical table, never the readiness colour.
 *
 * The force-plate reads follow the coach side's rules (CMJ = mean of the test's valid jumps; IMTP = failed pulls under
 * 70% of the test's best left out; ForceFrame hip tests split into adduction / abduction from the raw pads, groin =
 * adduction) so both sides show the same numbers.
 *
 * The test reads are shared with the coach's Retests page (`loadTeamTestMetrics`): the same queries for a list of
 * players, then the same adapters per player, so a coach and a player always see the same comparison.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { batteryMetricMean, BATTERY_CODES, imtpAcceptedTrialRows, isPlausibleNkg } from "@/lib/integrations/vald/battery";
import { IMTP_SHORT_CODES, imtpShortFromRows } from "@/lib/micropulse/strengthProgramming/imtpShortTime";
import { aggregateTrialsByTest, type TrialMetricRow } from "@/lib/micropulse/vald/trialAggregate";
import { resolveBenchmarkPop } from "@/lib/micropulse/vald/benchmarks";
import { isHipForceFrameTest } from "@/lib/micropulse/vald/groinStrength";
import { fetchHipPaddles, splitHipRows } from "@/lib/micropulse/vald/hipPaddles";
import { mergeSpeedDays, LOOKBACK_DAYS, type SpeedRow } from "@/lib/micropulse/nearMaxExposure";
import { isFreeLocked } from "@/lib/micropulse/product/freeLock";
import { buildPlayerProfile, type PlayerProfile, type ProfileMetricInput } from "./buildPlayerProfile";
import type { HipPaddles } from "@/lib/micropulse/vald/hipPaddles";
import { cmjMetrics, enduranceMetrics, imtpMetric, limbMetrics, sprintMetrics, topSpeedMetric, type CmjTest, type FitnessRow, type ImtpTest, type LimbTest } from "./adapters";

/** GPS feeds that carry a real top speed (same list as the top-speed reminder). */
const GPS_SOURCES = ["catapult", "manual", "titan", "kinexon", "wimu"];

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

type ImtpRow = { raw_test_id: string; test_timestamp: string; trial_number: number | null; metric_code: string; limb: string; value: number | null };
type Row = Record<string, unknown>;
type TestRows = { fitness: FitnessRow[]; cmj: Row[]; imtp: ImtpRow[]; nordic: Row[]; ff: Row[] };

const emptyRows = (): TestRows => ({ fitness: [], cmj: [], imtp: [], nordic: [], ff: [] });

/** Every dated test of these players (all history, paged past the 1000-row cap), grouped by player. */
async function fetchTestRows(sb: SupabaseClient, playerIds: string[]): Promise<{ byPlayer: Map<string, TestRows>; paddles: Map<string, HipPaddles> }> {
  const byPlayer = new Map<string, TestRows>(playerIds.map((id) => [id, emptyRows()]));
  if (!playerIds.length) return { byPlayer, paddles: new Map() };
  const [fitness, cmj, imtp, nordic, ff] = await Promise.all([
    fetchAllPages<Row>((a, b) => sb.from("player_fitness_test")
      .select("id, player_id, test_date, test_type, result_value, source, mas_kmh, split_10m_s")
      .in("player_id", playerIds).order("id").range(a, b)),
    fetchAllPages<Row>((a, b) => sb.from("vald_forcedecks_results")
      .select("id, microplayer_id, raw_test_id, test_timestamp, test_type, jump_height_cm, rsi_mod, peak_power_w, relative_peak_power_w_kg, is_valid")
      .in("microplayer_id", playerIds).order("id").range(a, b)),
    fetchAllPages<Row>((a, b) => sb.from("vald_test_metrics")
      .select("id, microplayer_id, raw_test_id, test_timestamp, trial_number, metric_code, limb, value")
      .in("microplayer_id", playerIds).eq("test_type", "IMTP")
      .in("metric_code", [...BATTERY_CODES.imtpPeakForce, ...BATTERY_CODES.imtpRelForcePeak, ...IMTP_SHORT_CODES])
      .order("id").range(a, b)),
    fetchAllPages<Row>((a, b) => sb.from("vald_nordbord_results")
      .select("id, microplayer_id, test_timestamp, left_peak_force_n, right_peak_force_n, is_valid")
      .in("microplayer_id", playerIds).order("id").range(a, b)),
    fetchAllPages<Row>((a, b) => sb.from("vald_forceframe_results")
      .select("id, microplayer_id, raw_test_id, test_timestamp, test_type, body_region, movement_pattern, direction, left_peak_force_n, right_peak_force_n, is_valid")
      .in("microplayer_id", playerIds).order("id").range(a, b)),
  ]);
  const put = <K extends keyof TestRows>(key: K, id: unknown, row: TestRows[K][number]) => {
    const r = byPlayer.get(String(id));
    if (r) (r[key] as Array<TestRows[K][number]>).push(row);
  };
  for (const r of fitness) put("fitness", r.player_id, r as unknown as FitnessRow);
  for (const r of cmj) put("cmj", r.microplayer_id, r);
  for (const r of imtp) put("imtp", r.microplayer_id, r as unknown as ImtpRow);
  for (const r of nordic) put("nordic", r.microplayer_id, r);
  for (const r of ff) put("ff", r.microplayer_id, r);
  for (const r of byPlayer.values()) r.fitness.sort((x, y) => String(y.test_date).localeCompare(String(x.test_date)));
  // Groin = hip adduction. The API's Hip AD/AB row holds one pad set only, so split it from the raw pads first.
  const hipIds = ff.filter((r) => r.is_valid !== false && isHipForceFrameTest(r) && !r.direction).map((r) => r.raw_test_id as string | null);
  return { byPlayer, paddles: await fetchHipPaddles(sb, hipIds) };
}

/** One player's dated tests → the My profile metric inputs (no GPS top speed: that is not a test). */
function testMetricsFromRows(rows: TestRows, pop: ReturnType<typeof resolveBenchmarkPop>, paddles: Map<string, HipPaddles>): ProfileMetricInput[] {
  // CMJ: mean of each test's valid jumps.
  const cmjRows = rows.cmj.filter((r) => r.is_valid !== false && (r.test_type == null || /cmj/i.test(String(r.test_type))));
  const trials: TrialMetricRow[] = cmjRows.map((r) => ({
    rawTestId: (r.raw_test_id as string) ?? null,
    testTimestamp: (r.test_timestamp as string) ?? "",
    metrics: { jumpHeightCm: num(r.jump_height_cm), rsiMod: num(r.rsi_mod), relPeakPowerWkg: num(r.relative_peak_power_w_kg), peakPowerW: num(r.peak_power_w) },
  }));
  const cmjTests: CmjTest[] = aggregateTrialsByTest(trials, ["jumpHeightCm", "rsiMod", "relPeakPowerWkg", "peakPowerW"])
    .filter((a) => a.testTimestamp)
    .map((a) => ({ date: a.testTimestamp.slice(0, 10), jumpHeightCm: a.metrics.jumpHeightCm, rsiMod: a.metrics.rsiMod, relPeakPowerWkg: a.metrics.relPeakPowerWkg, peakPowerW: a.metrics.peakPowerW }));

  // IMTP: per test, failed pulls out, then the trial mean.
  const imtpByTest = new Map<string, ImtpRow[]>();
  for (const r of rows.imtp) {
    const list = imtpByTest.get(r.raw_test_id) ?? [];
    list.push(r);
    imtpByTest.set(r.raw_test_id, list);
  }
  const imtpTests: ImtpTest[] = [...imtpByTest.values()].map((rowsIn) => {
    const accepted = imtpAcceptedTrialRows(rowsIn);
    const rel = batteryMetricMean(accepted, BATTERY_CODES.imtpRelForcePeak, "Trial") ?? batteryMetricMean(accepted, BATTERY_CODES.imtpRelForcePeak, "Both");
    const peak = batteryMetricMean(accepted, BATTERY_CODES.imtpPeakForce, "Trial") ?? batteryMetricMean(accepted, BATTERY_CODES.imtpPeakForce, "Both");
    return { date: (rowsIn[0]?.test_timestamp ?? "").slice(0, 10), relPeakForceNkg: isPlausibleNkg(rel) ? Number(rel.toFixed(1)) : null, peakForceN: peak, short: imtpShortFromRows(accepted) };
  }).filter((x) => x.date);

  const nordic: LimbTest[] = rows.nordic
    .filter((r) => r.is_valid !== false && r.test_timestamp)
    .map((r) => ({ date: String(r.test_timestamp).slice(0, 10), leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));

  const ffRows = rows.ff.filter((r) => r.is_valid !== false);
  const groin: LimbTest[] = splitHipRows(ffRows, paddles, isHipForceFrameTest)
    .filter((r) => isHipForceFrameTest(r) && /squeeze|adduct/i.test(String(r.direction ?? "")) && r.test_timestamp)
    .map((r) => ({ date: String(r.test_timestamp).slice(0, 10), leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));

  return [
    ...sprintMetrics(rows.fitness, pop),
    ...cmjMetrics(cmjTests, pop),
    ...(() => { const m = imtpMetric(imtpTests, pop); return m ? [m] : []; })(),
    ...limbMetrics(nordic, groin, pop),
    ...enduranceMetrics(rows.fitness),
  ];
}

export async function loadPlayerProfile(sb: SupabaseClient, playerId: string, todayIso: string): Promise<PlayerProfile> {
  const { data: player } = await sb.from("players").select("team_id").eq("id", playerId).maybeSingle();
  const teamId = (player as { team_id?: string | null } | null)?.team_id ?? null;
  const { data: team } = teamId
    ? await sb.from("teams").select("gender, sport, plan_tier, team_type").eq("id", teamId).maybeSingle()
    : { data: null };
  const t = team as { gender?: string | null; sport?: string | null; plan_tier?: string | null; team_type?: string | null } | null;
  const pop = resolveBenchmarkPop(t?.gender, t?.sport);
  const plan = String(t?.plan_tier ?? "").toUpperCase();
  // GPS data is a paid feature: a FREE club's player sees their tests, not GPS top speed (same rule as near-max).
  const gpsAllowed = !!t && !isFreeLocked(plan === "ELITE" ? "ELITE" : plan === "PRO" ? "PRO" : "FREE", t.team_type ?? null);

  const fromIso = new Date(Date.parse(`${todayIso}T00:00:00Z`) - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);

  const [{ byPlayer, paddles }, speedRows] = await Promise.all([
    fetchTestRows(sb, [playerId]),
    gpsAllowed
      ? fetchAllPages<Record<string, unknown>>((a, b) =>
          sb.from("player_external_load_daily")
            .select("date, max_velocity, max_vel, player_load, total_distance")
            .eq("player_id", playerId).in("source", GPS_SOURCES)
            .gte("date", fromIso).lte("date", todayIso)
            .order("date", { ascending: true }).order("player_id").order("source").range(a, b))
      : Promise.resolve([] as Record<string, unknown>[]),
  ]);
  const rows = byPlayer.get(playerId) ?? emptyRows();

  const speedDays = mergeSpeedDays((speedRows as Record<string, unknown>[]).map((r): SpeedRow => ({
    date: String(r.date ?? "").slice(0, 10),
    maxVelocity: num(r.max_velocity), maxVel: num(r.max_vel),
    playerLoad: num(r.player_load), totalDistance: num(r.total_distance),
  })));
  const sprintMax = rows.fitness.find((r) => r.test_type === "sprint_max" && num(r.result_value) != null)?.result_value ?? null;
  const top = gpsAllowed ? topSpeedMetric(speedDays, todayIso, sprintMax) : null;

  const tests = testMetricsFromRows(rows, pop, paddles);
  // Same card order as before: sprints, top speed, then the rest.
  const sprintKeys = new Set(sprintMetrics(rows.fitness, pop).map((m) => m.key));
  const metrics: ProfileMetricInput[] = [
    ...tests.filter((m) => sprintKeys.has(m.key)),
    ...(top ? [top] : []),
    ...tests.filter((m) => !sprintKeys.has(m.key)),
  ];
  return buildPlayerProfile(metrics, todayIso, { gpsCardKeys: ["top_speed"] });
}

/** Every active player's dated tests as My profile metric inputs, for the coach's Retests page. One set of queries for
 *  the whole team (never one request per player). */
export async function loadTeamTestMetrics(sb: SupabaseClient, teamId: string): Promise<{
  players: Array<{ id: string; name: string; metrics: ProfileMetricInput[] }>;
}> {
  const [{ data: team }, { data: roster }] = await Promise.all([
    sb.from("teams").select("gender, sport").eq("id", teamId).maybeSingle(),
    sb.from("players").select("id, full_name").eq("team_id", teamId).neq("is_active", false),
  ]);
  const t = team as { gender?: string | null; sport?: string | null } | null;
  const pop = resolveBenchmarkPop(t?.gender, t?.sport);
  const list = ((roster ?? []) as Array<{ id: string; full_name: string | null }>);
  const { byPlayer, paddles } = await fetchTestRows(sb, list.map((p) => p.id));
  return {
    players: list.map((p) => ({
      id: p.id,
      name: p.full_name ?? "",
      metrics: testMetricsFromRows(byPlayer.get(p.id) ?? emptyRows(), pop, paddles),
    })),
  };
}
