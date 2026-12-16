/**
 * How much of the pull's strength comes in a short time (2026-12-16, the coach's question: "how much of his max force does
 * he produce at 100 ms and 200 ms"). Pure.
 *
 * Per accepted pull of the latest mid-thigh pull test: force at 100 / 200 ms as a % of that pull's own peak, both ABOVE
 * body weight (VALD's BW_NET_* codes), then the mean of the pulls. Above body weight because the plate already reads
 * about 1,000 N before the pull starts, so a share of the whole force never starts near 0 %. Comfort et al. 2020 read
 * early force the same way (net force at each time ÷ net peak force, 29 athletes).
 *
 * Read beside pull per kg, each against the team's median:
 *   strong but slow → the gap is reaching the strength sooner      fast but weak → the gap is strength
 * Balshaw 2016 (12 weeks, knee extension): explosive pulls raised force at every early time point; slow heavy holds
 * raised peak force more but not the early force. Training for one is not training for the other.
 *
 * SHOWN ONLY: no session, goal or DSI rule reads this file. The medians as lines, and the margins that make a gap
 * clear, are MicroPulse's choice — no study gives limits.
 */

import type { DsiCoverageInput } from "./deriveDsi";
import { DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD } from "./dsiRule";
import { REL_BORDERLINE_NKG } from "./goalSuggestion";

export const IMTP_NET_PEAK = "BW_NET_FORCE_PEAK";
export const IMTP_NET_100 = "BW_NET_FORCE_AT_100MS";
export const IMTP_NET_200 = "BW_NET_FORCE_AT_200MS";
export const IMTP_SHORT_CODES = [IMTP_NET_PEAK, IMTP_NET_100, IMTP_NET_200] as const;

/** A gap is clear only from this many points under the team's middle at 0.2 s. Breiðablik, Dec 2026 (21 players): one
 *  player's pulls spread with an SD of 14 points, so the mean of three pulls moves by about 8 from chance alone. */
export const SHORT_NEAR_POINTS = 8;
/** … and from this much under the team's middle in pull per kg (the goal suggestion's own margin). */
export const SHORT_NEAR_NKG = REL_BORDERLINE_NKG;

export const IMTP_SHORT_EVIDENCE =
  "Early force as a share of peak force, both above body weight (Comfort 2020). Explosive training raised early force, slow heavy training raised peak force (Balshaw 2016). " +
  `The team's middle as the line, and ${SHORT_NEAR_POINTS} points / ${SHORT_NEAR_NKG} N/kg under it as a clear gap, are MicroPulse's choice.`;

export type ImtpShort = {
  /** % of peak force (above body weight) reached at 0.1 / 0.2 s, mean of the pulls (1 decimal). */
  pct100: number;
  pct200: number;
  /** The slowest and fastest pull at 0.2 s (%). */
  lo200: number;
  hi200: number;
  /** Mean force above body weight (N). */
  net100N: number;
  net200N: number;
  netPeakN: number;
  pulls: number;
};

type Row = { trial_number?: number | null; metric_code?: string | null; limb?: string | null; value?: number | null };

/** One test's accepted rows (both legs together) → the read, or null without a pull that carries all three values. */
export function imtpShortFromRows(rows: readonly Row[]): ImtpShort | null {
  const by = new Map<number, Record<string, number>>();
  for (const r of rows) {
    if (r.limb !== "Trial" || typeof r.trial_number !== "number" || typeof r.value !== "number" || !Number.isFinite(r.value)) continue;
    const c = String(r.metric_code);
    if (!(IMTP_SHORT_CODES as readonly string[]).includes(c)) continue;
    (by.get(r.trial_number) ?? by.set(r.trial_number, {}).get(r.trial_number)!)[c] = r.value;
  }
  const t = [...by.values()].filter((x) => x[IMTP_NET_PEAK] > 0 && x[IMTP_NET_100] != null && x[IMTP_NET_200] != null);
  if (!t.length) return null;
  const mean = (f: (x: Record<string, number>) => number) => t.reduce((a, x) => a + f(x), 0) / t.length;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const p200 = t.map((x) => (100 * x[IMTP_NET_200]) / x[IMTP_NET_PEAK]);
  return {
    pct100: r1(mean((x) => (100 * x[IMTP_NET_100]) / x[IMTP_NET_PEAK])),
    pct200: r1(mean((x) => (100 * x[IMTP_NET_200]) / x[IMTP_NET_PEAK])),
    lo200: r1(Math.min(...p200)),
    hi200: r1(Math.max(...p200)),
    net100N: Math.round(mean((x) => x[IMTP_NET_100])),
    net200N: Math.round(mean((x) => x[IMTP_NET_200])),
    netPeakN: Math.round(mean((x) => x[IMTP_NET_PEAK])),
    pulls: t.length,
  };
}

/** The clear gap, if any: "sooner" = clearly slow to reach the strength; "strength" = clearly weaker per kg; "both"; "none" =
 *  not clearly under the team's middle in either. */
export type ShortGroup = "sooner" | "strength" | "both" | "none";
export const SHORT_GROUPS: ShortGroup[] = ["sooner", "strength", "both", "none"];

export type ShortRead = ImtpShort & {
  relNkg: number;
  group: ShortGroup;
  /** More force at 0.2 s (N) that would put a player under the team's middle on it; null at or above it. */
  needAt200N: number | null;
  /** More pull per kg (N/kg) to the team's middle; null at or above it. */
  needNkg: number | null;
};

export type ShortTeam = { n: number; pct100: number; pct200: number; relNkg: number };

const ageDays = (d: string, today: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** The team's middle and one read per player with a pull test ≤ 12 months; team null under 4 such players. */
export function shortTimeReads(team: Map<string, DsiCoverageInput>, todayIso: string): { team: ShortTeam | null; reads: Map<string, ShortRead> } {
  const pool = [...team].filter(([, v]) => v.imtpShort && typeof v.imtpRelNkg === "number" && v.imtpTestDate && ageDays(v.imtpTestDate, todayIso) <= DSI_MAX_TEST_AGE_DAYS);
  const reads = new Map<string, ShortRead>();
  if (pool.length < DSI_MIN_SQUAD) return { team: null, reads };
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const t: ShortTeam = {
    n: pool.length,
    pct100: r1(median(pool.map(([, v]) => v.imtpShort!.pct100))),
    pct200: r1(median(pool.map(([, v]) => v.imtpShort!.pct200))),
    relNkg: r1(median(pool.map(([, v]) => v.imtpRelNkg!))),
  };
  for (const [id, v] of pool) {
    const s = v.imtpShort!, rel = v.imtpRelNkg!;
    const slow = s.pct200 <= t.pct200 - SHORT_NEAR_POINTS, weak = rel <= t.relNkg - SHORT_NEAR_NKG;
    reads.set(id, {
      ...s,
      relNkg: rel,
      group: slow ? (weak ? "both" : "sooner") : weak ? "strength" : "none",
      needAt200N: s.pct200 < t.pct200 ? Math.max(10, Math.round((((t.pct200 - s.pct200) / 100) * s.netPeakN) / 10) * 10) : null,
      needNkg: rel < t.relNkg ? r1(t.relNkg - rel) : null,
    });
  }
  return { team: t, reads };
}
