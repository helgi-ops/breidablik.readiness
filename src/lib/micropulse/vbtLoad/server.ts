/**
 * Server reads for the suggested weight from bar speed (loadFromSpeed.ts): the measured sets of one team's players in
 * the lifts it covers — GymAware sync plus hand-entered speeds (`player_strength_set_log.mean_velocity`), the same two
 * sources as fetchVbtSets. Always scoped to the given player ids (one team's roster). Hand-logged sets from the player's
 * "Byrja æfingu" log carry the library id as `exercise_id` (ex_trap_bar_dl / ex_bulgarian_ss), older rows only the name.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { liftIdForSourceName, VBT_LOAD_LIFTS, type LiftedSet, type SpeedSet } from "./loadFromSpeed";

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

/** One player's own logged working sets per lift — weight only, with or without a speed (for "last time"). */
export async function loadOwnLoggedSets(sb: SupabaseClient, playerId: string): Promise<Map<string, LiftedSet[]>> {
  const out = new Map<string, LiftedSet[]>();
  const names = Object.values(VBT_LOAD_LIFTS).flatMap((l) => l.sourceNames);
  const liftIds = Object.keys(VBT_LOAD_LIFTS);
  type R = { session_date: string; exercise_id: string | null; exercise_name: string | null; weight_kg: unknown; is_warmup: boolean | null };
  const sel = "session_date, exercise_id, exercise_name, weight_kg, is_warmup";
  const [byName, byId] = await Promise.all([
    pageAll<R>((a, b) => sb.from("player_strength_set_log").select(sel).eq("player_id", playerId).in("exercise_name", names)
      .not("weight_kg", "is", null).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
    pageAll<R>((a, b) => sb.from("player_strength_set_log").select(sel).eq("player_id", playerId).in("exercise_id", liftIds)
      .not("weight_kg", "is", null).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
  ]);
  for (const r of [...byName.filter((x) => !liftIds.includes(x.exercise_id ?? "")), ...byId]) {
    if (r.is_warmup) continue;
    const kg = n(r.weight_kg);
    const id = r.exercise_id && liftIds.includes(r.exercise_id) ? r.exercise_id : liftIdForSourceName(r.exercise_name);
    if (id && kg != null) out.set(id, [...(out.get(id) ?? []), { date: String(r.session_date).slice(0, 10), loadKg: kg }]);
  }
  return out;
}

/** Sets per library lift id for these players (one team's roster). */
export async function loadTeamSpeedSets(sb: SupabaseClient, playerIds: string[]): Promise<Map<string, SpeedSet[]>> {
  const byLift = new Map<string, SpeedSet[]>();
  if (!playerIds.length) return byLift;
  const names = Object.values(VBT_LOAD_LIFTS).flatMap((l) => l.sourceNames);
  type G = { player_id: string; session_date: string; exercise_name: string | null; load_kg: unknown; mean_velocity: unknown };
  type M = { player_id: string; session_date: string; exercise_id: string | null; exercise_name: string | null; weight_kg: unknown; mean_velocity: unknown; is_warmup: boolean | null };
  const liftIds = Object.keys(VBT_LOAD_LIFTS);
  const mSelect = "player_id, session_date, exercise_id, exercise_name, weight_kg, mean_velocity, is_warmup";
  const [g, m, mById] = await Promise.all([
    pageAll<G>((a, b) => sb.from("gymaware_vbt_sessions").select("player_id, session_date, exercise_name, load_kg, mean_velocity")
      .in("player_id", playerIds).in("exercise_name", names).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
    pageAll<M>((a, b) => sb.from("player_strength_set_log").select(mSelect)
      .in("player_id", playerIds).in("exercise_name", names).not("mean_velocity", "is", null).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
    pageAll<M>((a, b) => sb.from("player_strength_set_log").select(mSelect)
      .in("player_id", playerIds).in("exercise_id", liftIds).not("mean_velocity", "is", null).order("session_date", { ascending: true }).order("id", { ascending: true }).range(a, b)),
  ]);
  const push = (id: string | null, s: SpeedSet) => { if (id) byLift.set(id, [...(byLift.get(id) ?? []), s]); };
  for (const r of g) {
    const loadKg = n(r.load_kg), meanV = n(r.mean_velocity);
    if (loadKg != null && meanV != null) push(liftIdForSourceName(r.exercise_name), { playerId: r.player_id, date: String(r.session_date).slice(0, 10), loadKg, meanV });
  }
  // A row found by name AND by id comes once (the by-id read wins).
  for (const r of [...m.filter((x) => !liftIds.includes(x.exercise_id ?? "")), ...mById]) {
    if (r.is_warmup) continue;
    const loadKg = n(r.weight_kg), meanV = n(r.mean_velocity);
    const id = r.exercise_id && liftIds.includes(r.exercise_id) ? r.exercise_id : liftIdForSourceName(r.exercise_name);
    if (loadKg != null && meanV != null) push(id, { playerId: r.player_id, date: String(r.session_date).slice(0, 10), loadKg, meanV });
  }
  return byLift;
}
