/**
 * A drill against the player's own matches (2026-12-09, Helgi: "Þú gerir það sem er best fyrir kerfið"). Pure.
 *
 * Two references, because they answer different questions:
 *   1. MATCH AVERAGE per minute (whole match): what a normal match minute looks like. Any metric with a match total
 *      and match minutes (distance, high-speed, sprint, changes of direction, Player Load, FMP dynamic high).
 *   2. MATCH PEAK, duration-matched: the player's typical (median) most intense 1 / 3 / 5 minutes in his own matches
 *      (player_load_peak_period, metrics distance + player_load), against a drill set of the same length. Answers
 *      "does the drill reach the hardest phases of a game?" (Whitehead 2018: moving-average peaks are the method of
 *      choice; Delaney 2017: intensity falls as the window widens, so the window must match the drill).
 *
 * The window for a set: < 2 min → 1 min, < 4.5 min → 3 min, else 5 min. A set longer than ~7.5 min is still read
 * against the 5-min peak (the longest window we have) and flagged `longerThanWindow`: its % is conservative.
 * Read on the player's OWN matches, median of ≥ MIN_MATCHES (5), matches with ≥ MIN_MATCH_DISTANCE_M (unused subs out).
 * Descriptive context only — never the readiness colour, the load target or the daily decision.
 *
 * Why a MEDIAN of at least 5 matches (2026-12-09, Bok, Buchheit, Mikulić & Foster 2026): match running is driven by
 * tactics and context, not fitness, and varies a lot from match to match (CV 14–89% for high-speed running, 23–68%
 * for sprinting; 25% / 46% within 3-min rolling windows). One or two matches are not a reference. And the match
 * figures describe what a drill looks LIKE next to a match; they never judge fitness or whether training worked —
 * that is the job of the tests (IMTP, CMJ, MAS, sprint).
 */

export const MIN_MATCHES = 5;
export const MIN_MATCH_DISTANCE_M = 3000;
export type PeakWindow = 1 | 3 | 5;

export function windowForSet(durationMin: number): PeakWindow {
  if (durationMin < 2) return 1;
  if (durationMin < 4.5) return 3;
  return 5;
}

const median = (xs: number[]): number | null => {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** One match-day peak value (per minute) for a player, window and metric. */
export type MatchPeakRow = { date: string; windowMin: number; metric: string; value: number };

/** The player's median match peak per (metric, window), from match dates only; null where < MIN_MATCHES. */
export function matchPeakReference(rows: MatchPeakRow[], matchDates: Set<string>): Record<string, Partial<Record<PeakWindow, number>>> {
  const acc: Record<string, Partial<Record<PeakWindow, number[]>>> = {};
  for (const r of rows) {
    if (!matchDates.has(r.date) || ![1, 3, 5].includes(r.windowMin) || !(r.value > 0)) continue;
    const w = r.windowMin as PeakWindow;
    ((acc[r.metric] ??= {})[w] ??= []).push(r.value);
  }
  const out: Record<string, Partial<Record<PeakWindow, number>>> = {};
  for (const [metric, byW] of Object.entries(acc)) {
    for (const [w, vals] of Object.entries(byW)) {
      if ((vals as number[]).length < MIN_MATCHES) continue;
      (out[metric] ??= {})[Number(w) as PeakWindow] = median(vals as number[]) as number;
    }
  }
  return out;
}

export type DrillVsPeak = { pct: number; window: PeakWindow; reference: number; longerThanWindow: boolean } | null;

/** A drill set's per-minute value as % of the player's match peak for the same length. */
export function pctOfMatchPeak(perMin: number | null, durationMin: number | null, ref: Partial<Record<PeakWindow, number>> | undefined): DrillVsPeak {
  if (perMin == null || durationMin == null || !(durationMin > 0) || !ref) return null;
  const window = windowForSet(durationMin);
  const reference = ref[window];
  if (!reference || !(reference > 0)) return null;
  return { pct: Math.round((perMin / reference) * 100), window, reference, longerThanWindow: durationMin > window * 1.5 };
}

/** A drill's per-minute value as % of the match average per minute (null without a reference). */
export function pctOfMatchAverage(perMin: number | null, matchPerMin: number | null): number | null {
  if (perMin == null || matchPerMin == null || !(matchPerMin > 0)) return null;
  return Math.round((perMin / matchPerMin) * 100);
}

export const DRILL_VS_MATCH_CITATIONS = [
  "Bok D, Buchheit M, Mikulić P, Foster C. Match-running activities are inappropriate metrics to assess intervention effectiveness in team sports. Int J Sports Physiol Perform 2026 (ahead of print). doi:10.1123/ijspp.2026-0444",
  "Whitehead S, Till K, Weaving D, Jones B. The use of microtechnology to quantify the peak match demands of the football codes: a systematic review. Sports Med 2018;48:2549–2575.",
  "Delaney JA, Thornton HR, Rowell AE, et al. Modelling the decrement in running intensity within professional soccer players. Sci Med Football 2018;2(2):86–92.",
  "Riboli A, Coratella G, Rampichini S, Cé E, Esposito F. Area per player in small-sided games to replicate the external load and estimated physiological match demands in elite soccer players. PLoS One 2020;15(9):e0229194.",
];
