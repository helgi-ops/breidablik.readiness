/**
 * Unmatched Catapult periods: which periods of the last days are not tied to a drill, and how much of the
 * training time is. Goal from the drill catalogue brief: 95% of training minutes (warm-up excluded) tied to
 * a drill, so drill load can be compared across the season.
 */
import { parsePeriodCode } from "@/lib/micropulse/drillCatalogue";

export const MATCHED_TARGET_PCT = 95;

/** One player's row for one period (player_drill_load). */
export type PeriodLoadRow = {
  session_date: string;
  period_norm: string;
  period_name: string | null;
  period_order: number | null;
  drill_id: string | null;
  matched_by: string | null;
  player_id: string;
  duration_min: number | null;
};

export type PeriodSummary = {
  date: string;
  periodNorm: string;
  periodName: string;
  order: number;
  minutes: number | null;
  players: number;
  drillId: string | null;
  matchedBy: string | null;
  warmup: boolean;
  /** Code read from the period name that is not in the library (a typo or a drill not yet made). */
  unknownCode: string | null;
};

/** Warm-up: a W code, or a name that says warm-up. Not counted in the matched share. */
export function isWarmupPeriod(name: string | null | undefined): boolean {
  const s = String(name ?? "");
  if (parsePeriodCode(s)?.code.startsWith("W")) return true;
  return /\b(upphitun|warm[\s-]?up|warmup|activation|virkjun)\b/i.test(s);
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Player rows → one entry per (day, period), with the period's minutes (median across players) and
 * whether it is tied to a drill. Then the share of training minutes tied to a drill, warm-up excluded.
 */
export function summarizePeriods(rows: PeriodLoadRow[]): {
  periods: PeriodSummary[];
  kpi: { matchedMin: number; totalMin: number; pct: number | null; targetPct: number; unmatchedCount: number };
} {
  const map = new Map<string, { r: PeriodLoadRow; players: Set<string>; durs: number[]; drillId: string | null; matchedBy: string | null; order: number }>();
  for (const r of rows) {
    const key = `${r.session_date}::${r.period_norm}`;
    let g = map.get(key);
    if (!g) { g = { r, players: new Set(), durs: [], drillId: null, matchedBy: null, order: r.period_order ?? 9999 }; map.set(key, g); }
    g.players.add(r.player_id);
    if (r.duration_min != null && r.duration_min > 0) g.durs.push(r.duration_min);
    if (r.drill_id && !g.drillId) { g.drillId = r.drill_id; g.matchedBy = r.matched_by; }
    if (r.period_order != null) g.order = Math.min(g.order, r.period_order);
  }
  const periods: PeriodSummary[] = [];
  let matchedMin = 0, totalMin = 0, unmatchedCount = 0;
  for (const [, g] of map) {
    const name = g.r.period_name ?? g.r.period_norm;
    const minutes = median(g.durs);
    const warmup = isWarmupPeriod(name);
    const pc = parsePeriodCode(name);
    periods.push({
      date: g.r.session_date, periodNorm: g.r.period_norm, periodName: name, order: g.order,
      minutes: minutes != null ? Math.round(minutes * 10) / 10 : null, players: g.players.size,
      drillId: g.drillId, matchedBy: g.matchedBy, warmup,
      unknownCode: !g.drillId && pc ? pc.code : null,
    });
    if (!warmup && minutes != null) {
      totalMin += minutes;
      if (g.drillId) matchedMin += minutes;
    }
    if (!g.drillId && !warmup) unmatchedCount += 1;
  }
  periods.sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? 1 : -1));
  return {
    periods,
    kpi: {
      matchedMin: Math.round(matchedMin),
      totalMin: Math.round(totalMin),
      pct: totalMin > 0 ? Math.round((matchedMin / totalMin) * 1000) / 10 : null,
      targetPct: MATCHED_TARGET_PCT,
      unmatchedCount,
    },
  };
}
