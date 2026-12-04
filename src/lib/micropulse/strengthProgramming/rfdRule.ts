/**
 * IMTP early RFD → the reactive / fast-force emphasis, against the TEAM (2026-12-04, the coach's call: "þriðjungar
 * liðsins"). Pure.
 *
 * Before, a fixed 3,500 N/s (RFD 0–100 ms) fired the deficit ledger's reactive-strength row — a rough default with
 * no source, which on 4 Dec 2026 caught 9 of Breiðablik's 16 fresh pull tests. Now a player fires only in the LOWEST
 * third of the team's own RFD 0–100 ms, the same way the DSI thirds are cut (dsiThirdCutoffs; pull tests ≤ 12 months,
 * at least 4 players). The thirds are MicroPulse's rule; the RFD reference values are Beckham 2013; Comfort 2019
 * (the VALD benchmark table), shown as context. The action is unchanged: the ledger's "plyometric" emphasis
 * (a lateral bound on MD-4 / MD-3, adaptationRules `LEDGER_EMPHASIS_EX`), only while the pull test is ≤ 8 weeks old
 * (the ledger's own IMTP window).
 */

import type { DsiCoverageInput } from "./deriveDsi";
import { DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD, dsiThirdCutoffs } from "./dsiRule";

export const RFD_TEAM_RULE = "IMTP_RFD_LOWEST_THIRD";
/** The deficit ledger reads IMTP tests from the last 8 weeks (imtpSignals LOOKBACK). */
export const RFD_RULE_MAX_TEST_AGE_DAYS = 56;

const ageDays = (d: string, today: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;

/** The team's RFD 0–100 ms cut-off for the lowest third (pull tests ≤ 12 months), or null under 4 tested players. */
export function rfdTeamCutoff(team: Map<string, DsiCoverageInput>, todayIso: string): { lower: number; n: number } | null {
  const vals: number[] = [];
  for (const v of team.values()) {
    if (typeof v.imtpRfd100Ns !== "number" || !(v.imtpRfd100Ns > 0) || !v.imtpTestDate) continue;
    if (ageDays(v.imtpTestDate, todayIso) > DSI_MAX_TEST_AGE_DAYS) continue;
    vals.push(v.imtpRfd100Ns);
  }
  if (vals.length < DSI_MIN_SQUAD) return null;
  const cut = dsiThirdCutoffs(vals);
  return cut ? { lower: Math.round(cut.lower), n: vals.length } : null;
}

export type RfdLowRead = {
  value: number;
  lower: number;
  n: number;
  testDate: string;
  /** The pull test is recent enough (≤ 8 weeks) for the session to act on it. */
  inSession: boolean;
};

/** The player's read when they are in the team's lowest RFD third (strictly below the cut-off), else null. */
export function rfdLowThirdFor(playerId: string, team: Map<string, DsiCoverageInput>, todayIso: string): RfdLowRead | null {
  const me = team.get(playerId);
  const cut = rfdTeamCutoff(team, todayIso);
  if (!me || !cut || typeof me.imtpRfd100Ns !== "number" || !me.imtpTestDate) return null;
  const age = ageDays(me.imtpTestDate, todayIso);
  if (age > DSI_MAX_TEST_AGE_DAYS || !(me.imtpRfd100Ns < cut.lower)) return null;
  return { value: Math.round(me.imtpRfd100Ns), lower: cut.lower, n: cut.n, testDate: me.imtpTestDate, inSession: age <= RFD_RULE_MAX_TEST_AGE_DAYS };
}
