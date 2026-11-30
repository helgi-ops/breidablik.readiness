/**
 * Strength-test signals for Total Player Analysis (2026-11-30) — hamstring (NordBord) and groin
 * (ForceFrame hip adduction), team-wide, reduced by the pure `reduceBilateral`.
 *
 * Analysis only: these two qualities are shown on the radar/table/PDF and never steer a plan
 * (`profileOnly` in athleteProfile). PERFORMANCE read — the medical/RTP read of the same tests
 * (asymmetry flags, return-to-play) stays in RTP; nothing here touches the readiness colour.
 *
 * Groin = the INNER pads (squeeze). The normalised ForceFrame row keeps only the stronger pad set,
 * which can be abduction, so API rows are split from the raw test (`hipPaddles`), as the RTP and
 * strength add-ons do. The squad is ranked on ONE hip angle (its most-tested pattern, e.g.
 * "Hip AD/AB - 60") because force at 45°/60°/90° is not comparable.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { fetchHipPaddles, splitHipRows, isAbductionOnlyRow, HIP_ADDUCTION } from "@/lib/micropulse/vald/hipPaddles";
import { isHipForceFrameTest } from "@/lib/micropulse/vald/groinStrength";
import { reduceBilateral, type BilateralTrial } from "./athleteSignals";
import type { AthleteSignalSet } from "./athleteProfile";
import { resolveBodyMass } from "@/lib/micropulse/load/bodyMass";

type LrRow = {
  microplayer_id: string; test_timestamp: string; left_peak_force_n: number | null; right_peak_force_n: number | null;
  is_valid: boolean | null;
};
type FfRow = LrRow & { raw_test_id: string | null; test_type: string | null; body_region: string | null; movement_pattern: string | null; direction: string | null };

const num = (v: unknown): number | null => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

export const HAMSTRING_SOURCE = "NordBord";
export const GROIN_SOURCE = "ForceFrame";

/** NordBord rows → hamstring_strength. */
export async function loadHamstringSignals(sb: SupabaseClient, teamId: string): Promise<Map<string, AthleteSignalSet>> {
  const rows = await fetchAllPages<LrRow>((from, to) => sb.from("vald_nordbord_results")
    .select("microplayer_id, test_timestamp, left_peak_force_n, right_peak_force_n, is_valid")
    .eq("team_id", teamId).order("id").range(from, to));
  const trials: BilateralTrial[] = rows.filter((r) => r.is_valid !== false && r.microplayer_id)
    .map((r) => ({ playerId: r.microplayer_id, ts: r.test_timestamp, leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));
  return reduceBilateral(trials, "hamstring_strength", HAMSTRING_SOURCE);
}

/** The squad's most-tested hip pattern (ties → alphabetical, so the pick is stable). */
export function dominantPattern(rows: Array<{ movement_pattern: string | null }>): string | null {
  const n = new Map<string, number>();
  for (const r of rows) if (r.movement_pattern) n.set(r.movement_pattern, (n.get(r.movement_pattern) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/** ForceFrame hip adduction (inner pads) → adductor_strength. */
export async function loadGroinSignals(sb: SupabaseClient, teamId: string): Promise<Map<string, AthleteSignalSet>> {
  const all = await fetchAllPages<FfRow>((from, to) => sb.from("vald_forceframe_results")
    .select("microplayer_id, test_timestamp, left_peak_force_n, right_peak_force_n, is_valid, raw_test_id, test_type, body_region, movement_pattern, direction")
    .eq("team_id", teamId).order("id").range(from, to));
  const hip = all.filter((r) => r.is_valid !== false && r.microplayer_id && isHipForceFrameTest(r) && !isAbductionOnlyRow(r));
  const pattern = dominantPattern(hip);
  const same = pattern ? hip.filter((r) => r.movement_pattern === pattern) : hip;
  const pads = await fetchHipPaddles(sb, same.filter((r) => !r.direction).map((r) => r.raw_test_id));
  const split = splitHipRows(same as unknown as Array<Record<string, unknown>>, pads, () => true) as unknown as FfRow[];
  // API rows without raw pads stay unsplit (direction empty) — their stored L/R may be abduction, so they are left out.
  const adduction = split.filter((r) => r.direction === HIP_ADDUCTION || (!!r.direction && /adduct|squeeze/i.test(r.direction)));
  const trials: BilateralTrial[] = adduction.map((r) => ({ playerId: r.microplayer_id, ts: r.test_timestamp, leftN: num(r.left_peak_force_n), rightN: num(r.right_peak_force_n) }));
  return reduceBilateral(trials, "adductor_strength", pattern ? `${GROIN_SOURCE} · ${pattern.replace(/^Hip AD\/AB\s*-\s*/i, "")}°` : GROIN_SOURCE);
}

/** Latest recorded body mass per player (coach first, then newest), for the IMTP N/kg fallback. */
export async function loadBodyMassKg(sb: SupabaseClient, teamId: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  try {
    const rows = await fetchAllPages<{ player_id: string; mass_kg: number | null; measured_on: string | null; source: string | null }>((from, to) =>
      sb.from("player_body_metrics").select("player_id, mass_kg, measured_on, source").eq("team_id", teamId).order("id").range(from, to));
    const byPlayer = new Map<string, typeof rows>();
    for (const r of rows) (byPlayer.get(r.player_id) ?? byPlayer.set(r.player_id, []).get(r.player_id)!).push(r);
    for (const [pid, rs] of byPlayer) {
      const m = resolveBodyMass(rs.map((r) => ({
        massKg: num(r.mass_kg), measuredOn: r.measured_on,
        source: r.source === "coach" || r.source === "vald" ? r.source : "import",
      })));
      if (m.massKg != null) out.set(pid, m.massKg);
    }
  } catch {
    /* no body mass → IMTP players without VALD's own N/kg are simply not ranked */
  }
  return out;
}
