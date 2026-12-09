/**
 * One session's explosive efforts for the Post-Training report: the squad's mean per player, each player's count,
 * and how the session compares with the squad's usual training day (median of the squad means over the previous
 * 28 days, match days left out). Shown, not judged. Reads player_external_load_daily, scoped to the team.
 * The count is Explosive Efforts B2-B3 (OpenField's chart), split by band — see `explosiveFromRow`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMatchDays } from "@/lib/micropulse/strengthProgramming/cmjDoseLoader";
import { EXPLOSIVE_DAY_COLS, explosiveFromRow, type ExplosiveSourceRow } from "./acwr";

export type ExplosiveSession = {
  /** Squad mean per player (players with a reading). */
  mean: number | null;
  players: Array<{ playerId: string; value: number; b2: number | null; b3: number | null; perMin: number | null }>;
  /** Squad mean per band and Catapult's B2-B3 per minute (null when the day lacks them). */
  b2: number | null;
  b3: number | null;
  perMin: number | null;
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
    sb.from("player_external_load_daily").select(`player_id, date, explosive_efforts_b2_b3_per_min, ${EXPLOSIVE_DAY_COLS}`)
      .eq("team_id", teamId).in("player_id", playerIds).gte("date", fromIso).lte("date", date),
    loadMatchDays(sb, teamId, fromIso, date).catch(() => [] as string[]),
  ]);
  const rows = (data ?? []) as unknown as Array<{ player_id: string; date: string; explosive_efforts_b2_b3_per_min?: number | string | null } & ExplosiveSourceRow>;
  const byDate = new Map<string, Map<string, number>>();
  const split = new Map<string, { b2: number | null; b3: number | null; perMin: number | null }>();
  for (const r of rows) {
    const e = explosiveFromRow(r);
    if (e == null) continue;
    const m = byDate.get(r.date) ?? new Map<string, number>();
    m.set(r.player_id, (m.get(r.player_id) ?? 0) + e.value);
    byDate.set(r.date, m);
    if (r.date === date) {
      const prev = split.get(r.player_id);
      const pm = r.explosive_efforts_b2_b3_per_min == null ? null : Number(r.explosive_efforts_b2_b3_per_min);
      const add = (a: number | null | undefined, b: number | null) => (a == null ? b : b == null ? a : a + b);
      split.set(r.player_id, { b2: add(prev?.b2, e.b2), b3: add(prev?.b3, e.b3), perMin: prev?.perMin ?? (pm != null && Number.isFinite(pm) ? pm : null) });
    }
  }
  const today = byDate.get(date);
  if (!today || !today.size) return null;
  const meanOf = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0) / m.size;
  const match = new Set(matchDays);
  const earlier = [...byDate.entries()].filter(([d, m]) => d < date && !match.has(d) && m.size >= 3).map(([, m]) => meanOf(m));
  const usual = earlier.length >= MIN_USUAL_SESSIONS ? median(earlier) : null;
  const mean = meanOf(today);
  const sMean = (k: "b2" | "b3" | "perMin") => { const v = [...split.values()].map((x) => x[k]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const pm = sMean("perMin");
  return {
    mean: r1(mean),
    players: [...today.entries()].map(([playerId, value]) => ({ playerId, value, b2: split.get(playerId)?.b2 ?? null, b3: split.get(playerId)?.b3 ?? null, perMin: split.get(playerId)?.perMin ?? null })),
    b2: r1(sMean("b2")), b3: r1(sMean("b3")), perMin: pm == null ? null : Math.round(pm * 100) / 100,
    usual: r1(usual),
    usualSessions: earlier.length,
    pctOfUsual: usual != null && usual > 0 ? Math.round((mean / usual) * 100) : null,
  };
}
