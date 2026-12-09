/**
 * External Player Load ACWR (Acute:Chronic Workload Ratio).
 *
 * Computes the Gabbett-style 7-day acute load divided by the 28-day chronic
 * load on Catapult-derived `total_player_load`. This is the EXTERNAL load
 * counterpart to the existing RPE-based internal ACWR (player_load_metrics).
 *
 * Bands follow the most-cited thresholds from team-sport injury epidemiology:
 *   < 0.8  → UNDERTRAIN  (low chronic exposure / detraining risk)
 *   0.8–1.3 → familiar load-change range (Gabbett 2016). NB: ACWR is a
 *           spike-size descriptor, NOT a validated injury predictor
 *           (Impellizzeri 2020). The band labels load change, not risk.
 *   1.3–1.5 → WATCH      (elevated trajectory — monitor)
 *   > 1.5  → RISK        (Hulin 2014's 3–5× injury risk was at acute > 2× chronic, in cricket bowlers; 1.5 is Gabbett 2016's line)
 *
 * Implementation notes:
 *   - Acute window is 7 days, chronic window is 28 days, both ENDING on
 *     today (inclusive). Missing days are treated as zero load (rest days).
 *   - We require at least `MIN_CHRONIC_DAYS_OBSERVED` days with non-null
 *     player_load in the 28-day window before the ratio is reported. Otherwise
 *     status is INSUFFICIENT_DATA — coaches see "needs more sessions".
 *   - Pure function. No IO. The companion loader.ts pulls daily rows and
 *     hands them in.
 *
 * References:
 *   - Gabbett TJ. The training-injury prevention paradox. Br J Sports Med 2016;50(5):273-280.
 *   - Hulin BT et al. Spikes in acute workload are associated with increased
 *     injury risk in elite cricket fast bowlers. Br J Sports Med 2014;48(8):708-712.
 *   - Blanch P, Gabbett TJ. Has the athlete trained enough to return safely
 *     from injury? Br J Sports Med 2016;50(8):471-475.
 */

import { LOW_RATIO, RISING_RATIO, SPIKE_RATIO } from "@/lib/micropulse/spike";

export type AcwrBand =
  | "INSUFFICIENT_DATA"
  | "UNDERTRAIN"
  | "SAFE"
  | "WATCH"
  | "RISK";

export type DailyLoad = {
  /** ISO date YYYY-MM-DD. */
  date: string;
  /** Player load value for that day. null = no session uploaded. 0 = recorded but rest-equivalent. */
  load: number | null;
  /** Provenance (read off raw_payload_json): the pod-forgot estimate fill. */
  estimated?: boolean;
  /** Provenance: a real measurement taken at a national-team / away camp. */
  away?: boolean;
};

export type AcwrPayload = {
  /** Mean of last 7 days of player_load (null days treated as 0). */
  acuteMean: number | null;
  /** Mean of last 28 days of player_load (null days treated as 0). */
  chronicMean: number | null;
  /** acuteMean / chronicMean. null when chronic is 0 or below threshold. */
  ratio: number | null;
  band: AcwrBand;
  /** Count of days in the 28-day window with non-null, > 0 load (real sessions). */
  daysObserved: number;
  /** Provenance (additive — never changes the math): observed days that are estimated. */
  estimatedDays: number;
  /** Observed days that are away-camp measurements. */
  awayDays: number;
  /** The ratio rests on old load: the acute 7-day window has 0 observed days while chronic has data. */
  stale: boolean;
};

const ACUTE_DAYS = 7;
const CHRONIC_DAYS = 28;
const MIN_CHRONIC_DAYS_OBSERVED = 8;

// One threshold set — the load-spike engine's (lib/micropulse/spike). Pages that show a SPIKE verdict read that
// engine; this ratio stays for the pages that show the PlayerLoad ACWR number itself (pl-acwr, build-up).
const BAND_UNDERTRAIN_MAX = LOW_RATIO;
const BAND_SAFE_MAX = RISING_RATIO;
const BAND_WATCH_MAX = SPIKE_RATIO;

export function bandFromRatio(ratio: number | null): AcwrBand {
  if (ratio == null || !Number.isFinite(ratio)) return "INSUFFICIENT_DATA";
  if (ratio < BAND_UNDERTRAIN_MAX) return "UNDERTRAIN";
  if (ratio <= BAND_SAFE_MAX) return "SAFE";
  if (ratio <= BAND_WATCH_MAX) return "WATCH";
  return "RISK";
}

/**
 * Pad/align an array of DailyLoad rows to a contiguous 28-day window ending
 * on `todayIso`. Returns an array of length 28 where index 0 is the oldest
 * day (today - 27) and index 27 is today. Missing days become null.
 */
type AlignedDay = { load: number | null; estimated: boolean; away: boolean };

function alignToWindow(
  rows: ReadonlyArray<DailyLoad>,
  todayIso: string,
): AlignedDay[] {
  const map = new Map<string, DailyLoad>();
  for (const r of rows) map.set(r.date, r);

  const windowSize = CHRONIC_DAYS;
  const out: AlignedDay[] = new Array(windowSize).fill(null).map(() => ({ load: null, estimated: false, away: false }));
  const today = new Date(`${todayIso}T00:00:00Z`);
  for (let i = 0; i < windowSize; i += 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - (windowSize - 1 - i));
    const key = d.toISOString().slice(0, 10);
    const r = map.get(key);
    if (r && r.load != null && Number.isFinite(r.load)) {
      out[i] = { load: r.load, estimated: r.estimated === true, away: r.away === true };
    }
  }
  return out;
}

/**
 * Compute Player Load ACWR for `todayIso` from a window of daily-load rows.
 * `rows` may include extra dates outside the 28-day window — they're ignored.
 */
export function computePlayerLoadAcwr(
  rows: ReadonlyArray<DailyLoad>,
  todayIso: string,
): AcwrPayload {
  const aligned = alignToWindow(rows, todayIso);

  // Treat null as 0 (rest day) for mean computation, per Gabbett convention.
  const numericChronic = aligned.map((v) => (v.load == null ? 0 : v.load));
  const numericAcute = numericChronic.slice(-ACUTE_DAYS);

  const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
  const acuteMean = numericAcute.length > 0 ? sum(numericAcute) / numericAcute.length : null;
  const chronicMean = numericChronic.length > 0 ? sum(numericChronic) / numericChronic.length : null;

  // daysObserved = real sessions (non-null AND > 0). Provenance counts are additive
  // — they never change the means/ratio/band, only describe what the window rests on.
  const observed = aligned.filter((v) => v.load != null && v.load > 0);
  const daysObserved = observed.length;
  const estimatedDays = observed.filter((v) => v.estimated).length;
  const awayDays = observed.filter((v) => v.away).length;
  // Stale: the acute 7-day window has no observed session while the chronic window does
  // — the ratio is being driven entirely by older load carried into the chronic base.
  const acuteObserved = aligned.slice(-ACUTE_DAYS).filter((v) => v.load != null && v.load > 0).length;
  const stale = acuteObserved === 0 && daysObserved > 0;

  if (
    daysObserved < MIN_CHRONIC_DAYS_OBSERVED ||
    chronicMean == null ||
    chronicMean <= 0
  ) {
    return {
      acuteMean,
      chronicMean,
      ratio: null,
      band: "INSUFFICIENT_DATA",
      daysObserved,
      estimatedDays,
      awayDays,
      stale,
    };
  }

  const ratio = (acuteMean ?? 0) / chronicMean;
  return {
    acuteMean,
    chronicMean,
    ratio,
    band: bandFromRatio(ratio),
    daysObserved,
    estimatedDays,
    awayDays,
    stale,
  };
}

/** Stable key shown in Decision Summary driver chips and explanations. */
export const PL_ACWR_DRIVER_KEY = "PLAYER_LOAD_ACWR";

export type AcwrDriverFlag = {
  driver: typeof PL_ACWR_DRIVER_KEY;
  ratio: number;
  band: AcwrBand;
  acuteMean: number;
  chronicMean: number;
  /** "watch" when band=WATCH, "concern" when ratio between 1.5–1.8, "high" when >= 1.8. */
  severity: "watch" | "concern" | "high";
};

/**
 * Build a decision-engine driver flag when the ACWR is in elevated territory.
 * Returns null on SAFE / UNDERTRAIN / INSUFFICIENT_DATA — those don't warrant
 * a Decision Summary chip (UNDERTRAIN is informational, not a risk flag).
 */
export function buildAcwrDriverFlag(payload: AcwrPayload): AcwrDriverFlag | null {
  if (
    payload.ratio == null ||
    payload.acuteMean == null ||
    payload.chronicMean == null ||
    payload.band === "INSUFFICIENT_DATA" ||
    payload.band === "UNDERTRAIN" ||
    payload.band === "SAFE"
  ) {
    return null;
  }
  let severity: AcwrDriverFlag["severity"];
  if (payload.ratio >= 1.8) severity = "high";
  else if (payload.ratio >= 1.5) severity = "concern";
  else severity = "watch";
  return {
    driver: PL_ACWR_DRIVER_KEY,
    ratio: payload.ratio,
    band: payload.band,
    acuteMean: payload.acuteMean,
    chronicMean: payload.chronicMean,
    severity,
  };
}

/**
 * Coach-facing one-liner suitable for Decision Summary. Mirrors the format
 * we use for stride intelligence reasons.
 */
export function formatAcwrReason(flag: AcwrDriverFlag): string {
  const r = flag.ratio.toFixed(2);
  const a = Math.round(flag.acuteMean);
  const c = Math.round(flag.chronicMean);
  if (flag.severity === "high") {
    return `Player Load ACWR ${r} (7d ${a} vs 28d ${c}) — sharp load spike, a bigger jump than recent weeks built up to. Consider lighter HSR today.`;
  }
  if (flag.severity === "concern") {
    return `Player Load ACWR ${r} (7d ${a} vs 28d ${c}) — load climbing faster than the 28-day base. Worth a look.`;
  }
  return `Player Load ACWR ${r} (7d ${a} vs 28d ${c}) — acute load trending above the recent base. Watch.`;
}
