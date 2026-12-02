/**
 * Reads one session's drills for the Post-Training report: the team's per-player Catapult period rows
 * (player_drill_load), the drills they are tied to, the built session's plan (same pick as the actuals sync:
 * published first, else the most recently updated) and the players. Every query is scoped to the coach's team.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import type { SessionEnough } from "@/lib/micropulse/sessionEnough";
import { buildDrillReport, type DrillLoadRow, type DrillReport, type LibDrill, type PlanItem, type ReportPlayer } from "./index";

const ROW_COLS = "player_id, period_norm, period_name, period_order, drill_id, drill_code, bout_no, matched_by, duration_min, player_load, distance_m, vel_b5, vel_b6, max_velocity, ima_accel, ima_decel, ima_cod_total, long_runs";
const DRILL_COLS = "id, drill_name, drill_code, player_load, duration_min, rest_between_reps_s, field_length_m, field_width_m, outfield_players, neutrals, total_players, area_per_player_m2";

export async function loadDrillReport(sb: SupabaseClient, teamId: string, date: string, enough?: SessionEnough | null): Promise<DrillReport> {
  const rows = await fetchAllPages<DrillLoadRow>((from, to) =>
    sb.from("player_drill_load").select(ROW_COLS)
      .eq("team_id", teamId).eq("session_date", date)
      .order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
      .range(from, to) as unknown as PromiseLike<{ data: DrillLoadRow[] | null; error: { message: string } | null }>,
  );

  const { data: sessions } = await sb
    .from("saved_sessions")
    .select("id, items")
    .eq("team_id", teamId)
    .eq("session_date", date)
    .is("deleted_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(1);
  const items = ((sessions?.[0] as { items?: unknown } | undefined)?.items ?? null) as Array<Record<string, unknown>> | null;
  const plan: PlanItem[] | null = items
    ? items.filter((it) => typeof it.drill_id === "string" && it.drill_id).map((it) => ({
        drill_id: String(it.drill_id), drill_name: String(it.drill_name ?? ""), sets: Number(it.sets) > 0 ? Number(it.sets) : 1,
        actual_spec: (it.actual_spec ?? null) as PlanItem["actual_spec"],
      }))
    : null;

  const drillIds = [...new Set([...rows.map((r) => r.drill_id), ...(plan ?? []).map((p) => p.drill_id)].filter((x): x is string => !!x))];
  let drills: LibDrill[] = [];
  if (drillIds.length) {
    const { data } = await sb.from("drill_library").select(DRILL_COLS).in("id", drillIds);
    drills = (data ?? []) as LibDrill[];
  }

  const playerIds = [...new Set(rows.map((r) => r.player_id))];
  let players: ReportPlayer[] = [];
  if (playerIds.length) {
    // Ids come from the team's own rows; a player who has since moved team still has a name here.
    const { data } = await sb.from("players").select("id, full_name, position").in("id", playerIds);
    players = ((data ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>).map((p) => ({ id: p.id, name: p.full_name ?? "", position: p.position }));
  }
  const { data: team } = await sb.from("teams").select("sport").eq("id", teamId).maybeSingle();

  const judged = enough && enough.state === "ok" ? enough.team.filter((t) => t.focus).map((t) => t.key) : [];
  return buildDrillReport({ sessionDate: date, rows, drills, plan, players, judged, sport: (team as { sport?: string | null } | null)?.sport ?? null });
}
