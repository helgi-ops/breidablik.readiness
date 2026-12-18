/**
 * Reads the training week against the match (weekExposure.ts) for the week view, the last WEEKS weeks (2026-12-18).
 *
 *   - Each player-day from player_external_load_daily (one row per player-day: Catapult over a manual row), with high-
 *     speed running (speed bands 5 + 6) and hard movements (IMA medium + high, dayHardIma — as the drill types).
 *   - A day is his match when match_player_minutes has him playing that day; otherwise the day counts as training,
 *     so a top-up on match day for a player who did not play counts as training.
 *   - His match level: ownMatchRate (stimulus.ts) as known before the week, × 90.
 *   - Movement in the team's own count (movement.ts): hard IMA on Pro units, acceleration + deceleration efforts on
 *     Core / Lite units (no IMA) — training and match always in the same count (2026-12-18, roadmap item 4).
 *
 * Team-scoped reads only, only the columns needed (never the raw payload), paged with a unique order.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { DAY_IMA_COLS, dayHardIma } from "./hardIma";
import { dayEfforts, relabelMovement, teamMovementKind } from "./movement";
import { indexMatchRates, ownMatchRate } from "./stimulus";
import { loadMatchRates } from "./loader";
import { mondayOf } from "./week";
import { teamWeekExposure, type ExposureDay, type MatchPer90 } from "./weekExposure";
import { soFarRead, type WeekExposureRead } from "./weekExposureRead";
import { positionGroup } from "@/lib/micropulse/periodization";

/** Weeks read back from the current one (half a year: one in-season stretch). */
export const WEEKS = 26;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
const DAY = 86_400_000;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export async function loadWeekExposure(sb: SupabaseClient, teamId: string, opts: { today?: string; weeks?: number } = {}): Promise<WeekExposureRead[]> {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const thisWeek = mondayOf(today);
  const first = addDays(thisWeek, -7 * ((opts.weeks ?? WEEKS) - 1));

  type L = { player_id: string; date: string; source: string | null; velocity_band5_total_distance: unknown; velocity_band6_total_distance: unknown } & Record<string, unknown>;
  type M = { player_id: string; match_date: string; minutes_played: number | string | null; is_dnp: boolean | null };
  const [load, played, sched, rates, players] = await Promise.all([
    fetchAllPages<L>((f, t) =>
      sb.from("player_external_load_daily").select(`player_id, date, source, velocity_band5_total_distance, velocity_band6_total_distance, accel_decel_efforts, ${DAY_IMA_COLS}`)
        .eq("team_id", teamId).gte("date", first).lte("date", today)
        .order("date", { ascending: true }).order("player_id", { ascending: true }).order("source", { ascending: true })
        .range(f, t) as unknown as Page<L>),
    fetchAllPages<M>((f, t) =>
      sb.from("match_player_minutes").select("player_id, match_date, minutes_played, is_dnp")
        .eq("team_id", teamId).gte("match_date", first).lte("match_date", today)
        .order("match_date", { ascending: true }).order("player_id", { ascending: true })
        .range(f, t) as unknown as Page<M>),
    sb.from("match_schedule").select("match_date").eq("team_id", teamId).gte("match_date", thisWeek).lte("match_date", addDays(today, 7)),
    loadMatchRates(sb, teamId, first),
    sb.from("players").select("id, full_name, position").eq("team_id", teamId),
  ]);

  const names: Record<string, string> = {};
  // Goalkeepers are left out of the week read (2026-12-18, the coach's call): their match running is a different job,
  // so "half a match of running" is no yardstick for them. Same goalkeeper rule as the periodization hub (GK/MARK/KEEP).
  const keepers = new Set<string>();
  for (const p of (players.data ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>) {
    if (p.full_name) names[p.id] = p.full_name;
    if (positionGroup(p.position).key === 0) keepers.add(p.id);
  }

  // One row per player-day: Catapult over a manual row.
  const byDay = new Map<string, L>();
  for (const r of load) {
    const k = `${r.player_id}::${r.date}`, had = byDay.get(k);
    if (!had || (had.source !== "catapult" && r.source === "catapult")) byDay.set(k, r);
  }
  const mins = new Map<string, number>();
  for (const m of played) {
    const n = Number(m.minutes_played);
    if (!m.is_dnp && n > 0) mins.set(`${m.player_id}::${m.match_date}`, n);
  }
  // The team's movement count, from its own player-days (never the plan name).
  const kind = teamMovementKind([...byDay.values()].filter((r) => !keepers.has(r.player_id)).map((r) => ({ ima: dayHardIma(r), efforts: dayEfforts(r) })));
  const weeks = new Map<string, ExposureDay[]>();
  for (const [k, r] of byDay) {
    if (keepers.has(r.player_id)) continue;
    const b5 = num(r.velocity_band5_total_distance), b6 = num(r.velocity_band6_total_distance);
    const m = mins.get(k);
    const d: ExposureDay = { player_id: r.player_id, date: r.date, isMatch: m != null, matchMinutes: m ?? null, hsr: b5 == null && b6 == null ? null : (b5 ?? 0) + (b6 ?? 0), hardIma: kind === "ima" ? dayHardIma(r) : null };
    // Efforts come on days the speed bands did not (Lite uploads mid-2026): such a day is missing running, not a
    // session with none — so it is left out rather than read as 0 high-speed metres.
    if (kind === "efforts") { if (d.hsr == null) continue; d.hardIma = dayEfforts(r); }
    const wk = mondayOf(r.date);
    weeks.set(wk, [...(weeks.get(wk) ?? []), d]);
  }

  const idx = indexMatchRates(rates);
  const matchDays = ((sched.data ?? []) as Array<{ match_date: string }>).map((m) => m.match_date).sort();
  const playedThisWeek = matchDays.some((d) => d <= today);
  const nextMatch = matchDays.find((d) => d > today) ?? null;

  const out: WeekExposureRead[] = [];
  for (const [weekStart, days] of weeks) {
    const per90 = new Map<string, MatchPer90>();
    for (const id of new Set(days.map((d) => d.player_id))) {
      const r = ownMatchRate(idx.get(id), weekStart);
      const mv = kind === "efforts" ? r?.eff : kind === "ima" ? r?.ima : null;
      if (r) per90.set(id, { hsr90: r.hsr == null ? null : r.hsr * 90, ima90: mv == null ? null : mv * 90, matches: r.n });
    }
    const raw = teamWeekExposure(weekStart, days, per90);
    const team = { ...raw, facts: raw.facts.map((f) => relabelMovement(f, kind)) };
    const inProgress = weekStart === thisWeek && !playedThisWeek;
    if (!team.judgedCount && !inProgress) continue;
    const through = days.reduce((a, d) => (d.date > a ? d.date : a), weekStart);
    const sf = inProgress ? soFarRead(team, { through, today, nextMatch, hsr90: new Map([...per90].map(([id, r]) => [id, r.hsr90])) }) : null;
    const soFar = sf ? { ...sf, facts: sf.facts.map((f) => relabelMovement(f, kind)) } : null;
    const own: Record<string, string> = {};
    for (const p of team.players) if (names[p.player_id]) own[p.player_id] = names[p.player_id];
    out.push({ weekStart, team, soFar, names: own, movement: kind });
  }
  return out.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}
