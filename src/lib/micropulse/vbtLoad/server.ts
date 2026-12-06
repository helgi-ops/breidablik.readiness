/**
 * Server reads for the suggested weight from bar speed (loadFromSpeed.ts): the measured sets of one team's players in
 * the lifts it covers — GymAware sync plus hand-entered speeds (`player_strength_set_log.mean_velocity`), the same two
 * sources as fetchVbtSets. Always scoped to the given player ids (one team's roster).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { liftIdForSourceName, VBT_LOAD_LIFTS, type SpeedSet } from "./loadFromSpeed";

const PAGE = 1000;
const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

async function pageAll<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await q(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Sets per library lift id for these players (one team's roster). */
export async function loadTeamSpeedSets(sb: SupabaseClient, playerIds: string[]): Promise<Map<string, SpeedSet[]>> {
  const byLift = new Map<string, SpeedSet[]>();
  if (!playerIds.length) return byLift;
  const names = Object.values(VBT_LOAD_LIFTS).flatMap((l) => l.sourceNames);
  type G = { player_id: string; session_date: string; exercise_name: string | null; load_kg: unknown; mean_velocity: unknown };
  type M = { player_id: string; session_date: string; exercise_name: string | null; weight_kg: unknown; mean_velocity: unknown; is_warmup: boolean | null };
  const [g, m] = await Promise.all([
    pageAll<G>((a, b) => sb.from("gymaware_vbt_sessions").select("player_id, session_date, exercise_name, load_kg, mean_velocity")
      .in("player_id", playerIds).in("exercise_name", names).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
    pageAll<M>((a, b) => sb.from("player_strength_set_log").select("player_id, session_date, exercise_name, weight_kg, mean_velocity, is_warmup")
      .in("player_id", playerIds).in("exercise_name", names).not("mean_velocity", "is", null).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
  ]);
  const push = (id: string | null, s: SpeedSet) => { if (id) byLift.set(id, [...(byLift.get(id) ?? []), s]); };
  for (const r of g) {
    const loadKg = n(r.load_kg), meanV = n(r.mean_velocity);
    if (loadKg != null && meanV != null) push(liftIdForSourceName(r.exercise_name), { playerId: r.player_id, date: String(r.session_date).slice(0, 10), loadKg, meanV });
  }
  for (const r of m) {
    if (r.is_warmup) continue;
    const loadKg = n(r.weight_kg), meanV = n(r.mean_velocity);
    if (loadKg != null && meanV != null) push(liftIdForSourceName(r.exercise_name), { playerId: r.player_id, date: String(r.session_date).slice(0, 10), loadKg, meanV });
  }
  return byLift;
}
