/**
 * Half-period rows for one team, from `player_drill_load` — the read behind the Match Intensity
 * (halves) surface and Total Player Analysis's "holds up over a match". One loader, so both
 * surfaces read the same rows. Paged past the 1000-row cap.
 *
 * Only half periods (all three naming families), team-scoped through the player. "h%" covers both
 * hálfleikur/halfleikur; `classifyHalf` is the source of truth for the split.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { classifyHalf, type HalfPeriodRow } from "./index";

type DbRow = {
  player_id: string;
  session_date: string;
  saved_session_id: string | null;
  period_name: string | null;
  duration_min: number | null;
  high_ima: number | null;
  ima_accel: number | null;
  ima_decel: number | null;
  ima_cod_total: number | null;
  hir_total: number | null;
  player_load_per_min: number | null;
  distance_m: number | null;
  vel_b5: number | null;
  vel_b6: number | null;
  max_velocity: number | null;
  players: { full_name: string | null; position: string | null } | { full_name: string | null; position: string | null }[] | null;
};

export async function loadHalfPeriodRows(sb: SupabaseClient, teamId: string, startIso: string): Promise<HalfPeriodRow[]> {
  const data = await fetchAllPages<DbRow>((from, to) => sb
    .from("player_drill_load")
    .select(
      "player_id, session_date, saved_session_id, period_name, duration_min, high_ima, " +
        "ima_accel, ima_decel, ima_cod_total, hir_total, player_load_per_min, " +
        "distance_m, vel_b5, vel_b6, max_velocity, " +
        "players!inner(full_name, position, team_id)",
    )
    .eq("players.team_id", teamId)
    .gte("session_date", startIso)
    .or(
      "period_name.ilike.fyrri h%,period_name.ilike.seinni h%," +
        "period_name.ilike.1st h%,period_name.ilike.2nd h%," +
        "period_name.ilike.first h%,period_name.ilike.second h%",
    )
    // No id column: player + date + period is the stable page order (one half-period per player per match day).
    .order("player_id").order("session_date").order("period_name")
    .order("period_norm").order("source").range(from, to) as unknown as PromiseLike<{ data: DbRow[] | null; error: { message: string } | null }>);

  const rows: HalfPeriodRow[] = [];
  for (const r of data) {
    const half = classifyHalf(r.period_name);
    if (half == null) continue;
    if (!r.session_date) continue; // the match key is player + date
    const p = Array.isArray(r.players) ? r.players[0] : r.players;
    rows.push({
      playerId: r.player_id,
      playerName: (p?.full_name ?? "—").trim(),
      position: p?.position ?? null,
      savedSessionId: r.saved_session_id, // usually null; kept for reference only
      sessionDate: r.session_date,
      half,
      durationMin: Number(r.duration_min ?? 0) || 0,
      highIma: Number(r.high_ima ?? 0) || 0,
      imaAccel: Number(r.ima_accel ?? 0) || 0,
      imaDecel: Number(r.ima_decel ?? 0) || 0,
      imaCodTotal: Number(r.ima_cod_total ?? 0) || 0,
      hirTotal: r.hir_total != null ? Number(r.hir_total) : null,
      playerLoadPerMin: r.player_load_per_min != null ? Number(r.player_load_per_min) : null,
      distanceM: r.distance_m != null ? Number(r.distance_m) : null,
      velB5: r.vel_b5 != null ? Number(r.vel_b5) : null,
      velB6: r.vel_b6 != null ? Number(r.vel_b6) : null,
      maxVelocity: r.max_velocity != null ? Number(r.max_velocity) : null,
    });
  }
  return rows;
}
