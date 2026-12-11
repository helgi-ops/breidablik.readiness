/**
 * Reads every drill the team has run with GPS, for the drill-against-drill table: the per-player period rows tied to
 * a drill (player_drill_load, the team's own) and those drills' library rows. Drills come by id from the team's own
 * rows, as the Post-Training report reads them, so a coach-owned drill the team ran is included.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { buildDrillIntensity, type DrillIntensity, type IntensityLib, type IntensityRow } from "./index";

/** The load columns the engine reads (no heart rate: it is not compared here). */
const ROW_COLS = "session_date, player_id, period_norm, period_name, period_order, drill_id, drill_code, bout_no, matched_by, duration_min, player_load, distance_m, vel_b5, vel_b6, max_velocity, ima_accel, ima_decel, ima_cod_total, long_runs, explosive_efforts, explosive_efforts_b2";
const DRILL_COLS = "id, drill_name, drill_code, category, drill_format, diagram_url, player_load, duration_min, rest_between_reps_s, field_length_m, field_width_m, outfield_players, neutrals, total_players, area_per_player_m2";
const ID_CHUNK = 100;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function loadDrillIntensity(sb: SupabaseClient, teamId: string): Promise<DrillIntensity> {
  const rows = await fetchAllPages<IntensityRow>((f, t) =>
    sb.from("player_drill_load").select(ROW_COLS)
      .eq("team_id", teamId).not("drill_id", "is", null)
      .order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
      .range(f, t) as unknown as Page<IntensityRow>,
  );
  const ids = [...new Set(rows.map((r) => r.drill_id).filter((x): x is string => !!x))];
  const drills: IntensityLib[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data } = await sb.from("drill_library").select(DRILL_COLS).in("id", ids.slice(i, i + ID_CHUNK)).is("deleted_at", null);
    drills.push(...((data ?? []) as IntensityLib[]));
  }
  return buildDrillIntensity({ drills, rows });
}
