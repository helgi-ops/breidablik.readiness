/**
 * Explosive efforts — a player's recent weeks against his usual weeks (acute:chronic) and this week against last week.
 *
 * Same lens as the other ACWR signals (`signalPack/ewmaAcwr`): EWMA 7-day acute ÷ EWMA 28-day chronic on the daily
 * explosive-efforts count, rest days = 0 (Williams 2017 for EWMA; Gabbett 2016 for the 0.8–1.3 / 1.5 lines). It
 * describes how sharply the count has changed against the player's own norm — a load-change size, NOT an injury
 * predictor (Impellizzeri 2020). Shown with words, never the readiness colour.
 *
 * The count is OpenField's "Explosive Efforts B2-3" (since 2026-12-09): B2 (IMA medium) + B3 (IMA high) accel +
 * decel + CoD left + right. Catapult's `explosive_efforts` alone is B3 only; B2 and B2-B3 arrive as their own
 * parameters from 9 Dec 2026. Checked against OpenField's chart on 9 Dec (every player, to the effort).
 *
 * History: both bands are exactly the sum of four IMA counts we have stored since Feb 2026 (B3: accel/decel band 3
 * + CoD left/right high; B2: accel/decel band 2 + CoD left/right medium). So a day without Catapult's own numbers is
 * rebuilt from the parts — only when all four of a band are present (a missing part would undercount).
 *
 * Pure; no IO.
 */
import type { Bi } from "@/lib/micropulse/sessionEnough";
import { ewmaAcwr } from "@/lib/micropulse/signalPack/ewmaAcwr";

export type ExplosiveSourceRow = {
  /** Catapult's Explosive Efforts — band 3 only. */
  explosive_efforts?: number | string | null;
  explosive_efforts_b2?: number | string | null;
  explosive_efforts_b2_b3?: number | string | null;
  ima_band3_accel_count?: number | string | null;
  ima_band3_decel_count?: number | string | null;
  ima_cod_left_high?: number | string | null;
  ima_cod_right_high?: number | string | null;
  ima_band2_accel_count?: number | string | null;
  ima_band2_decel_count?: number | string | null;
  ima_cod_left_medium?: number | string | null;
  ima_cod_right_medium?: number | string | null;
};

/** The daily-row columns `explosiveFromRow` reads. */
export const EXPLOSIVE_DAY_COLS =
  "explosive_efforts, explosive_efforts_b2, explosive_efforts_b2_b3, ima_band3_accel_count, ima_band3_decel_count, ima_cod_left_high, ima_cod_right_high, ima_band2_accel_count, ima_band2_decel_count, ima_cod_left_medium, ima_cod_right_medium";

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };

const sum4 = (xs: unknown[]): number | null => {
  const v = xs.map(num);
  return v.some((p) => p == null) ? null : (v as number[]).reduce((a, b) => a + b, 0);
};

/**
 * Explosive efforts B2-B3 for one daily row: `value` = B2 + B3 (OpenField's "Explosive Efforts B2-3"), with each band.
 * Catapult's own numbers when present, else each band rebuilt from its four IMA parts. Null when either band can't
 * be had (half a count would read as a drop). `rebuilt` = any band came from the parts.
 */
export function explosiveFromRow(r: ExplosiveSourceRow): { value: number; b2: number | null; b3: number | null; rebuilt: boolean } | null {
  const b3Direct = num(r.explosive_efforts);
  const b3 = b3Direct ?? sum4([r.ima_band3_accel_count, r.ima_band3_decel_count, r.ima_cod_left_high, r.ima_cod_right_high]);
  const total = num(r.explosive_efforts_b2_b3);
  const b2Direct = num(r.explosive_efforts_b2) ?? (total != null && b3Direct != null ? total - b3Direct : null);
  const b2 = b2Direct ?? sum4([r.ima_band2_accel_count, r.ima_band2_decel_count, r.ima_cod_left_medium, r.ima_cod_right_medium]);
  const value = total ?? (b2 != null && b3 != null ? b2 + b3 : null);
  if (value == null) return null;
  return { value, b2, b3, rebuilt: b3Direct == null || b2Direct == null };
}

export const ACUTE_SPAN = 7;
export const CHRONIC_SPAN = 28;
/** Session days in the last 28 needed before the ratio is shown (same bar as the Player Load ACWR). */
export const MIN_SESSION_DAYS = 8;
/** Days fed into the EWMA so the 28-day average has settled (≈ 2 × the chronic span). */
export const SERIES_DAYS = 56;
export const RISING_AT = 1.3;
export const SPIKE_AT = 1.5;
export const LOW_AT = 0.8;
/** Week-to-week change needs at least this many session days in the previous week. */
export const MIN_PREV_WEEK_SESSIONS = 2;

export type ExplosiveTrendBand = "low" | "in_line" | "rising" | "spike";

export type ExplosiveTrend = {
  state: "ok" | "building" | "stale" | "no_data";
  /** EWMA acute (per day), chronic (per day), ratio. */
  acute: number | null;
  chronic: number | null;
  ratio: number | null;
  band: ExplosiveTrendBand | null;
  /** Session days in the last 28 days. */
  sessionDays28: number;
  /** Session days in the last 28 whose count was rebuilt from the IMA parts. */
  rebuiltDays28: number;
  weekNow: number;
  weekNowSessions: number;
  weekPrev: number;
  weekPrevSessions: number;
  /** % change this week vs the week before; null when the week before had too few sessions. */
  weekPct: number | null;
  /** For a rising/spike band: the per-day level that would bring it back to the in-line line. */
  counterfactual: Bi | null;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (isoDate: string, days: number) => { const x = new Date(`${isoDate}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + days); return iso(x); };
const r1 = (x: number) => Math.round(x * 10) / 10;

export function bandOfRatio(ratio: number | null): ExplosiveTrendBand | null {
  if (ratio == null || !Number.isFinite(ratio)) return null;
  if (ratio >= SPIKE_AT) return "spike";
  if (ratio > RISING_AT) return "rising";
  if (ratio < LOW_AT) return "low";
  return "in_line";
}

/**
 * One player's trend. `byDate` = his daily explosive count (two sessions on a day already added up), keyed YYYY-MM-DD.
 * `rebuilt` = dates whose count was rebuilt from the IMA parts (provenance only — never changes the maths).
 */
export function computeExplosiveTrend(byDate: Map<string, number>, today: string, rebuilt: Set<string> = new Set()): ExplosiveTrend {
  const dates = Array.from({ length: SERIES_DAYS }, (_, i) => shift(today, i - (SERIES_DAYS - 1)));
  const daily = dates.map((d) => byDate.get(d) ?? 0);
  const last28 = dates.slice(-28);
  const sessionDays28 = last28.filter((d) => (byDate.get(d) ?? 0) > 0).length;
  const rebuiltDays28 = last28.filter((d) => (byDate.get(d) ?? 0) > 0 && rebuilt.has(d)).length;

  const sumDays = (ds: string[]) => ds.reduce((s, d) => s + (byDate.get(d) ?? 0), 0);
  const countDays = (ds: string[]) => ds.filter((d) => (byDate.get(d) ?? 0) > 0).length;
  const now7 = dates.slice(-7), prev7 = dates.slice(-14, -7);
  const weekNow = sumDays(now7), weekPrev = sumDays(prev7);
  const weekNowSessions = countDays(now7), weekPrevSessions = countDays(prev7);
  const weekPct = weekPrevSessions >= MIN_PREV_WEEK_SESSIONS && weekPrev > 0 ? Math.round(((weekNow - weekPrev) / weekPrev) * 100) : null;

  const base = { sessionDays28, rebuiltDays28, weekNow: Math.round(weekNow), weekNowSessions, weekPrev: Math.round(weekPrev), weekPrevSessions, weekPct };
  const anyData = dates.some((d) => (byDate.get(d) ?? 0) > 0);
  if (!anyData) return { state: "no_data", acute: null, chronic: null, ratio: null, band: null, counterfactual: null, ...base };

  const { acute, chronic, ratio } = ewmaAcwr(daily, ACUTE_SPAN, CHRONIC_SPAN);
  const shown = { acute: acute == null ? null : r1(acute), chronic: chronic == null ? null : r1(chronic) };
  if (sessionDays28 < MIN_SESSION_DAYS || ratio == null) {
    return { state: "building", ...shown, ratio: null, band: null, counterfactual: null, ...base };
  }
  if (weekNowSessions === 0) {
    // No session this week: the ratio would only say "he rested" — shown as stale, not as a band.
    return { state: "stale", ...shown, ratio: Math.round(ratio * 100) / 100, band: null, counterfactual: null, ...base };
  }
  const band = bandOfRatio(ratio);
  let counterfactual: Bi | null = null;
  if ((band === "rising" || band === "spike") && chronic != null) {
    const target = r1(RISING_AT * chronic);
    counterfactual = {
      en: `At ${ratio.toFixed(2)}× his 4-week norm → ${band === "spike" ? "sharp jump" : "rising fast"}. Had his recent days averaged ≤${target} a day (now ${r1(acute ?? 0)}), it would read "in line" (≤${RISING_AT.toFixed(1)}×).`,
      is: `${ratio.toFixed(2).replace(".", ",")}× 4-vikna venju → ${band === "spike" ? "snöggt stökk" : "hraður vöxtur"}. Hefðu síðustu dagar verið ≤${String(target).replace(".", ",")} á dag (nú ${String(r1(acute ?? 0)).replace(".", ",")}), væri það „í takt“ (≤${RISING_AT.toFixed(1).replace(".", ",")}×).`,
    };
  }
  return { state: "ok", ...shown, ratio: Math.round(ratio * 100) / 100, band, counterfactual, ...base };
}

export const TREND_WORD: Record<ExplosiveTrendBand, Bi> = {
  low: { en: "Well below his usual weeks", is: "Vel undir venjulegum vikum" },
  in_line: { en: "In line with his usual weeks", is: "Í takt við venjulegar vikur" },
  rising: { en: "Rising fast", is: "Hraður vöxtur" },
  spike: { en: "Sharp jump", is: "Snöggt stökk" },
};

export const TREND_METHOD: Bi = {
  en: `Recent vs usual weeks (acute:chronic): a 7-day weighted average of his daily explosive efforts ÷ a 28-day weighted average (EWMA; rest days count as 0). Shown once he has ${MIN_SESSION_DAYS} session days in the last 28. Under 0.8× = well below his usual weeks; 0.8–1.3× = in line; above 1.3× = rising fast; 1.5× or more = sharp jump. These lines are the common load-change lines, not an injury prediction — a ratio only says how big the change is. Week vs week = this 7 days against the 7 before (needs ${MIN_PREV_WEEK_SESSIONS}+ sessions the week before). Before 1 Dec 2026 the count is rebuilt from its four parts (IMA Accel High + Decel High + CoD Left High + CoD Right High), which equal Catapult's count exactly.`,
  is: `Nýlegar vs venjulegar vikur (bráð:langvinnt): 7 daga vegið meðaltal daglegra sprengiátaka ÷ 28 daga vegið meðaltal (EWMA; hvíldardagar teljast 0). Sýnt þegar hann á ${MIN_SESSION_DAYS} æfingadaga á síðustu 28. Undir 0,8× = vel undir venjulegum vikum; 0,8–1,3× = í takt; yfir 1,3× = hraður vöxtur; 1,5× eða meira = snöggt stökk. Þetta eru algengu álagsbreytingarmörkin, ekki spá um meiðsli — hlutfallið segir aðeins hve stór breytingin er. Vika vs viku = síðustu 7 dagar á móti 7 dögunum á undan (þarf ${MIN_PREV_WEEK_SESSIONS}+ æfingar vikuna á undan). Fyrir 1. des 2026 er talningin endurbyggð úr fjórum hlutum sínum (IMA Accel High + Decel High + CoD Left High + CoD Right High), sem jafngilda talningu Catapult nákvæmlega.`,
};

export const TREND_CITATIONS = [
  "Williams S, West S, Cross MJ, Stokes KA. Better way to determine the acute:chronic workload ratio? Br J Sports Med 2017;51(3):209–210. PMID 27650255",
  "Gabbett TJ. The training-injury prevention paradox: should athletes be training smarter and harder? Br J Sports Med 2016;50(5):273–280. PMID 26758673",
  "Impellizzeri FM, Tenan MS, Kempton T, Novak A, Coutts AJ. Acute:Chronic Workload Ratio: Conceptual Issues and Fundamental Pitfalls. Int J Sports Physiol Perform 2020;15(6):907–913. PMID 32502973",
];

