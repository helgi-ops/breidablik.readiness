/**
 * Heart rate for the Post-Training report: the session as a whole (from the day rows), each drill and each set
 * (from the per-period rows). Shown, never judged, and never the readiness colour.
 *
 * Rules (the same as Heart Rate Intelligence, so the two never disagree):
 * - a set = the mean over the players who wore a belt in it; peak = the highest beat;
 * - a drill = per player, the average weighted by each set's minutes, the peak the highest, band seconds added;
 *   then the mean over the players with a belt in any set;
 * - % of max = bpm / the player's HRmax (coach-set > highest beat seen in a year, when above the age estimate > age
 *   estimate, Tanaka 2001); Catapult's own % only when we hold no HRmax. The squad's % counts age estimates too
 *   (fair for a group mean, not for one player — Cicone 2018), and says how many are estimates;
 * - high heart rate = OpenField HR bands 6–8 (low 1–3, moderate 4–5);
 * - "match intensity" = the squad's mean ≥ 85% of max (Bangsbo 2014, MATCH_INTENSITY_ANCHORS).
 * No belt → null, shown as "—", never 0. Pure.
 */
import { BANGSBO_CITATION, HRMAX_CITATION, MATCH_INTENSITY_ANCHORS, type HrMaxSource } from "@/lib/micropulse/hrLoad";

type Bi = { en: string; is: string };

/** One player's heart rate in one period (or the whole day). */
export type HrSample = {
  avg: number | null;
  max: number | null;
  pctAvg: number | null;
  zones: Array<number | null>; // seconds in bands 1..8
  min: number | null;          // minutes of the period (weight for the drill's average)
};

export type PlayerHrMax = { effective: number | null; source: HrMaxSource };

/** The squad's heart rate in a set, a drill or the session. */
export type HrRead = {
  /** Players with a belt reading. */
  belts: number;
  /** Players in the set / drill / session (belt or not). */
  of: number;
  /** Squad mean of each player's average, bpm. */
  avg: number | null;
  /** Squad mean % of max (set, seen or age-estimated HRmax). */
  pctAvg: number | null;
  /** How many players are behind pctAvg … */
  pctPlayers: number;
  /** … and how many of them use the age estimate. */
  pctEstimated: number;
  /** Highest beat of anyone, bpm. */
  peak: number | null;
  /** Mean minutes per belted player in low (1–3) / moderate (4–5) / high (6–8) bands; null when no bands sent. */
  tiers: { low: number; mod: number; high: number } | null;
  /** pctAvg ≥ 85% of max. */
  atMatchIntensity: boolean;
};

export const HR_TIERS = { low: [1, 2, 3], mod: [4, 5], high: [6, 7, 8] } as const;
export const HR_MATCH_PCT = MATCH_INTENSITY_ANCHORS.matchPct;

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const r1 = (n: number) => Math.round(n * 10) / 10;
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** A row (player_drill_load or player_external_load_daily) → a sample; null without a belt reading. */
export function hrSampleOf(r: Record<string, unknown>, minutes: number | null): HrSample | null {
  const avg = num(r.avg_heart_rate), max = num(r.max_heart_rate);
  if (avg == null && max == null) return null;
  return {
    avg, max, pctAvg: num(r.pct_avg_heart_rate),
    zones: [1, 2, 3, 4, 5, 6, 7, 8].map((b) => num(r[`hr_zone_${b}_time_s`])),
    min: minutes,
  };
}

/** bpm / the player's HRmax on the ladder, else Catapult's own % (same as Heart Rate Intelligence). */
function pctOf(s: HrSample, hrMax: PlayerHrMax | undefined): number | null {
  if (s.avg != null && hrMax?.effective && hrMax.effective > 0) return (s.avg / hrMax.effective) * 100;
  return s.pctAvg;
}
const hasMax = (h: PlayerHrMax | undefined) => !!h && h.source !== "none" && !!h.effective;

/** Several periods of one player → one reading: average weighted by minutes, peak the highest, bands added. */
export function combineSamples(parts: HrSample[], hrMax?: PlayerHrMax): HrSample | null {
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0];
  const w = (p: HrSample) => (p.min != null && p.min > 0 ? p.min : 1);
  const wmean = (pick: (p: HrSample) => number | null) => {
    let s = 0, t = 0;
    for (const p of parts) { const v = pick(p); if (v != null) { s += v * w(p); t += w(p); } }
    return t > 0 ? s / t : null;
  };
  const maxes = parts.map((p) => p.max).filter((v): v is number => v != null);
  const zones = Array.from({ length: 8 }, (_, i) => (parts.every((p) => p.zones[i] == null) ? null : parts.reduce((a, p) => a + (p.zones[i] ?? 0), 0)));
  const mins = parts.map((p) => p.min).filter((v): v is number => v != null);
  return {
    avg: wmean((p) => p.avg),
    max: maxes.length ? Math.max(...maxes) : null,
    pctAvg: wmean((p) => pctOf(p, hrMax)),
    zones,
    min: mins.length ? mins.reduce((a, b) => a + b, 0) : null,
  };
}

/** Per player (one sample each, belt or null) → the squad's read. `of` counts every player, belt or not. */
export function squadHr(byPlayer: Map<string, HrSample | null>, hrMax: Map<string, PlayerHrMax>): HrRead | null {
  const worn = [...byPlayer.entries()].filter((e): e is [string, HrSample] => e[1] != null);
  if (!worn.length) return null;
  const avgs = worn.map(([, s]) => s.avg).filter((v): v is number => v != null);
  const peaks = worn.map(([, s]) => s.max).filter((v): v is number => v != null);
  const withPct = worn.filter(([p]) => hasMax(hrMax.get(p))).map(([p, s]) => ({ p, v: pctOf(s, hrMax.get(p)) })).filter((x): x is { p: string; v: number } => x.v != null);
  const pcts = withPct.map((x) => x.v);
  const banded = worn.filter(([, s]) => s.zones.some((z) => z != null));
  const tierMin = (bands: readonly number[]) => r1((mean(banded.map(([, s]) => bands.reduce((a, b) => a + (s.zones[b - 1] ?? 0), 0))) ?? 0) / 60);
  const avg = mean(avgs), pctAvg = mean(pcts);
  return {
    belts: worn.length,
    of: byPlayer.size,
    avg: avg == null ? null : Math.round(avg),
    pctAvg: pctAvg == null ? null : Math.round(pctAvg),
    pctPlayers: pcts.length,
    pctEstimated: withPct.filter((x) => hrMax.get(x.p)?.source === "estimated").length,
    peak: peaks.length ? Math.max(...peaks) : null,
    tiers: banded.length ? { low: tierMin(HR_TIERS.low), mod: tierMin(HR_TIERS.mod), high: tierMin(HR_TIERS.high) } : null,
    atMatchIntensity: pctAvg != null && pctAvg >= HR_MATCH_PCT,
  };
}

const fmtN = (n: number, lang: "en" | "is") => (lang === "is" ? String(n).replace(".", ",") : String(n));

/** "avg 164 bpm (86% of max) · peak 191 · 6 min high · 9 of 14 belts" — the one line under a drill. */
export function hrLine(h: HrRead | null, lang: "en" | "is"): string {
  if (!h) return lang === "en" ? "Heart rate: — (no belts)" : "Hjartsláttur: — (engin belti)";
  const parts: string[] = [];
  if (h.avg != null) parts.push(lang === "en" ? `avg ${h.avg} bpm${h.pctAvg != null ? ` (${h.pctAvg}% of max)` : ""}` : `meðalpúls ${h.avg}${h.pctAvg != null ? ` (${h.pctAvg}% af hámarki)` : ""}`);
  if (h.peak != null) parts.push(lang === "en" ? `peak ${h.peak}` : `hæst ${h.peak}`);
  if (h.tiers) parts.push(lang === "en" ? `${fmtN(h.tiers.high, "en")} min high` : `${fmtN(h.tiers.high, "is")} mín í háum púlsi`);
  parts.push(lang === "en" ? `${h.belts} of ${h.of} belts` : `${h.belts} af ${h.of} með belti`);
  return `${lang === "en" ? "Heart rate" : "Hjartsláttur"}: ${parts.join(" · ")}`;
}

/** The fact at the top of the heart-rate section: which drill ran hottest. */
/** A drill needs this many belts to be named the hottest — one player's fitness run is not the squad (2026-12-14). */
export const MIN_HOTTEST_BELTS = 3;
/** A cool-down period: like a warm-up, never named the hottest drill or typed against a match. */
export const isCoolDown = (label: string) => /\b(cool[\s-]?down|niðurskokk|niður\s?skokk|teygjur)\b/i.test(label);

export function hottestDrillFact(units: Array<{ label: string; warmup: boolean; hr: HrRead | null }>): Bi | null {
  const cands = units.filter((u) => !u.warmup && !isCoolDown(u.label) && u.hr?.avg != null && u.hr.belts >= MIN_HOTTEST_BELTS);
  if (cands.length < 2) return null;
  const top = [...cands].sort((a, b) => (b.hr!.avg as number) - (a.hr!.avg as number))[0];
  const h = top.hr!;
  const pct = h.pctAvg != null ? { en: ` (${h.pctAvg}% of max)`, is: ` (${h.pctAvg}% af hámarki)` } : { en: "", is: "" };
  const match = h.atMatchIntensity ? { en: " — at match intensity", is: " — á leikákefð" } : { en: "", is: "" };
  const warm = units.some((u) => u.warmup && u.hr?.avg != null) ? { en: " (warm-up aside)", is: " (utan upphitunar)" } : { en: "", is: "" };
  return {
    en: `Highest heart rate of the drills${warm.en}: ${top.label}, avg ${h.avg} bpm${pct.en}${match.en} · ${h.belts} ${h.belts === 1 ? "belt" : "belts"}.`,
    is: `Hæstur púls í æfingunum${warm.is}: ${top.label}, meðalpúls ${h.avg}${pct.is}${match.is} · ${h.belts} belti.`,
  };
}

export const HR_METHOD: Bi = {
  en: `Heart rate comes from the players' chest belts in Catapult. A set is the mean of the players who wore a belt in it; a drill weights each player's sets by their minutes; the session uses each player's whole-day reading. % of max = heart rate / the player's max heart rate: set by the coach, else the highest beat seen on a belt in the last year when it is above the age estimate, else the age estimate (${HRMAX_CITATION}). The squad's % counts age estimates too and says how many: an age formula is fair for a group mean but can miss one player by ±15 bpm (Cicone 2018), so a measured max (a Yo-Yo test or a match, Krustrup 2003) is better. High heart rate = OpenField heart-rate bands 6–8 (low 1–3, moderate 4–5); the bands are set in OpenField, so they are an order, not exact % zones. Match intensity = a squad mean of ${HR_MATCH_PCT}% of max or more (${BANGSBO_CITATION}). Shown, not judged.`,
  is: `Púlsinn kemur úr púlsbeltum leikmanna í Catapult. Sett er meðaltal þeirra sem voru með belti í því; æfing vegur sett hvers leikmanns eftir mínútum; æfingin í heild notar dagstölu hvers leikmanns. % af hámarki = púls / hámarkspúls leikmanns: sá sem þjálfari setti, annars hæsti púls á belti síðasta árið ef hann er yfir aldursáætlun, annars aldursáætlun (${HRMAX_CITATION}). %-tala hópsins telur aldursáætlanir með og segir hve margar: aldursformúla dugar fyrir meðaltal hóps en getur skeikað ±15 slögum hjá einum leikmanni (Cicone 2018), svo mælt hámark (Yo-Yo próf eða leikur, Krustrup 2003) er betra. Hár púls = púlsbönd 6–8 í OpenField (lágt 1–3, miðlungs 4–5); böndin eru stillt í OpenField og eru því röð, ekki nákvæm %-svæði. Leikákefð = meðaltal hópsins ${HR_MATCH_PCT}% af hámarki eða meira (${BANGSBO_CITATION}). Sýnt, ekki dæmt.`,
};
