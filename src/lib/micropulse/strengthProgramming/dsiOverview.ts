/**
 * The team's DSI on one page (2026-12-04, the coach's call: "would be good to see DSI on one page"). Pure.
 *
 * Reads exactly what the daily session reads — the same CMJ + IMTP trial means (loadDsiForTeam), the same freshness
 * (both tests ≤ 12 months), the same thirds and the same tier per player (dsiRule) — so the page can never show a
 * different third than the one that shaped today's heavy lift. Descriptive: it explains the rule, it changes nothing.
 */

import { buildPowerTable, type PowerTable } from "./relPower";
import type { DsiCoverageInput } from "./deriveDsi";
import { classifyValdMetric } from "@/lib/micropulse/vald/benchmarks";
import { RFD_RULE_MAX_TEST_AGE_DAYS, relForceLowThirdFor, relForceTeamCutoff, rfdLowThirdFor, rfdTeamCutoff } from "./imtpTeamThirds";
import {
  DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD, DSI_SESSION_EVIDENCE, BALLISTIC_SHIFT, MAX_STRENGTH_SHIFT, MAX_STRENGTH_TOP,
  dsiFreshRatios, dsiSessionReadFor, dsiThirdCutoffs, dsiTierFor, imtpValueThirds, type DsiSessionTier,
} from "./dsiRule";
import { strengthFirstPlan } from "./strengthFirstRule";
import { IMTP_SHORT_EVIDENCE, shortTimeReads, type ShortRead, type ShortTeam } from "./imtpShortTime";

/** What the daily session does to the heavy lift, in the session's own order (strengthFirstRule → dsiRule):
 *  pull per kg first, then the DSI third, then the fast-RFD exception. */
export type DsiHeavyLiftEffect = "lighter" | "heavier" | "unchanged" | "kept_fast_rfd" | "heavier_strength_first";

export type DsiPlayerStatus = "read" | "no_tests" | "no_imtp" | "no_cmj" | "old_test";

export type DsiOverviewPlayer = {
  playerId: string;
  name: string;
  position: string | null;
  status: DsiPlayerStatus;
  ratio: number | null;
  /** The same ratio to 3 decimals — shown only when 2 decimals would tie with a third's edge. */
  ratioFine: number | null;
  tier: DsiSessionTier | null;
  cmjPeakForceN: number | null;
  imtpPeakForceN: number | null;
  cmjTestDate: string | null;
  imtpTestDate: string | null;
  cmjTrials: number | null;
  imtpTrials: number | null;
  /** Failed pulls left out of the latest IMTP test (under 70 % of the test's best). */
  imtpTrialsLeftOut: number;
  /** IMTP rate of force development 0–50 / 0–100 / 0–200 / 0–250 ms (N/s), same test as the peak force. RFD 0–100 ms
   *  feeds the team-thirds rule (imtpTeamThirds); the rest are context. */
  imtpRfd50Ns: number | null;
  imtpRfd100Ns: number | null;
  imtpRfd200Ns: number | null;
  imtpRfd250Ns: number | null;
  /** IMTP force at 100 / 200 ms (N), same test. Context only. */
  imtpForce100N: number | null;
  imtpForce200N: number | null;
  /** Share of the pull's strength reached at 0.1 / 0.2 s, read beside pull per kg (imtpShortTime). Shown only. */
  short: ShortRead | null;
  /** The same shares for any pull test, also one older than 12 months (no team read then). Beside the force in N on the RFD card. */
  imtpShare: { pct100: number; pct200: number } | null;
  /** In the team's lowest RFD 0–100 ms third (imtpTeamThirds) → the reactive emphasis; inSession = pull test ≤ 8 weeks. */
  rfdLowThird: { inSession: boolean } | null;
  /** IMTP peak force per kg of body weight (N/kg), same test. */
  imtpRelNkg: number | null;
  /** In the team's lowest pull-per-kg third (imtpTeamThirds) → the max-strength emphasis; inSession = test ≤ 8 weeks. */
  relLowThird: { inSession: boolean } | null;
  /** Counterfactual: the ratio at which this player's heavy lift would be left unchanged (the middle third's edge). */
  middleFrom: number | null;
  /** Early RFD in the team's upper third (dsiRule): a low DSI then keeps the heavy lift unchanged. */
  fastRfd: { rfd100: number; upperCut: number; n: number } | null;
  /** What today's session really does to the heavy lift (same functions as the session). */
  heavyLift: DsiHeavyLiftEffect;
};

export type DsiOverview = {
  today: string;
  /** Enough fresh tests for the rule to run (≥ DSI_MIN_SQUAD). */
  active: boolean;
  squadN: number;
  minSquad: number;
  maxTestAgeDays: number;
  cutoffs: { lower: number; upper: number } | null;
  /** The same edges to 3 decimals (for the rare tie with a player's 2-decimal ratio). */
  cutoffsFine: { lower: number; upper: number } | null;
  counts: Record<DsiSessionTier, number> & { missing: number };
  /** Players by what the session does to the heavy lift (exceptions included). */
  effects: { lighter: number; heavier: number; unchanged: number };
  latestImtpDate: string | null;
  shifts: { ballistic: number; maxStrength: number; maxStrengthTop: number };
  evidence: string;
  /** Where the RFD reference comes from (the same source as the VALD benchmark table). */
  rfdEvidence: string;
  /** The team's lowest-third cut-off for RFD 0–100 ms (pull tests ≤ 12 months, ≥ 4 players), or null. */
  rfdCut: { lower: number; n: number } | null;
  /** The upper-third edge of the same RFD 0–100 ms pool (N/s, rounded): above it a low DSI keeps the heavy lift. */
  rfdUpper: number | null;
  /** The team's lowest-third cut-off for pull per kg (N/kg, 1 decimal), or null. */
  relCut: { lower: number; n: number } | null;
  /** How old a pull test may be for the session to act on the RFD / per-kg third (days). */
  rfdSessionMaxAgeDays: number;
  /** The team's middle for the short-time read (pull tests ≤ 12 months, ≥ 4 players), or null. */
  shortTeam: ShortTeam | null;
  shortEvidence: string;
  /** Strength and power, in total and per kg, per player (relPower). Shown only. */
  power: PowerTable;
  players: DsiOverviewPlayer[];
};

const r2 = (x: number) => Math.round(x * 100) / 100;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const age = (d: string, today: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;

const TIER_ORDER: Record<DsiSessionTier, number> = { ballistic: 0, concurrent: 1, max_strength: 2 };

export function buildDsiOverview(
  team: Map<string, DsiCoverageInput>,
  roster: Array<{ id: string; full_name: string | null; position?: string | null }>,
  todayIso: string,
): DsiOverview {
  const fresh = dsiFreshRatios(team, todayIso);
  const cut = dsiThirdCutoffs([...fresh.values()].map((x) => x.ratio));
  const counts = { ballistic: 0, concurrent: 0, max_strength: 0, missing: 0 };
  const effects = { lighter: 0, heavier: 0, unchanged: 0 };
  let latestImtpDate: string | null = null;
  const short = shortTimeReads(team, todayIso);

  const players: DsiOverviewPlayer[] = roster.map((p) => {
    const v = team.get(p.id) ?? { cmjPeakForceN: null, imtpPeakForceN: null };
    const hasCmj = typeof v.cmjPeakForceN === "number";
    const hasImtp = typeof v.imtpPeakForceN === "number" && v.imtpPeakForceN > 0;
    if (v.imtpTestDate && (!latestImtpDate || v.imtpTestDate > latestImtpDate)) latestImtpDate = v.imtpTestDate;
    const f = fresh.get(p.id);
    const status: DsiPlayerStatus = f
      ? "read"
      : !hasCmj && !hasImtp ? "no_tests"
      : !hasImtp ? "no_imtp"
      : !hasCmj ? "no_cmj"
      : "old_test";
    const rawRatio = f ? f.ratio : hasCmj && hasImtp ? v.cmjPeakForceN! / v.imtpPeakForceN! : null;
    const ratio = rawRatio == null ? null : r2(rawRatio);
    const tier = f && cut ? dsiTierFor(f.ratio, cut) : null;
    if (tier) counts[tier] += 1; else counts.missing += 1;
    const middleFrom = tier === "ballistic" && cut ? r2(cut.lower) : tier === "max_strength" && cut ? r2(cut.upper) : null;
    const rel = relForceLowThirdFor(p.id, team, todayIso);
    const sRead = dsiSessionReadFor(p.id, team, todayIso);
    const plan = strengthFirstPlan(sRead, rel?.inSession ? { nkg: rel.value, lower: rel.lower, n: rel.n, testDate: rel.testDate } : null);
    const heavyLift: DsiHeavyLiftEffect = plan === "strength_first" ? "heavier_strength_first"
      : sRead?.tier === "max_strength" ? "heavier"
      : sRead?.tier === "ballistic" ? (sRead.fastRfd ? "kept_fast_rfd" : "lighter")
      : "unchanged";
    effects[heavyLift === "lighter" ? "lighter" : heavyLift === "heavier" || heavyLift === "heavier_strength_first" ? "heavier" : "unchanged"] += 1;
    return {
      playerId: p.id,
      name: (p.full_name ?? "").trim() || "—",
      position: p.position ?? null,
      status,
      ratio,
      ratioFine: rawRatio == null ? null : r3(rawRatio),
      tier,
      cmjPeakForceN: hasCmj ? Math.round(v.cmjPeakForceN!) : null,
      imtpPeakForceN: hasImtp ? Math.round(v.imtpPeakForceN!) : null,
      cmjTestDate: v.cmjTestDate ?? null,
      imtpTestDate: v.imtpTestDate ?? null,
      cmjTrials: v.cmjTrialCount ?? null,
      imtpTrials: v.imtpTrialCount ?? null,
      imtpTrialsLeftOut: v.imtpTrialsLeftOut ?? 0,
      imtpRfd50Ns: v.imtpRfd50Ns ?? null,
      imtpRfd100Ns: v.imtpRfd100Ns ?? null,
      imtpRfd200Ns: v.imtpRfd200Ns ?? null,
      imtpRfd250Ns: v.imtpRfd250Ns ?? null,
      imtpForce100N: v.imtpForce100N ?? null,
      imtpForce200N: v.imtpForce200N ?? null,
      short: short.reads.get(p.id) ?? null,
      imtpShare: v.imtpShort ? { pct100: v.imtpShort.pct100, pct200: v.imtpShort.pct200 } : null,
      rfdLowThird: (() => { const r = rfdLowThirdFor(p.id, team, todayIso); return r ? { inSession: r.inSession } : null; })(),
      imtpRelNkg: v.imtpRelNkg ?? null,
      relLowThird: rel ? { inSession: rel.inSession } : null,
      middleFrom,
      fastRfd: sRead?.fastRfd ?? null,
      heavyLift,
    };
  });

  // Read players first, lowest ratio first (the order of the strip); then the missing ones by name.
  players.sort((a, b) => {
    if (a.tier && b.tier) return TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || (a.ratio ?? 0) - (b.ratio ?? 0);
    if (a.tier) return -1;
    if (b.tier) return 1;
    return a.name.localeCompare(b.name, "is");
  });

  return {
    today: todayIso,
    active: cut != null,
    squadN: fresh.size,
    minSquad: DSI_MIN_SQUAD,
    maxTestAgeDays: DSI_MAX_TEST_AGE_DAYS,
    cutoffs: cut ? { lower: r2(cut.lower), upper: r2(cut.upper) } : null,
    cutoffsFine: cut ? { lower: r3(cut.lower), upper: r3(cut.upper) } : null,
    counts,
    effects,
    latestImtpDate,
    shifts: { ballistic: BALLISTIC_SHIFT, maxStrength: MAX_STRENGTH_SHIFT, maxStrengthTop: MAX_STRENGTH_TOP },
    evidence: DSI_SESSION_EVIDENCE,
    rfdEvidence: classifyValdMetric("imtpRfd0100Ns", 1)?.citation ?? "",
    rfdCut: rfdTeamCutoff(team, todayIso),
    rfdUpper: (() => { const c = imtpValueThirds(team, "imtpRfd100Ns", todayIso); return c ? Math.round(c.upper) : null; })(),
    relCut: (() => { const c = relForceTeamCutoff(team, todayIso); return c ? { lower: Math.round(c.lower * 10) / 10, n: c.n } : null; })(),
    rfdSessionMaxAgeDays: RFD_RULE_MAX_TEST_AGE_DAYS,
    shortTeam: short.team,
    shortEvidence: IMTP_SHORT_EVIDENCE,
    power: buildPowerTable(team, roster, todayIso),
    players,
  };
}

/** Days since a test, for the freshness line (null when there is no test). */
export function testAgeDays(d: string | null, today: string): number | null {
  return d ? Math.max(0, Math.round(age(d, today))) : null;
}

/** One player's IMTP force-time read for Total Player Analysis: the same numbers as the DSI page + the team median of
 *  each (players whose pull test is ≤ 12 months old), and whether RFD 0–100 ms is in the team's lowest third (imtpTeamThirds —
 *  the one value a session rule reads). Null without a pull test. */
export type ImtpForceTimeKey = "imtpPeakForceN" | "imtpRfd50Ns" | "imtpRfd100Ns" | "imtpRfd200Ns" | "imtpRfd250Ns" | "imtpForce100N" | "imtpForce200N";
export const IMTP_FORCE_TIME_KEYS: ImtpForceTimeKey[] = ["imtpPeakForceN", "imtpRfd50Ns", "imtpRfd100Ns", "imtpRfd200Ns", "imtpRfd250Ns", "imtpForce100N", "imtpForce200N"];
export type ImtpForceTime = {
  testDate: string | null;
  old: boolean;
  values: Record<ImtpForceTimeKey, number | null>;
  teamMedian: Record<ImtpForceTimeKey, number | null>;
  teamN: number;
  /** Share of the player's own max force reached at 0.1 / 0.2 s (imtpShortTime), any test age; null without it. Shown only. */
  share: { pct100: number; pct200: number } | null;
  /** The same read as the DSI page (pull test ≤ 12 months, ≥ 4 such players), and the team's middle it is read against. */
  short: ShortRead | null;
  shortTeam: ShortTeam | null;
  evidence: string;
  /** Failed pulls left out of this test (under 70 % of the test's best). */
  trialsLeftOut: number;
  /** In the team's lowest RFD 0–100 ms third → the reactive emphasis (lateral bound MD-4 / MD-3) while inSession. */
  rfdLowThird: { lower: number; n: number; inSession: boolean } | null;
  /** Pull per kg in the team's lowest third → the max-strength emphasis while inSession. */
  relLowThird: { value: number; lower: number; n: number; inSession: boolean } | null;
};
export function imtpForceTimeFor(playerId: string, team: Map<string, DsiCoverageInput>, todayIso: string): ImtpForceTime | null {
  const me = team.get(playerId);
  if (!me || !IMTP_FORCE_TIME_KEYS.some((k) => typeof me[k] === "number")) return null;
  const fresh = [...team.values()].filter((v) => v.imtpTestDate && age(v.imtpTestDate, todayIso) <= DSI_MAX_TEST_AGE_DAYS);
  const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };
  const values = {} as Record<ImtpForceTimeKey, number | null>;
  const teamMedian = {} as Record<ImtpForceTimeKey, number | null>;
  const short = shortTimeReads(team, todayIso);
  for (const k of IMTP_FORCE_TIME_KEYS) {
    values[k] = typeof me[k] === "number" ? Math.round(me[k] as number) : null;
    teamMedian[k] = median(fresh.map((v) => v[k]).filter((x): x is number => typeof x === "number"));
  }
  return {
    testDate: me.imtpTestDate ?? null,
    old: me.imtpTestDate ? age(me.imtpTestDate, todayIso) > DSI_MAX_TEST_AGE_DAYS : false,
    values, teamMedian,
    teamN: fresh.filter((v) => typeof v.imtpRfd100Ns === "number").length,
    share: me.imtpShort ? { pct100: me.imtpShort.pct100, pct200: me.imtpShort.pct200 } : null,
    short: short.reads.get(playerId) ?? null,
    shortTeam: short.team,
    evidence: classifyValdMetric("imtpRfd0100Ns", 1)?.citation ?? "",
    trialsLeftOut: me.imtpTrialsLeftOut ?? 0,
    rfdLowThird: (() => { const r = rfdLowThirdFor(playerId, team, todayIso); return r ? { lower: r.lower, n: r.n, inSession: r.inSession } : null; })(),
    relLowThird: (() => { const r = relForceLowThirdFor(playerId, team, todayIso); return r ? { value: r.value, lower: r.lower, n: r.n, inSession: r.inSession } : null; })(),
  };
}
