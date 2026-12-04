/**
 * The team's DSI on one page (2026-12-04, the coach's call: "would be good to see DSI on one page"). Pure.
 *
 * Reads exactly what the daily session reads — the same CMJ + IMTP trial means (loadDsiForTeam), the same freshness
 * (both tests ≤ 12 months), the same thirds and the same tier per player (dsiRule) — so the page can never show a
 * different third than the one that shaped today's heavy lift. Descriptive: it explains the rule, it changes nothing.
 */

import type { DsiCoverageInput } from "./deriveDsi";
import { classifyValdMetric } from "@/lib/micropulse/vald/benchmarks";
import {
  DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD, DSI_SESSION_EVIDENCE, BALLISTIC_SHIFT, MAX_STRENGTH_SHIFT, MAX_STRENGTH_TOP,
  dsiFreshRatios, dsiThirdCutoffs, dsiTierFor, type DsiSessionTier,
} from "./dsiRule";

export type DsiPlayerStatus = "read" | "no_tests" | "no_imtp" | "no_cmj" | "old_test";

export type DsiOverviewPlayer = {
  playerId: string;
  name: string;
  position: string | null;
  status: DsiPlayerStatus;
  ratio: number | null;
  tier: DsiSessionTier | null;
  cmjPeakForceN: number | null;
  imtpPeakForceN: number | null;
  cmjTestDate: string | null;
  imtpTestDate: string | null;
  cmjTrials: number | null;
  imtpTrials: number | null;
  /** IMTP rate of force development 0–50 / 0–100 / 0–200 / 0–250 ms (N/s), same test as the peak force. Context only. */
  imtpRfd50Ns: number | null;
  imtpRfd100Ns: number | null;
  imtpRfd200Ns: number | null;
  imtpRfd250Ns: number | null;
  /** Counterfactual: the ratio at which this player's heavy lift would be left unchanged (the middle third's edge). */
  middleFrom: number | null;
};

export type DsiOverview = {
  today: string;
  /** Enough fresh tests for the rule to run (≥ DSI_MIN_SQUAD). */
  active: boolean;
  squadN: number;
  minSquad: number;
  maxTestAgeDays: number;
  cutoffs: { lower: number; upper: number } | null;
  counts: Record<DsiSessionTier, number> & { missing: number };
  latestImtpDate: string | null;
  shifts: { ballistic: number; maxStrength: number; maxStrengthTop: number };
  evidence: string;
  /** Where the RFD reference comes from (the same source as the VALD benchmark table). */
  rfdEvidence: string;
  players: DsiOverviewPlayer[];
};

const r2 = (x: number) => Math.round(x * 100) / 100;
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
  let latestImtpDate: string | null = null;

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
    const ratio = f ? r2(f.ratio) : hasCmj && hasImtp ? r2(v.cmjPeakForceN! / v.imtpPeakForceN!) : null;
    const tier = f && cut ? dsiTierFor(f.ratio, cut) : null;
    if (tier) counts[tier] += 1; else counts.missing += 1;
    const middleFrom = tier === "ballistic" && cut ? r2(cut.lower) : tier === "max_strength" && cut ? r2(cut.upper) : null;
    return {
      playerId: p.id,
      name: (p.full_name ?? "").trim() || "—",
      position: p.position ?? null,
      status,
      ratio,
      tier,
      cmjPeakForceN: hasCmj ? Math.round(v.cmjPeakForceN!) : null,
      imtpPeakForceN: hasImtp ? Math.round(v.imtpPeakForceN!) : null,
      cmjTestDate: v.cmjTestDate ?? null,
      imtpTestDate: v.imtpTestDate ?? null,
      cmjTrials: v.cmjTrialCount ?? null,
      imtpTrials: v.imtpTrialCount ?? null,
      imtpRfd50Ns: v.imtpRfd50Ns ?? null,
      imtpRfd100Ns: v.imtpRfd100Ns ?? null,
      imtpRfd200Ns: v.imtpRfd200Ns ?? null,
      imtpRfd250Ns: v.imtpRfd250Ns ?? null,
      middleFrom,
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
    counts,
    latestImtpDate,
    shifts: { ballistic: BALLISTIC_SHIFT, maxStrength: MAX_STRENGTH_SHIFT, maxStrengthTop: MAX_STRENGTH_TOP },
    evidence: DSI_SESSION_EVIDENCE,
    rfdEvidence: classifyValdMetric("imtpRfd0100Ns", 1)?.citation ?? "",
    players,
  };
}

/** Days since a test, for the freshness line (null when there is no test). */
export function testAgeDays(d: string | null, today: string): number | null {
  return d ? Math.max(0, Math.round(age(d, today))) : null;
}
