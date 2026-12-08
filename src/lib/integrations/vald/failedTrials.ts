/**
 * Failed IMTP trials (2026-12-04). A player getting set on the plate can be recorded as a trial: peak force far below
 * his real pulls (e.g. 357 N against 3133 N). Averaged in, it wrecks the trial mean and the DSI. Helgi's rule: a trial
 * whose peak force is under 70% of the best trial in the same test is a set-up, not a pull, and is not stored.
 * On 4 Dec 2026 the bad trials were 11–55% of the best and every real trial was 85% or more, so 70% sits in the gap.
 * MicroPulse's rule, not a study's. Pure.
 */
export const IMTP_FAILED_TRIAL_RATIO = 0.7;

type MetricRow = { trialNumber: number | null; code: string; limb: string | null; value: number | null };

/** Trial numbers to drop: the "Trial" peak force is under 70% of the best trial in this test. Needs 2+ trials. */
export function failedImtpTrials(metrics: MetricRow[]): Set<number> {
  const peaks = metrics.filter((m) => m.code === "PEAK_VERTICAL_FORCE" && m.limb === "Trial" && m.trialNumber != null && typeof m.value === "number" && Number.isFinite(m.value));
  const out = new Set<number>();
  if (peaks.length < 2) return out;
  const best = Math.max(...peaks.map((m) => m.value as number));
  if (!(best > 0)) return out;
  for (const m of peaks) if ((m.value as number) < IMTP_FAILED_TRIAL_RATIO * best) out.add(m.trialNumber as number);
  return out;
}

/** The metric rows without the failed trials (IMTP only; other tests pass through unchanged). */
export function withoutFailedImtpTrials<T extends MetricRow>(testType: string, metrics: T[]): T[] {
  if (!/^imtp$/i.test(testType.trim())) return metrics;
  const bad = failedImtpTrials(metrics);
  return bad.size ? metrics.filter((m) => m.trialNumber == null || !bad.has(m.trialNumber)) : metrics;
}
