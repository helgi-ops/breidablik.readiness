/**
 * One session's explosive efforts for the Post-Training report: the squad's mean per player, each player's count,
 * and how the session compares with the squad's usual training day (median of the squad means over the previous
 * 28 days, match days left out). Shown, not judged. Reads player_external_load_daily, scoped to the team.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMatchDays } from "@/lib/micropulse/strengthProgramming/cmjDoseLoader";

export type ExplosiveSession = {
  /** Squad mean per player (players with a reading). */
  mean: number | null;
  players: Array<{ playerId: string; value: number }>;
  /** Median of the squad means on the training days of the previous 28 days (null with fewer than 3 such days). */
  usual: number | null;
  /** How many training days that median stands on. */
  usualSessions: number;
  /** This session as % of the usual day (null without a usual). */
  pctOfUsual: number | null;
};

/** The "usual" needs at least this many earlier training days with the count. */
export const MIN_USUAL_SESSIONS = 3;

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);

export async function loadExplosiveSession(sb: SupabaseClient, teamId: string, date: string, playerIds: string[]): Promise<ExplosiveSession | null> {
  if (!playerIds.length) return null;
  const from = new Date(`${date}T00:00:00Z`); from.setUTCDate(from.getUTCDate() - 28);
  const fromIso = from.toISOString().slice(0, 10);
  const [{ data }, matchDays] = await Promise.all([
    sb.from("player_external_load_daily").select("player_id, date, explosive_efforts")
      .eq("team_id", teamId).in("player_id", playerIds).gte("date", fromIso).lte("date", date)
      .not("explosive_efforts", "is", null),
    loadMatchDays(sb, teamId, fromIso, date).catch(() => [] as string[]),
  ]);
  const rows = (data ?? []) as Array<{ player_id: string; date: string; explosive_efforts: number | string | null }>;
  const byDate = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const v = Number(r.explosive_efforts);
    if (!Number.isFinite(v)) continue;
    const m = byDate.get(r.date) ?? new Map<string, number>();
    m.set(r.player_id, (m.get(r.player_id) ?? 0) + v);
    byDate.set(r.date, m);
  }
  const today = byDate.get(date);
  if (!today || !today.size) return null;
  const meanOf = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0) / m.size;
  const match = new Set(matchDays);
  const earlier = [...byDate.entries()].filter(([d, m]) => d < date && !match.has(d) && m.size >= 3).map(([, m]) => meanOf(m));
  const usual = earlier.length >= MIN_USUAL_SESSIONS ? median(earlier) : null;
  const mean = meanOf(today);
  return {
    mean: r1(mean),
    players: [...today.entries()].map(([playerId, value]) => ({ playerId, value })),
    usual: r1(usual),
    usualSessions: earlier.length,
    pctOfUsual: usual != null && usual > 0 ? Math.round((mean / usual) * 100) : null,
  };
}
