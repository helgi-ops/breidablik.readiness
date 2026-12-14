/**
 * Async data layer for the robustness watch (fusion #5).
 *
 * Composes the existing loaders — signalPack (the "why"), cmjFatigue (neuromuscular
 * slope + type), playerTrendForecast (trajectory) — and adds the new mechanical
 * personal-z signals (running asymmetry / footstrike / RHIE) computed from the
 * newly-mapped Catapult columns. Assembles a FOCUSED injury-risk input from the
 * same data to drive the level, then runs the pure combiner.
 *
 * Read-only; never touches the canonical verdict. The mechanical columns are null
 * until the Catapult re-sync lands the new OpenField Reporting_Parameters — the
 * contributors then simply skip and confidence stays where the core signals put it.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { computeRobustnessWatch, type RobustnessWatch } from "./index";
import { loadPlayerSignalPack } from "@/lib/micropulse/signalPack/loader";
import { ewmaAcwr } from "@/lib/micropulse/signalPack";
import { RISING_RATIO, SPIKE_RATIO } from "@/lib/micropulse/spike";
import { loadCmjFatigue, type CmjFatigueBundle } from "@/lib/micropulse/cmjFatigue/loader";
import { computePlayerTrend, type DailyZ } from "@/lib/micropulse/playerTrendForecast";
import { buildInjuryRiskDecision, type InjuryRiskInput } from "@/lib/micropulse/injuryRisk";
import type { Voice, SignalPack } from "@/lib/micropulse/signalPack";
import { codTotals, type DominantFoot } from "@/lib/micropulse/codAsymmetry";

export const LOAD_DAYS = 35;      // EWMA runway for the internal-load ACWR
export const TREND_DAYS = 14;    // z-trend window (athlete_decision_history)
const NORM_DAYS = 28;      // personal-norm window for the mechanical signals

function addISO(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00.000Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
}
const num = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);
function stdev(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = xs.reduce((s, v) => s + v, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length);
}
/** Personal z of the latest value vs its own window mean/SD (>=5 obs, real spread). */
function personalZ(vals: number[]): { z: number | null; latest: number | null } {
  if (!vals.length) return { z: null, latest: null };
  const latest = vals[vals.length - 1];
  if (vals.length < 5) return { z: null, latest };
  const m = mean(vals); const sd = stdev(vals);
  if (m == null || sd == null || sd <= 0.01) return { z: null, latest };
  return { z: Math.round(((latest - m) / sd) * 100) / 100, latest };
}

type LoadRow = {
  date: string;
  session_load?: number | null;
  decelerations: number | null;
  high_speed_distance: number | null;
  running_symmetry: number | null;
  running_deviation: number | null;
  running_imbalance: number | null;
  footstrikes: number | null;
  rhie_bouts: number | null;
  ima_cod_left_high: number | null;
  ima_cod_right_high: number | null;
};

/** Per-day "asymmetry" where HIGHER = worse, preferring imbalance > deviation > (100 - symmetry). */
function asymmetryValue(r: LoadRow): number | null {
  const imb = num(r.running_imbalance);
  if (imb != null) return imb;
  const dev = num(r.running_deviation);
  if (dev != null) return dev;
  const sym = num(r.running_symmetry);
  if (sym != null) return Math.max(0, 100 - sym); // symmetry% -> asymmetry%
  return null;
}

/**
 * Build one player's robustness watch as-of a date. Voice defaults to coach.
 */
export async function loadRobustnessWatch(
  sb: SupabaseClient,
  teamId: string,
  playerId: string,
  playerName: string,
  asOf: string,
  voice: Voice = "coach",
): Promise<RobustnessWatch> {
  const loadSince = addISO(asOf, -LOAD_DAYS);

  const trendSince = addISO(asOf, -(TREND_DAYS - 1)); // 14-day z-trend window

  const [packBundle, cmj, trendRes, loadRes, sRpeRes] = await Promise.all([
    loadPlayerSignalPack(sb, teamId, playerId, asOf, voice),
    loadCmjFatigue(sb, teamId, playerId, asOf),
    // There is no z_today column: the readiness z is stored in input_signals.readinessZ.
    sb.from("athlete_decision_history")
      .select("decision_date, z_today:input_signals->readinessZ")
      .eq("player_id", playerId)
      .gte("decision_date", trendSince)
      .lte("decision_date", asOf)
      .order("decision_date", { ascending: true }),
    sb.from("player_external_load_daily")
      .select("date, decelerations, high_speed_distance, running_symmetry, running_deviation, running_imbalance, footstrikes, rhie_bouts, ima_cod_left_high, ima_cod_right_high")
      .eq("player_id", playerId)
      .in("source", ["catapult", "manual", "titan", "kinexon"])
      .gte("date", loadSince)
      .lte("date", asOf)
      .order("date"),
    sb.from("session_rpe_entries")
      .select("session_date, session_load")
      .eq("player_id", playerId)
      .gte("session_date", loadSince)
      .lte("session_date", asOf)
      .order("session_date"),
    // wellness personal-z is already computed inside cmjFatigue; the injury
    // input's sleep/soreness z are taken from the signal pack's own reads.
  ]);

  const { data: footRow } = await sb.from("players").select("dominant_foot").eq("id", playerId).maybeSingle();

  return robustnessFromRows({
    asOf, playerId, playerName,
    pack: packBundle?.pack ?? null,
    cmj,
    trendRows: (trendRes.data ?? []) as Array<{ decision_date: string; z_today: unknown }>,
    loadRows: (loadRes.data ?? []) as Array<Record<string, unknown>>,
    sRpeRows: (sRpeRes.data ?? []) as Array<Record<string, unknown>>,
    dominantFoot: (footRow as { dominant_foot?: unknown } | null)?.dominant_foot ?? null,
  });
}

/** Everything one player's robustness watch reads, already fetched. */
export type RobustnessRows = {
  asOf: string;
  playerId: string;
  playerName: string;
  /** The player's Signal Pack (null = no pack). */
  pack: SignalPack | null;
  cmj: CmjFatigueBundle;
  /** athlete_decision_history, last 14 days, ordered by date. */
  trendRows: Array<{ decision_date: string; z_today: unknown }>;
  /** player_external_load_daily (catapult/manual/titan/kinexon), last 35 days, ordered by date. */
  loadRows: Array<Record<string, unknown>>;
  /** session_rpe_entries, last 35 days. */
  sRpeRows: Array<Record<string, unknown>>;
  dominantFoot: unknown;
};

/**
 * The pure half of `loadRobustnessWatch`. Shared with the batched team loader (teamLoad.ts), which
 * reads the whole squad once and splits the rows per player, so both give the same watch.
 */
export function robustnessFromRows(input: RobustnessRows): RobustnessWatch {
  const { asOf, playerId, playerName, cmj } = input;
  const normSince = addISO(asOf, -NORM_DAYS);
  // A day without a z (no check-in) is skipped, never counted as 0.
  const trendRows: DailyZ[] = input.trendRows
    .filter((r) => typeof r.z_today === "number" && Number.isFinite(r.z_today))
    .map((r) => ({ date: r.decision_date, z: r.z_today as number }));
  const trend = computePlayerTrend(trendRows);

  const loadRows = input.loadRows.map((r) => ({
    date: String(r.date ?? "").slice(0, 10),
    decelerations: num(r.decelerations),
    high_speed_distance: num(r.high_speed_distance),
    running_symmetry: num(r.running_symmetry),
    running_deviation: num(r.running_deviation),
    running_imbalance: num(r.running_imbalance),
    footstrikes: num(r.footstrikes),
    rhie_bouts: num(r.rhie_bouts),
    ima_cod_left_high: num(r.ima_cod_left_high),
    ima_cod_right_high: num(r.ima_cod_right_high),
  })) as LoadRow[];

  const inNorm = loadRows.filter((r) => r.date >= normSince);

  // Internal-load EWMA ACWR (0-filled daily series) for the level + hasLoadSpike.
  const sRpeByDate = new Map<string, number>();
  for (const r of input.sRpeRows) {
    const d = String(r.session_date ?? "").slice(0, 10); const v = num(r.session_load);
    if (d && v != null) sRpeByDate.set(d, (sRpeByDate.get(d) ?? 0) + v);
  }
  const loadDaily: number[] = []; let loadDays = 0;
  for (let i = LOAD_DAYS - 1; i >= 0; i--) { const d = addISO(asOf, -i); const v = sRpeByDate.get(d); loadDaily.push(v ?? 0); if (v != null) loadDays++; }
  const acwr = ewmaAcwr(loadDaily).ratio;

  // Deceleration + HSR ACWR (from the load table) for the gpsSpike context.
  const decelDaily: number[] = []; const hsrDaily: number[] = [];
  const decelBy = new Map<string, number>(); const hsrBy = new Map<string, number>();
  for (const r of loadRows) { if (r.decelerations != null) decelBy.set(r.date, r.decelerations); if (r.high_speed_distance != null) hsrBy.set(r.date, r.high_speed_distance); }
  for (let i = LOAD_DAYS - 1; i >= 0; i--) { const d = addISO(asOf, -i); decelDaily.push(decelBy.get(d) ?? 0); hsrDaily.push(hsrBy.get(d) ?? 0); }
  const decelAcwr = ewmaAcwr(decelDaily).ratio;
  const hsrAcwr = ewmaAcwr(hsrDaily).ratio;
  // One threshold set — the load-spike engine's (lib/micropulse/spike).
  const gpsSpike = (decelAcwr != null && decelAcwr >= SPIKE_RATIO) || (hsrAcwr != null && hsrAcwr >= SPIKE_RATIO);
  const hasLoadSpike = (acwr != null && acwr >= RISING_RATIO) || gpsSpike;

  // Mechanical personal-z signals (null until the re-sync lands the columns).
  const asymVals = inNorm.map(asymmetryValue).filter((v): v is number => v != null);
  const asym = personalZ(asymVals);
  const footVals = inNorm.map((r) => r.footstrikes).filter((v): v is number => v != null);
  const foot = personalZ(footVals);
  const rhieVals = inNorm.map((r) => r.rhie_bouts).filter((v): v is number => v != null);
  const rhie = personalZ(rhieVals);

  // High-intensity CoD L/R asymmetry over the last 14 days (MicroPulse's flag) — an absolute %, not a
  // personal-z. Plus the player's dominant foot for the footedness-aware contributor note (Havanecz 2026).
  const codSince = addISO(asOf, -13);
  // A day with one side missing is skipped and the % needs enough cuts (codTotals, codAsymmetry.ts).
  const codAsymmetryHighPct = codTotals(loadRows.filter((r) => r.date >= codSince)
    .map((r) => ({ left: r.ima_cod_left_high, right: r.ima_cod_right_high }))).pct;
  const dominantFoot = (["left", "right", "both"].includes(String(input.dominantFoot))
    ? (input.dominantFoot as DominantFoot)
    : null);

  // Personal sleep/soreness z for the injury input — reuse the signal pack's sleep
  // read (its cmj/sleep contributors already encode the personal-norm flag). We map
  // a flagged sleep contributor to a conservative z so the recovery rule can fire.
  const sleepSig = input.pack?.contributors.find((c) => c.key === "sleep");
  const sleepZ = sleepSig?.flagged ? -1.2 : sleepSig ? 0 : null;

  const injuryInput: InjuryRiskInput = {
    acwr: acwr ?? undefined,
    gpsSpike,
    sleepZ,
    runningAsymmetryZ: asym.z,
    footstrikesZ: foot.z,
    rhieBoutsZ: rhie.z,
    cmjSlopeZ: cmj.cmjSlopeZ,
    cmjRecoveryDeficit: cmj.cmjRecoveryDeficit,
  };
  const injury = buildInjuryRiskDecision(injuryInput);

  return computeRobustnessWatch({
    asOf,
    playerId,
    playerName,
    signalPack: input.pack ?? { contributors: [], flaggedCount: 0, citation: "" },
    injury,
    cmj: cmj.read,
    trend: trend.direction,
    mechanical: {
      runningAsymmetryZ: asym.z,
      runningAsymmetryPct: asym.latest,
      footstrikesZ: foot.z,
      rhieBoutsZ: rhie.z,
      hasLoadSpike,
      codAsymmetryHighPct,
      dominantFoot,
    },
    coverage: { loadDays, cmjTests: cmj.nTests },
  });
}
