/**
 * The braking-load read the strength session uses (2026-12-08). Pure.
 *
 * The decel burden band (McBurnie 2022) is not stored anywhere: it is worked out from the GPS day rows against the
 * player's own 28 days, the same way as the coach's GPS Load Intelligence card and the readiness read
 * (`computeCatapultExternalLoadBaseline` → `computeCatapultExternalLoadSignals`). Before this the strength snapshot
 * read a column that never existed (`player_external_load_daily.decel_burden_band`), so the band was always empty and
 * the 3-day HIGH rule (adaptationRules RULE 3) could never fire.
 *
 * - `band`: today's band; on a day with no GPS yet, the last session's with the recovery decay (as the GPS card).
 * - `highStreak`: calendar days in a row, ending today or yesterday, whose own session was HIGH. A day with no
 *   session ends the streak (a day off is recovery).
 */

import { computeCatapultExternalLoadBaseline } from "./baselines";
import { computeCatapultExternalLoadSignals } from "./signals";
import type { CatapultDailyLoadRow, DecelBurdenBand } from "./types";

/** The player's own window (calendar days), as `fetchCatapultDailyLoadRows`. */
export const DECEL_BASELINE_DAYS = 28;
/** The longest streak looked for. */
export const DECEL_STREAK_MAX_DAYS = 7;
/** Days of rows to read: the streak's days, each with its own 28-day window. */
export const DECEL_READ_DAYS = DECEL_BASELINE_DAYS + DECEL_STREAK_MAX_DAYS;

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** The band on `date`, from that date's own 28-day window only. */
export function decelBandOn(rows: CatapultDailyLoadRow[], date: string): DecelBurdenBand | null {
  const start = addDays(date, -DECEL_BASELINE_DAYS);
  const window = rows.filter((r) => r.date >= start && r.date <= date);
  if (!window.length) return null;
  return computeCatapultExternalLoadSignals(computeCatapultExternalLoadBaseline({ rows: window, date })).decelBurdenBand;
}

export function decelBurdenFromRows(rows: CatapultDailyLoadRow[], todayIso: string): { band: DecelBurdenBand | null; highStreak: number } {
  const band = decelBandOn(rows, todayIso);
  const sessions = new Set(rows.map((r) => r.date));
  let day = sessions.has(todayIso) ? todayIso : addDays(todayIso, -1);
  let highStreak = 0;
  while (highStreak < DECEL_STREAK_MAX_DAYS && sessions.has(day) && decelBandOn(rows, day) === "high") {
    highStreak += 1;
    day = addDays(day, -1);
  }
  return { band, highStreak };
}
