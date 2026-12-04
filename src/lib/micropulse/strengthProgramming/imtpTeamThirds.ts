/**
 * IMTP reads against the TEAM, not fixed numbers (2026-12-04, the coach's call: "þriðjungar liðsins"). Pure.
 *
 * Two deficit-ledger rows used fixed, uncited floors. On 4 Dec 2026 they caught 9 (RFD) and 6 (N/kg) of
 * Breiðablik's 16 fresh pull tests. Now a player fires only in the LOWEST third of the team's own value:
 *   • RFD 0–100 ms (was < 3,500 N/s)  → the "reactive_strength" row → "plyometric" emphasis (a lateral bound on
 *     MD-4 / MD-3, adaptationRules `LEDGER_EMPHASIS_EX`). Reference values: Beckham 2013; Comfort 2019, as context.
 *   • Peak force per kg (was < 28 N/kg) → the "force_deficit" row → "max_strength" emphasis. The same team cut-off
 *     as the player's goal suggestion (goalSuggestion `squadImtpThreshold`), so the gym goal and the session agree.
 * The thirds are MicroPulse's rule, cut the same way as the DSI thirds (pull tests ≤ 12 months, at least 4 players,
 * strictly below the cut-off). The actions are unchanged and only act while the pull test is ≤ 8 weeks old (the
 * ledger's own IMTP window).
 */

import type { DsiCoverageInput } from "./deriveDsi";
import { DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD, dsiThirdCutoffs } from "./dsiRule";

export const RFD_TEAM_RULE = "IMTP_RFD_LOWEST_THIRD";
export const REL_FORCE_TEAM_RULE = "IMTP_NKG_LOWEST_THIRD";
/** The deficit ledger reads IMTP tests from the last 8 weeks (imtpSignals LOOKBACK). */
export const RFD_RULE_MAX_TEST_AGE_DAYS = 56;
export const IMTP_RULE_MAX_TEST_AGE_DAYS = RFD_RULE_MAX_TEST_AGE_DAYS;

const ageDays = (d: string, today: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;

type Key = "imtpRfd100Ns" | "imtpRelNkg";
export type TeamCut = { lower: number; n: number };
export type LowThirdRead = {
  value: number;
  lower: number;
  n: number;
  testDate: string;
  /** The pull test is recent enough (≤ 8 weeks) for the session to act on it. */
  inSession: boolean;
};

/** Raw (unrounded) lowest-third cut-off of one IMTP value across the team's pull tests ≤ 12 months, or null under 4. */
function rawCut(team: Map<string, DsiCoverageInput>, key: Key, todayIso: string): TeamCut | null {
  const vals: number[] = [];
  for (const v of team.values()) {
    const x = v[key];
    if (typeof x !== "number" || !Number.isFinite(x) || !(x > 0) || !v.imtpTestDate) continue;
    if (ageDays(v.imtpTestDate, todayIso) > DSI_MAX_TEST_AGE_DAYS) continue;
    vals.push(x);
  }
  if (vals.length < DSI_MIN_SQUAD) return null;
  const cut = dsiThirdCutoffs(vals);
  return cut ? { lower: cut.lower, n: vals.length } : null;
}

function lowThird(playerId: string, team: Map<string, DsiCoverageInput>, key: Key, todayIso: string, digits: number): LowThirdRead | null {
  const me = team.get(playerId);
  const cut = rawCut(team, key, todayIso);
  const x = me?.[key];
  if (!me || !cut || typeof x !== "number" || !me.imtpTestDate) return null;
  const age = ageDays(me.imtpTestDate, todayIso);
  if (age > DSI_MAX_TEST_AGE_DAYS || !(x < cut.lower)) return null;
  const f = 10 ** digits;
  return { value: Math.round(x * f) / f, lower: Math.round(cut.lower * f) / f, n: cut.n, testDate: me.imtpTestDate, inSession: age <= IMTP_RULE_MAX_TEST_AGE_DAYS };
}

/** The team's RFD 0–100 ms cut-off for the lowest third (N/s, rounded), or null under 4 tested players. */
export function rfdTeamCutoff(team: Map<string, DsiCoverageInput>, todayIso: string): TeamCut | null {
  const c = rawCut(team, "imtpRfd100Ns", todayIso);
  return c ? { lower: Math.round(c.lower), n: c.n } : null;
}
/** The player's read when their RFD 0–100 ms is in the team's lowest third (strictly below the cut-off), else null. */
export function rfdLowThirdFor(playerId: string, team: Map<string, DsiCoverageInput>, todayIso: string): LowThirdRead | null {
  return lowThird(playerId, team, "imtpRfd100Ns", todayIso, 0);
}

/** The team's pull-per-kg cut-off for the lowest third (N/kg, unrounded — compare against this), or null under 4. */
export function relForceTeamCutoff(team: Map<string, DsiCoverageInput>, todayIso: string): TeamCut | null {
  return rawCut(team, "imtpRelNkg", todayIso);
}
/** The player's read when their pull per kg is in the team's lowest third (strictly below the cut-off), else null. */
export function relForceLowThirdFor(playerId: string, team: Map<string, DsiCoverageInput>, todayIso: string): LowThirdRead | null {
  return lowThird(playerId, team, "imtpRelNkg", todayIso, 1);
}
