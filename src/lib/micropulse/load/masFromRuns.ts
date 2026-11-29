/**
 * MAS from a player's maximal runs (timed runs + time trials) — the newest test wins, named by its test.
 * Pure. Used by the Conditioning profile (Critical Speed / ASR / speed zones) so it agrees with
 * resolveMas (speedZonesData.ts), which also takes the freshest direct test.
 *
 * Two stores feed it: the generic fitness-test store (`player_fitness_test`, every MAS run in the registry)
 * and the older running-test store (`player_running_test`, duration + distance).
 */

import { FITNESS_TESTS, deriveFitnessTest, isFitnessTestType } from "./fitnessTests";
import type { MasSource } from "./speedZones";

export interface MasRunCandidate { masKmh: number; source: MasSource; date: string | null }

/** The MAS source of a registry test, when the test is a maximal MAS run ("mas_run_4min" → "run_4min"). */
export function masRunSource(testType: string | null | undefined): MasSource | null {
  if (!isFitnessTestType(testType) || !FITNESS_TESTS[testType].run) return null;
  return testType.replace(/^mas_/, "") as MasSource;
}

/** A plain max run from the running-test store, named by its length (≤4.5 min → 4-min run, ≥5.5 → 6-min). */
export function runSourceForMinutes(minutes: number): MasSource {
  if (minutes >= 5.5) return "run_6min";
  if (minutes >= 4.5) return "run_5min";
  return "run_4min";
}

/** A registry MAS run as a candidate (MAS from the registry formula). */
export function masRunFromFitnessTest(testType: string | null | undefined, result: number | null | undefined, date: string | null): MasRunCandidate | null {
  const source = masRunSource(testType);
  if (!source) return null;
  const mas = deriveFitnessTest(testType ?? "", result).masKmh;
  return mas != null && mas > 0 ? { masKmh: mas, source, date } : null;
}

/** A running-test-store row (duration + distance) as a candidate: MAS = its average speed. */
export function masRunFromRunningTest(durationS: number | null | undefined, distanceM: number | null | undefined, date: string | null): MasRunCandidate | null {
  if (durationS == null || distanceM == null || !(durationS > 0) || !(distanceM > 0)) return null;
  return { masKmh: Math.round((distanceM / durationS) * 36) / 10, source: runSourceForMinutes(durationS / 60), date };
}

/** The newest candidate (a missing date counts as oldest; on a tie the first one given wins). */
export function newestMasRun(cands: Array<MasRunCandidate | null | undefined>): MasRunCandidate | null {
  let best: MasRunCandidate | null = null;
  for (const c of cands) {
    if (!c) continue;
    if (!best || (c.date ?? "") > (best.date ?? "")) best = c;
  }
  return best;
}
