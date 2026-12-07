import "server-only";

/**
 * My profile: load ONE player's own test results and build the page. Reads only rows keyed to this player
 * (player_id / microplayer_id) plus the team's sex + sport for the published reference groups. Never another player's
 * row, never an injury or medical table, never the readiness colour.
 *
 * The force-plate reads follow the coach side's rules (CMJ = mean of the test's valid jumps; IMTP = failed pulls under
 * 70% of the test's best left out; ForceFrame hip tests split into adduction / abduction from the raw pads, groin =
 * adduction) so both sides show the same numbers.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { batteryMetricMean, BATTERY_CODES, imtpAcceptedTrialRows } from "@/lib/integrations/vald/battery";
import { aggregateTrialsByTest, type TrialMetricRow } from "@/lib/micropulse/vald/trialAggregate";
import { resolveBenchmarkPop } from "@/lib/micropulse/vald/benchmarks";
import { isHipForceFrameTest } from "@/lib/micropulse/vald/groinStrength";
import { fetchHipPaddles, splitHipRows } from "@/lib/micropulse/vald/hipPaddles";
import { mergeSpeedDays, LOOKBACK_DAYS, type SpeedRow } from "@/lib/micropulse/nearMaxExposure";
import { isFreeLocked } from "@/lib/micropulse/product/freeLock";
import { buildPlayerProfile, type PlayerProfile, type ProfileMetricInput } from "./buildPlayerProfile";
import { cmjMetrics, enduranceMetrics, imtpMetric, limbMetrics, sprintMetrics, topSpeedMetric, type CmjTest, type FitnessRow, type ImtpTest, type LimbTest } from "./adapters";

/** GPS feeds that carry a real top speed (same list as the top-speed reminder). */
const GPS_SOURCES = ["catapult", "manual", "titan", "kinexon", "wimu"];

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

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

  const [fitness, cmjRes, imtpRes, nbRes, ffRes, speedRows] = await Promise.all([
    sb.from("player_fitness_test")
      .select("test_date, test_type, result_value, source, mas_kmh")
      .eq("player_id", playerId).order("test_date", { ascending: false }).limit(1000),
    sb.from("vald_forcedecks_results")
      .select("raw_test_id, test_timestamp, test_type, jump_height_cm, rsi_mod, relative_peak_power_w_kg, is_valid")
      .eq("microplayer_id", playerId).order("test_timestamp", { ascending: false }).limit(600),
    sb.from("vald_test_metrics")
      .select("raw_test_id, test_timestamp, trial_number, metric_code, limb, value")
      .eq("microplayer_id", playerId).eq("test_type", "IMTP")
      .in("metric_code", [...BATTERY_CODES.imtpPeakForce, ...BATTERY_CODES.imtpRelForcePeak])
      .order("test_timestamp", { ascending: false }).limit(2000),
    sb.from("vald_nordbord_results")
      .select("test_timestamp, left_peak_force_n, right_peak_force_n, is_valid")
      .eq("microplayer_id", playerId).order("test_timestamp", { ascending: false }).limit(200),
    sb.from("vald_forceframe_results")
      .select("raw_test_id, test_timestamp, test_type, body_region, movement_pattern, direction, left_peak_force_n, right_peak_force_n, is_valid")
      .eq("microplayer_id", playerId).order("test_timestamp", { ascending: false }).limit(200),
    gpsAllowed
      ? fetchAllPages<Record<string, unknown>>((a, b) =>
          sb.from("player_external_load_daily")
            .select("date, max_velocity, max_vel, player_load, total_distance")
            .eq("player_id", playerId).in("source", GPS_SOURCES)
            .gte("date", fromIso).lte("date", todayIso)
            .order("date", { ascending: true }).range(a, b))
      : Promise.resolve([] as Record<string, unknown>[]),
  ]);

  const fitnessRows = (fitness.data ?? []) as FitnessRow[];

  // CMJ: mean of each test's valid jumps.
  const cmjRows = ((cmjRes.data ?? []) as Array<Record<string, unknown>>)
    .filter((r) => r.is_valid !== false && (r.test_type == null || /cmj/i.test(String(r.test_type))));
  const trials: TrialMetricRow[] = cmjRows.map((r) => ({
    rawTestId: (r.raw_test_id as string) ?? null,
    testTimestamp: (r.test_timestamp as string) ?? "",
    metrics: { jumpHeightCm: num(r.jump_height_cm), rsiMod: num(r.rsi_mod), relPeakPowerWkg: num(r.relative_peak_power_w_kg) },
  }));
  const cmjTests: CmjTest[] = aggregateTrialsByTest(trials, ["jumpHeightCm", "rsiMod", "relPeakPowerWkg"])
    .filter((a) => a.testTimestamp)
    .map((a) => ({ date: a.testTimestamp.slice(0, 10), jumpHeightCm: a.metrics.jumpHeightCm, rsiMod: a.metrics.rsiMod, relPeakPowerWkg: a.metrics.relPeakPowerWkg }));

  // IMTP: per test, failed pulls out, then the trial mean.
  type ImtpRow = { raw_test_id: string; test_timestamp: string; trial_number: number | null; metric_code: string; limb: string; value: number | null };
  const imtpByTest = new Map<string, ImtpRow[]>();
  for (const r of (imtpRes.data ?? []) as ImtpRow[]) {
    const list = imtpByTest.get(r.raw_test_id) ?? [];
    list.push(r);
    imtpByTest.set(r.raw_test_id, list);
  }
  const imtpTests: ImtpTest[] = [...imtpByTest.values()].map((rowsIn) => {
    const rows = imtpAcceptedTrialRows(rowsIn);
    const rel = batteryMetricMean(rows, BATTERY_CODES.imtpRelForcePeak, "Trial") ?? batteryMetricMean(rows, BATTERY_CODES.imtpRelForcePeak, "Both");
    const peak = batteryMetricMean(rows, BATTERY_CODES.imtpPeakForce, "Trial") ?? batteryMetricMean(rows, BATTERY_CODES.imtpPeakForce, "Both");
    return { date: (rowsIn[0]?.test_timestamp ?? "").slice(0, 10), relPeakForceNkg: rel == null ? null : Number(rel.toFixed(1)), peakForceN: peak };
  }).filter((x) => x.date);

  const nordic: LimbTest[] = ((nbRes.data ?? []) as Array<Record<string, unknown>>)
    .filter((r) => r.is_valid !== false && r.test_timestamp)
    .map((r) => ({ date: String(r.test_timestamp).slice(0, 10), leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));

  // Groin = hip adduction. The API's Hip AD/AB row holds one pad set only, so split it from the raw pads first.
  const ffRows = ((ffRes.data ?? []) as Array<Record<string, unknown>>).filter((r) => r.is_valid !== false);
  const hipIds = ffRows.filter((r) => isHipForceFrameTest(r) && !r.direction).map((r) => r.raw_test_id as string | null);
  const ffSplit = splitHipRows(ffRows, await fetchHipPaddles(sb, hipIds), isHipForceFrameTest);
  const groin: LimbTest[] = ffSplit
    .filter((r) => isHipForceFrameTest(r) && /squeeze|adduct/i.test(String(r.direction ?? "")) && r.test_timestamp)
    .map((r) => ({ date: String(r.test_timestamp).slice(0, 10), leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));

  const speedDays = mergeSpeedDays((speedRows as Record<string, unknown>[]).map((r): SpeedRow => ({
    date: String(r.date ?? "").slice(0, 10),
    maxVelocity: num(r.max_velocity), maxVel: num(r.max_vel),
    playerLoad: num(r.player_load), totalDistance: num(r.total_distance),
  })));
  const sprintMax = fitnessRows.find((r) => r.test_type === "sprint_max" && num(r.result_value) != null)?.result_value ?? null;
  const top = gpsAllowed ? topSpeedMetric(speedDays, todayIso, sprintMax) : null;

  const metrics: ProfileMetricInput[] = [
    ...sprintMetrics(fitnessRows, pop),
    ...(top ? [top] : []),
    ...cmjMetrics(cmjTests, pop),
    ...(() => { const m = imtpMetric(imtpTests, pop); return m ? [m] : []; })(),
    ...limbMetrics(nordic, groin, pop),
    ...enduranceMetrics(fitnessRows),
  ];
  return buildPlayerProfile(metrics, todayIso, { gpsCardKeys: ["top_speed"] });
}
