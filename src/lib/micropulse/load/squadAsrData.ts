/**
 * One read of a team's MAS runs + top speeds — the inputs to the Anaerobic Speed Reserve (ASR = MSS − MAS).
 *
 * Shared by the player's Conditioning profile (`/api/coach/load/peak-period`) and the squad table
 * (`/api/coach/load/squad-asr`) so both show the SAME numbers:
 *   - MAS runs from both stores: `player_running_test` (duration + distance) and `player_fitness_test`
 *     (every MAS run in the registry). The newest one sets MAS (see masFromRuns.ts).
 *   - MSS = a dedicated `sprint_max` fitness test when recorded, otherwise the season-best GPS max velocity
 *     (with the session count behind it, for the confidence grade).
 *
 * Server-side read only; descriptive — never the readiness colour.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { MAS_RUN_TYPES } from "./fitnessTests";
import { masRunFromFitnessTest, masRunFromRunningTest, type MasRunCandidate } from "./masFromRuns";

export type RunningTestRow = { player_id: string; test_date: string | null; duration_s: number | string | null; distance_m: number | string | null };
export type FitnessRunRow = { player_id: string; test_date: string | null; test_type: string; result_value: number | string | null };

export interface SquadMasMss {
  /** Raw rows — the profile route also turns them into Critical Speed efforts. */
  runTests: RunningTestRow[];
  fitRuns: FitnessRunRow[];
  /** Every MAS run per player (both stores, running-test store first). */
  masRunsByPlayer: Map<string, MasRunCandidate[]>;
  /** Top speed per player (km/h): sprint test when recorded, else season-best GPS max. */
  mssByPlayer: Map<string, number>;
  /** Players whose top speed is a dedicated sprint test. */
  mssFromSprintTest: Set<string>;
  /** GPS sessions with a max velocity, per player (exposure behind a GPS top speed). */
  gpsSessionsByPlayer: Map<string, number>;
}

export async function loadSquadMasMss(sb: SupabaseClient, teamId: string): Promise<SquadMasMss> {
  const [runTests, fitRuns, mvRows, sprintRows] = await Promise.all([
    fetchAllPages<RunningTestRow>((from, to) =>
      sb.from("player_running_test").select("player_id, test_date, duration_s, distance_m").eq("team_id", teamId).order("id").range(from, to)),
    fetchAllPages<FitnessRunRow>((from, to) =>
      sb.from("player_fitness_test").select("player_id, test_date, test_type, result_value").eq("team_id", teamId).in("test_type", MAS_RUN_TYPES).order("id").range(from, to)),
    fetchAllPages<{ player_id: string; max_velocity: number | null; max_vel: number | null }>((from, to) =>
      sb.from("player_external_load_daily").select("player_id, max_velocity, max_vel")
        .eq("team_id", teamId).in("source", ["catapult", "manual", "titan", "kinexon"])
        // Fixed order, or pages can repeat one row and skip another (see resolveMss).
        .order("player_id").order("date").order("source").range(from, to)),
    fetchAllPages<{ player_id: string; result_value: number | string | null }>((from, to) =>
      sb.from("player_fitness_test").select("player_id, result_value").eq("team_id", teamId).eq("test_type", "sprint_max").order("id").range(from, to)),
  ]);

  const masRunsByPlayer = new Map<string, MasRunCandidate[]>();
  const addMasRun = (pid: string, c: MasRunCandidate | null) => {
    if (!c) return;
    const arr = masRunsByPlayer.get(pid) ?? [];
    arr.push(c);
    masRunsByPlayer.set(pid, arr);
  };
  for (const r of runTests ?? []) addMasRun(r.player_id, masRunFromRunningTest(Number(r.duration_s), Number(r.distance_m), r.test_date));
  for (const r of fitRuns ?? []) addMasRun(r.player_id, masRunFromFitnessTest(r.test_type, Number(r.result_value), r.test_date));

  const mssByPlayer = new Map<string, number>();
  const gpsSessionsByPlayer = new Map<string, number>();
  for (const r of mvRows ?? []) {
    const v = Math.max(Number(r.max_velocity) || 0, Number(r.max_vel) || 0);
    if (v > 0) {
      gpsSessionsByPlayer.set(r.player_id, (gpsSessionsByPlayer.get(r.player_id) ?? 0) + 1);
      const prev = mssByPlayer.get(r.player_id);
      if (prev == null || v > prev) mssByPlayer.set(r.player_id, v);
    }
  }
  // A dedicated max-sprint test (MSS in km/h) beats an incidental GPS max → it overrides.
  const mssFromSprintTest = new Set<string>();
  for (const r of sprintRows ?? []) {
    const v = Number(r.result_value);
    if (Number.isFinite(v) && v > 0) { mssByPlayer.set(r.player_id, v); mssFromSprintTest.add(r.player_id); }
  }

  return { runTests: runTests ?? [], fitRuns: fitRuns ?? [], masRunsByPlayer, mssByPlayer, mssFromSprintTest, gpsSessionsByPlayer };
}
