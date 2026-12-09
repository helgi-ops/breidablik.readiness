/**
 * EWMA acute:chronic ratio + the trigger primitive shared by every ACWR-style signal
 * (internal sRPE load, deceleration load, high-speed running).
 *
 * EWMA weights recent load and reduces the rolling-average ACWR's known bias
 * (EWMA for the ACWR proposed by Williams 2017). It's a LENS on the player's own load history, never an
 * independent "risk score". A trigger fires only when the player's OWN ratio exceeds his
 * threshold, and carries the mandatory counterfactual (GPS decel/HSR ratios: Saberisani 2025; the flag lines are MicroPulse's).
 */

import { coverageConfidence, type Bi, type SignalContributor, type Voice } from "./types";
import { seededEwma, LOW_RATIO, RISING_RATIO, SPIKE_RATIO } from "@/lib/micropulse/spike";

/**
 * EWMA at the last point of a daily series (oldest → newest). λ = 2/(span+1). Null if empty.
 * Seeded with the mean of the first week, not day 1 — day 1 is often a rest-day 0, which dragged the chronic down
 * and inflated every ratio (same seed as the load-spike engine, lib/micropulse/spike).
 */
export function ewma(daily: number[], span: number): number | null {
  return seededEwma(daily, span);
}

export interface EwmaAcwr {
  acute: number | null;
  chronic: number | null;
  /** acute ÷ chronic, or null when chronic is 0/absent (no-data, never fabricated). */
  ratio: number | null;
}

/**
 * Acute:chronic from a 0-filled daily load series (rest days count as 0), the load-spike engine's way: acute = the
 * last `acuteSpan` days' daily mean; chronic = seeded EWMA-`chronicSpan` that ends the day BEFORE the acute window
 * (uncoupled — Lolli 2019; Williams 2017 for the EWMA).
 */
export function ewmaAcwr(daily: number[], acuteSpan = 7, chronicSpan = 28): EwmaAcwr {
  if (daily.length <= acuteSpan) return { acute: null, chronic: null, ratio: null };
  const recent = daily.slice(-acuteSpan);
  const acute = recent.reduce((a, b) => a + b, 0) / recent.length;
  const chronic = ewma(daily.slice(0, -acuteSpan), chronicSpan);
  const ratio = acute != null && chronic != null && chronic > 0 ? acute / chronic : null;
  return { acute, chronic, ratio };
}

export interface AcwrContributorInput {
  key: string;
  /** Plain metric name — "training load", "deceleration load", "high-speed running". */
  metric: Bi;
  acwr: EwmaAcwr;
  /** Days of load observed (for confidence). */
  coverageDays: number;
  /** Ratio at/above which the signal flags (default 1.5 — Gabbett danger zone). */
  flagAt?: number;
  /** Ratio at/below which it would clear (default 1.3). */
  clearAt?: number;
  /** Optional label for the acute:chronic windows in the detail string (default "7d:28d"). */
  acuteSpanLabel?: string;
  citation: string;
  /** Audience voice for the why/counterfactual (default "coach"). */
  voice?: Voice;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/**
 * Build an ACWR "why" contributor. Returns null when the ratio can't be computed (no
 * chronic base yet → no-data, not a fabricated zero). Flags only above the player's own
 * threshold; the counterfactual is a real "if ≤clearAt× → clears".
 */
export function acwrContributor(input: AcwrContributorInput): SignalContributor | null {
  const { key, metric, acwr, coverageDays, citation } = input;
  // One threshold set — the load-spike engine's (lib/micropulse/spike).
  const flagAt = input.flagAt ?? SPIKE_RATIO;
  const clearAt = input.clearAt ?? RISING_RATIO;
  if (acwr.ratio == null) return null;
  const r = acwr.ratio;
  const flagged = r >= flagAt;
  // Severity ramps from the clear line to well past the flag line (ranking only).
  const severity = clamp01((r - clearAt) / (flagAt + 0.4 - clearAt));
  const rx = `${r.toFixed(1)}×`;

  // All three ACWR metrics (æfingaálag, hemlunar-álag, háhraðahlaup) are neuter → "þitt".
  const player = (input.voice ?? "coach") === "player";
  const metricEn = metric.en, metricIs = metric.is;
  const why: Bi = flagged
    ? player
      ? { en: `Your ${metricEn} is running ${rx} your recent norm — a sharp spike.`, is: `${cap(metricIs)} þitt er ${rx} nýlegri venju þinni — snöggt stökk.` }
      : { en: `His ${metricEn} is running ${rx} his recent norm — a sharp spike.`, is: `${cap(metricIs)} hans er ${rx} nýlega venju — snöggt stökk.` }
    : r < LOW_RATIO
      ? player
        ? { en: `Your ${metricEn} is well below your recent norm (${rx}).`, is: `${cap(metricIs)} þitt er vel undir nýlegri venju þinni (${rx}).` }
        : { en: `His ${metricEn} is well below his recent norm (${rx}).`, is: `${cap(metricIs)} hans er vel undir nýlegri venju (${rx}).` }
      : player
        ? { en: `Your ${metricEn} is in line with your recent norm (${rx}).`, is: `${cap(metricIs)} þitt er í takt við nýlega venju þína (${rx}).` }
        : { en: `His ${metricEn} is in line with his recent norm (${rx}).`, is: `${cap(metricIs)} hans er í takt við nýlega venju (${rx}).` };

  const counterfactual: Bi | null = flagged
    ? player
      ? { en: `Your ${metricEn} ran ${rx} your 4-week norm → flagged; ≤${clearAt.toFixed(1)}× → clears.`, is: `${cap(metricIs)} þitt var ${rx} 4-vikna venju þinni → flagg; ≤${clearAt.toFixed(1)}× → hreinsast.` }
      : { en: `${cap(metricEn)} ran ${rx} his 4-week norm → flag; had it been ≤${clearAt.toFixed(1)}× → clears.`, is: `${cap(metricIs)} var ${rx} 4-vikna venju → flagg; hefði það verið ≤${clearAt.toFixed(1)}× → hreinsast.` }
    : null;

  const detail: Bi = {
    en: `EWMA acute:chronic (${input.acuteSpanLabel ?? "7d:28d"}) = ${acwr.acute?.toFixed(0) ?? "—"} ÷ ${acwr.chronic?.toFixed(0) ?? "—"} = ${rx}. Flag ≥${flagAt.toFixed(1)}×, clear ≤${clearAt.toFixed(1)}×. MicroPulse's lines; own-norm; a lens, not a risk score.`,
    is: `EWMA bráð:langvinnt (${input.acuteSpanLabel ?? "7d:28d"}) = ${acwr.acute?.toFixed(0) ?? "—"} ÷ ${acwr.chronic?.toFixed(0) ?? "—"} = ${rx}. Flagg ≥${flagAt.toFixed(1)}×, hreinsast ≤${clearAt.toFixed(1)}×. Mörk MicroPulse; eigin-norm; linsa, ekki áhættutala.`,
  };

  return {
    key,
    label: { en: `${cap(metricEn)} spike`, is: `${cap(metricIs)} stökk` },
    why, counterfactual, citation,
    confidence: coverageConfidence(coverageDays),
    severity,
    flagged,
    detail,
  };
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
