/**
 * "Did we do enough?" — the post-training answer for a Vector Pro (IMA) football team.
 *
 * Compares ONE training session's IMA movement against each player's real MATCH demand, scaled to
 * what this day should deliver. The question is "enough", so the verdict is about falling short;
 * running hotter than the day calls for is surfaced as a separate note, not as "not enough".
 *
 *   day target = player's match median × share
 *   share = with a planned day-type: Acc/Dec/CoD from CAL_SHARE_IMA, high-speed running / sprint from CAL_SHARE_HI —
 *           the same standards the Meso calendar and the Week plan plan from, so plan and review agree;
 *           no day-type: (matchPct of the MD-day)^(per-variable exponent)
 *
 * What decides the verdict depends on the day (DAY_FOCUS): accelerations, braking and changes of direction on
 * Mechanical / Mixed / Activation / Top-up days; high-speed running and sprint distance (GPS velocity bands 5–6 and 6)
 * on Locomotive days, against his own match × the Locomotive share (45/45% — MicroPulse's line near the biggest measured days; Stevens 2017, Martín-García 2018).
 *
 * Long runs (IMA Free Running, continuous runs of ≥18 s) are shown, never judged (CONTEXT_ONLY_VARS): the count,
 * the count AT MATCH PACE (11 km/h+, `longRunsMp`), distance and strides. Since 10 Nov 2026 the count no longer
 * decides Locomotive days: in training most long runs are jogs (Breiðablik Jun–Oct 2026: 0.7 of 5.6 a training day
 * at match pace, 14.1 of 15.5 in a near-full match), so "enough long runs" mostly measured warm-up laps and jogging
 * back between drills, and there is no published training standard for long continuous runs to judge them against.
 * The IMA Free Running bands are BOUT-DURATION bands, not speed bands (docs/ima-free-running-bands.md). Field keys
 * `frDistance` / `strideHi` are kept for interface stability.
 *
 * Pure, deterministic, IO-free. Rules decide; no AI. Descriptive — NEVER the readiness colour.
 * Day shares: Stevens 2017 + Martín-García 2018 (Acc/Dec as a share of the match; CoD follows the same share, MicroPulse's choice); load falls toward the match (Gualtieri 2024) per MicroPulse's MD-day load
 * model (via planSessionLoad's matchPct); braking/CoD tissue load Harper 2022; training:match
 * ratios PMC6747517. (Malone 2018 sprint-exposure was cited here before; removed — it is about GPS
 * sprinting, which these IMA long-run metrics are not.)
 */

import { statusOf } from "@/lib/micropulse/loadPlan/plannedVsActual";
import type { PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { KPI_TAPER_EXPONENT } from "@/lib/micropulse/periodization/plannedVolume";
import { CAL_SHARE_HI, CAL_SHARE_HI_REF, CAL_SHARE_IMA, CAL_SHARE_IMA_REF, type HiVar, type ImaVar } from "@/lib/micropulse/periodization/imaStandard";

export type Bi = { en: string; is: string };

export const ENOUGH_VARS = ["imaAccel", "imaDecel", "imaCod", "hsr", "sprint", "longRuns", "longRunsMp", "frDistance", "strideHi"] as const;
export type EnoughVar = (typeof ENOUGH_VARS)[number];
export type VarValues = Record<EnoughVar, number | null>;

/**
 * Shown, never judged. Long-run distance and strides include multi-minute jogs (top Free Running band 30–1000 s),
 * which a training's warm-up has and a match hardly does, so against the match they would make a session look
 * fuller than it was. The long-run COUNT barely moves (one jog = one run) and stays judged.
 */
export const CONTEXT_ONLY_VARS: readonly EnoughVar[] = ["longRuns", "longRunsMp", "frDistance", "strideHi"];
export const isContextOnly = (k: EnoughVar): boolean => CONTEXT_ONLY_VARS.includes(k);
/** The variables that can decide a verdict. */
export const JUDGED_VARS: readonly EnoughVar[] = ENOUGH_VARS.filter((k) => !isContextOnly(k));

export const ENOUGH_LABEL: Record<EnoughVar, Bi> = {
  imaAccel: { en: "Accelerations", is: "Hraðaaukningar" },
  imaDecel: { en: "Braking", is: "Hemlun" },
  imaCod: { en: "Changes of direction", is: "Stefnubreytingar" },
  hsr: { en: "High-speed running", is: "Háhraðahlaup" },
  sprint: { en: "Sprint distance", is: "Sprettvegalengd" },
  longRuns: { en: "Long runs", is: "Löng hlaup" },
  longRunsMp: { en: "Long runs at match pace", is: "Löng hlaup á leikhraða" },
  frDistance: { en: "Long-run distance", is: "Vegalengd í löngum hlaupum" },
  strideHi: { en: "Long-run strides", is: "Skref í löngum hlaupum" },
};

/** The sensor term behind each plain label — shown in tooltips / details only. */
export const ENOUGH_TECH: Record<EnoughVar, string> = {
  imaAccel: "IMA accelerations (count)",
  imaDecel: "IMA decelerations (count)",
  imaCod: "IMA change of direction, left + right, all intensities (count)",
  hsr: "GPS distance in velocity bands 5–6 (m) — high-speed running; needs GPS",
  sprint: "GPS distance in velocity band 6 (m) — sprinting; needs GPS",
  longRuns: "IMA Free Running bouts = number of continuous runs ≥18 s, jogs included — inertial, so it exists indoors",
  longRunsMp: "Of those, runs whose average pace is 11 km/h or faster (ima_fr_ge18_mp_event_count) — needs GPS",
  frDistance: "IMA Free Running distance in continuous runs ≥18 s (m), jogs included — not sprinting",
  strideHi: "IMA Stride count in continuous runs ≥18 s, jogs included — not sprint strides",
};

/** Unit noun for "~N more … per player". */
export const ENOUGH_UNIT: Record<EnoughVar, Bi> = {
  imaAccel: { en: "accelerations", is: "hraðaaukningar" },
  imaDecel: { en: "braking actions", is: "hemlanir" },
  imaCod: { en: "changes of direction", is: "stefnubreytingar" },
  hsr: { en: "m of high-speed running", is: "m háhraðahlaups" },
  sprint: { en: "m of sprinting", is: "m spretthlaups" },
  longRuns: { en: "long runs", is: "löng hlaup" },
  longRunsMp: { en: "long runs at match pace", is: "löng hlaup á leikhraða" },
  frDistance: { en: "m in long runs", is: "m í löngum hlaupum" },
  strideHi: { en: "strides in long runs", is: "skref í löngum hlaupum" },
};

/**
 * How a variable's single-session share scales with the day's load (share = (matchPct/100)^e).
 * All read the periodization hub's KPI_TAPER_EXPONENT (one source for plan and review). The IMA running pair
 * (long runs at match pace, Nov 2026) tapers at e=1.2 for both metres and strides: the old flat stride taper
 * (e=0.7, "~60% of a match on MD-1") was the jogs. Context-only here, never judged. Long runs as a COUNT
 * follow the day's load one to one (e=1.0): Breiðablik 2026 medians of own-match share were 64 / 55 / 47 /
 * 39% on MD-5 / -4 / -2 / -1 against planned 60 / 68 / 50 / 32%.
 */
export const SESSION_SHARE_EXPONENT: Record<EnoughVar, number> = {
  imaAccel: KPI_TAPER_EXPONENT.imaAccel ?? 0.9,
  imaDecel: KPI_TAPER_EXPONENT.imaDecel ?? 1.0,
  imaCod: KPI_TAPER_EXPONENT.imaCod ?? 1.1,
  hsr: KPI_TAPER_EXPONENT.velocityBand5 ?? 1.5,
  sprint: KPI_TAPER_EXPONENT.velocityBand6 ?? 2.2,
  longRuns: 1.0,
  longRunsMp: 1.0,
  frDistance: KPI_TAPER_EXPONENT.imaFrDistance ?? 1.2,
  strideHi: KPI_TAPER_EXPONENT.imaStrideHi ?? 1.2,
};

export const ENOUGH_CITATIONS = [
  "Buchheit et al. 2024 — microcycle principles (practitioner report; the MD-day shares are MicroPulse's)",
  "Martín-García et al. 2018 — load across the microcycle",
  "Stevens et al. 2017 — training load relative to match load (incl. high-speed running per MD-day)",
  "Harper 2022 — braking / change-of-direction loading",
  "Training:match ratios — PMC6747517",
];

/**
 * Football Movement Profile (Catapult, inertial — it exists indoors): seconds the sensor classed as each movement
 * type. Shown beside the verdict, NEVER judged, and kept out of ENOUGH_VARS on purpose (that list drives targets,
 * the week-so-far line and what counts as a session). No study gives a share of a match per day-type for these
 * bands, so there is nothing honest to judge against; the coach sees time and % of the player's own match.
 * The three bands Train like you Play reads (fmp_run_high / fmp_dyn_high / fmp_dyn_med), plus Running Medium (coach asked
 * for it as a fourth band the same day). Coach asked 2026-11-28.
 */
export const FMP_BANDS = ["runHigh", "runMed", "dynHigh", "dynMed"] as const;
export type FmpBand = (typeof FMP_BANDS)[number];
export type FmpValues = Record<FmpBand, number | null>;
export const FMP_LABEL: Record<FmpBand, Bi> = {
  runHigh: { en: "Fast running in a line", is: "Hratt hlaup í beinni línu" },
  runMed: { en: "Moderate-pace running in a line", is: "Miðlungshratt hlaup í beinni línu" },
  dynHigh: { en: "Sharp speed changes and turns", is: "Snarpar hraðabreytingar og stefnubreytingar" },
  dynMed: { en: "Moderate speed changes and turns", is: "Miðlungs hraðabreytingar og stefnubreytingar" },
};
export const FMP_TECH: Record<FmpBand, string> = {
  runHigh: "Catapult Football Movement Profile — Running High (seconds): running and sprinting in a line",
  runMed: "Catapult Football Movement Profile — Running Medium (seconds): moderate-pace running in a line",
  dynHigh: "Catapult Football Movement Profile — Dynamic High (seconds): sharp changes of direction, accelerations, braking",
  dynMed: "Catapult Football Movement Profile — Dynamic Medium (seconds): moderate changes of direction, accelerations, braking",
};
/** Fewer players with the bands than this = no movement-profile block (a median of one or two says little). */
export const MIN_FMP_PLAYERS = 3;
export const FMP_SOURCE = "Catapult Football Movement Profile — the vendor's movement classification (shown, not judged)";

export type FmpCompare = { key: FmpBand; actualS: number | null; matchS: number | null; pctOfMatch: number | null };
/** Squad medians of the players in the team pool who have the bands. */
export type MovementProfile = { bands: FmpCompare[]; players: number };

export const compareFmp = (key: FmpBand, actual: number | null, match: number | null): FmpCompare => ({
  key,
  actualS: actual == null ? null : Math.round(actual),
  matchS: match == null ? null : Math.round(match),
  pctOfMatch: actual != null && match != null && match > 0 ? Math.round((actual / match) * 100) : null,
});

/** The share of a match a session on this MD-day should deliver for one variable (0–1). */
export function dayShare(key: EnoughVar, matchPct: number): number {
  const f = Math.max(0, Math.min(1.2, matchPct / 100));
  return Math.pow(f, SESSION_SHARE_EXPONENT[key]);
}

/**
 * The planned day-type (from the coach's Week setup / Meso block). It decides WHICH movement types a
 * session is judged on, and HOW BIG the target is (see targetShare). Mechanical, Mixed and Activation days are
 * judged on braking / accelerations / changes of direction; Locomotive days on high-speed running and sprint
 * distance (running is the job). Top-up (MD+1): starters recover, low-minute players are judged against a top-up
 * target. Long runs are never judged (CONTEXT_ONLY_VARS).
 */
export type EnoughDayType = "mechanical" | "locomotive" | "mixed" | "activation" | "topup";
export const DAY_TYPE_LABEL: Record<EnoughDayType, Bi> = {
  mechanical: { en: "Mechanical", is: "Mechanical" },
  locomotive: { en: "Locomotive", is: "Locomotive" },
  mixed: { en: "Mixed", is: "Mixed" },
  activation: { en: "Activation", is: "Virkjun" },
  topup: { en: "Top-up", is: "Uppbót" },
};
const MECHANICAL_VARS: readonly EnoughVar[] = ["imaAccel", "imaDecel", "imaCod"];
export const DAY_FOCUS: Record<EnoughDayType, readonly EnoughVar[]> = {
  mechanical: MECHANICAL_VARS,
  locomotive: ["hsr", "sprint"],
  mixed: MECHANICAL_VARS, activation: MECHANICAL_VARS, topup: MECHANICAL_VARS,
};
/** A planned day-type from a Meso focus label / Week-setup stimulus / legacy intent token. Pure. */
export function dayTypeFromText(text: string | null | undefined): EnoughDayType | null {
  const f = String(text ?? "").toUpperCase();
  if (!f) return null;
  if (f.includes("ACTIVATION")) return "activation";
  if (f.includes("TOP-UP") || f.includes("TOPUP") || f.includes("TOP UP") || f.includes("RECOVERY")) return "topup";
  if (f.includes("MECHANICAL") || f.includes("FORCE")) return "mechanical";
  if (f.includes("LOCOMOTIVE") || f.includes("VELOCITY") || f.includes("NEURAL") || f.includes("SPEED")) return "locomotive";
  if (f.includes("MIXED") || f.includes("TECHNICAL") || f.includes("POLISH") || f.includes("CALM")) return "mixed";
  return null;
}

/** The Acc/Dec/CoD variables, which share the Meso calendar's research standard. */
const IMA_STANDARD_VAR: Partial<Record<EnoughVar, ImaVar>> = { imaAccel: "accel", imaDecel: "decel", imaCod: "cod" };
/** High-speed running and sprint, which share the Week plan's standard (CAL_SHARE_HI). */
const HI_STANDARD_VAR: Partial<Record<EnoughVar, HiVar>> = { hsr: "hsr", sprint: "sprint" };
export type TargetBasis = "day_type" | "md";

/**
 * The share of a match this session should deliver for one variable, and what set it. Acc/Dec/CoD with a
 * planned day-type read the same CAL_SHARE_IMA the Meso calendar plans from, high-speed running and sprint the
 * CAL_SHARE_HI the Week plan plans from, so plan and review agree. Long runs stay on the MD-day taper (shown only),
 * as does everything on a day with no planned day-type. Pure.
 */
export function targetShare(key: EnoughVar, matchPct: number, dayType: EnoughDayType | null): { share: number; basis: TargetBasis } {
  const v = IMA_STANDARD_VAR[key];
  if (v && dayType) return { share: CAL_SHARE_IMA[dayType][v], basis: "day_type" };
  const h = HI_STANDARD_VAR[key];
  if (h && dayType) return { share: CAL_SHARE_HI[dayType][h], basis: "day_type" };
  return { share: dayShare(key, matchPct), basis: "md" };
}

/** Long-run target for low-minute players on MD+1 (share of a match; shown only). Acc/Dec/CoD use CAL_SHARE_IMA.topup, HSR / sprint CAL_SHARE_HI.topup. */
export const TOPUP_MATCH_PCT = 40;
/** Minutes in the last match at/above which a player is a starter recovering on a top-up day. */
export const STARTER_MINUTES = 60;

export type EnoughPlayerInput = {
  playerId: string;
  name: string;
  actual: VarValues;
  /** The player's match reference (median of near-full matches) — own, or the team's when thin. */
  matchRef: VarValues;
  refSource: "own" | "team";
  refMatches: number;
  /** Trained clearly less than the squad (left early / modified) — shown, not judged in the team verdict. */
  partial: boolean;
  /** Sum of this player's training since the last match, up to and including this session. */
  weekActual?: VarValues | null;
  /** Minutes in the most recent match (top-up days: >= STARTER_MINUTES = recovering, not judged). */
  lastMatchMinutes?: number | null;
  /** Football Movement Profile seconds: this session and the player's match reference. Shown, never judged. */
  fmp?: { actual: FmpValues; matchRef: FmpValues } | null;
};

export type EnoughInput = {
  sessionDate: string;
  mdLabel: string | null;
  /** planSessionLoad matchPct for the day; null when no MD context could be resolved. */
  matchPct: number | null;
  mdSource: "week_setup" | "fixtures" | null;
  isMatchDay: boolean;
  squadSize: number;
  players: EnoughPlayerInput[];
  /** Each training day since the last match, incl. this session (for "week so far"). */
  weekDays?: Array<{ matchPct: number; dayType: EnoughDayType | null }> | null;
  /** The planned day-type and where it came from (null = unknown: Acc/Dec/CoD judged, MD-only). */
  dayType?: EnoughDayType | null;
  dayTypeSource?: "week_setup" | "meso" | "md" | null;
};

export type VarCompare = {
  key: EnoughVar;
  actual: number | null;
  matchRef: number | null;
  dayTarget: number | null;
  pctOfMatch: number | null;
  pctOfTarget: number | null;
  /** The day's target as a share of a match (0–100), and what set it. */
  targetPct: number | null;
  basis: TargetBasis;
  status: PvaStatus;
  /** Part of today's day-type focus (judged). False = shown for context, not judged. */
  focus: boolean;
};

export type PlayerVerdict = "enough" | "partly" | "short" | "partial_session" | "recovery" | "no_data";
export type PlayerEnough = {
  playerId: string; name: string; verdict: PlayerVerdict;
  byVar: Record<EnoughVar, VarCompare>; shortOn: EnoughVar[];
  refSource: "own" | "team"; refMatches: number; partial: boolean;
  /** Top-up day: played >= STARTER_MINUTES in the last match, so recovering and not judged. */
  recovering: boolean; lastMatchMinutes: number | null;
  /** Football Movement Profile vs the player's own match (null = no FMP reading). Shown, never judged. */
  fmp?: FmpCompare[] | null;
};

export type TeamVerdict = "yes" | "mostly" | "no";
export type EnoughState = "ok" | "match_day" | "no_md" | "no_reference" | "no_session" | "not_available";

export type WeekVar = { key: EnoughVar; pctOfTarget: number | null; status: PvaStatus; timesMatch: number | null; targetTimesMatch: number };

export type SessionEnough = {
  state: EnoughState;
  sessionDate: string | null;
  mdLabel: string | null;
  matchPct: number | null;
  /** The planned day-type used to pick the judged movement types (null = Acc/Dec/CoD, MD-only). */
  dayType: EnoughDayType | null;
  dayTypeSource: "week_setup" | "meso" | "md" | null;
  /** One plain line on what today's day-type is judged on (null when unknown). */
  focusNote: Bi | null;
  verdict: TeamVerdict | null;
  headline: Bi;
  facts: Bi[];
  counterfactual: Bi | null;
  overNote: Bi | null;
  team: VarCompare[];
  players: PlayerEnough[];
  week: { sessions: number; vars: WeekVar[] } | null;
  confidence: { level: "high" | "moderate" | "low"; judged: number; squad: number; ownRef: number; mdSource: "week_setup" | "fixtures" | null; note: Bi };
  citations: string[];
  /** Football Movement Profile beside the verdict (null = too few players with the bands). Never judged. */
  movementProfile?: MovementProfile | null;
};

const isShort = (s: PvaStatus) => s === "under" || s === "well_under";
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r0 = (n: number | null) => (n == null ? null : Math.round(n));
const listBi = (keys: EnoughVar[], lang: "en" | "is"): string => {
  const names = keys.map((k) => ENOUGH_LABEL[k][lang].toLowerCase());
  if (names.length <= 1) return names.join("");
  const and = lang === "en" ? "and" : "og";
  return `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`;
};

/**
 * Verdict from a set of per-variable statuses — same rule for a player and for the team. When only one variable
 * could be judged (Locomotive with no sprint reading) it decides alone: under → partly, well under → short.
 */
export function verdictOf(statuses: PvaStatus[], minJudged = 2): "enough" | "partly" | "short" | null {
  const judged = statuses.filter((s) => s !== "na");
  if (judged.length < minJudged || judged.length === 0) return null;
  if (judged.length === 1) return judged[0] === "well_under" ? "short" : isShort(judged[0]) ? "partly" : "enough";
  const short = judged.filter(isShort).length;
  const wellUnder = judged.filter((s) => s === "well_under").length;
  if (short === 0) return "enough";
  // "short" = most of the judged set (3 of 5; 2 of 3; both of 2) or two clearly under.
  if (short >= Math.max(2, Math.ceil(judged.length * 0.6)) || wellUnder >= 2) return "short";
  return "partly";
}

function compareVar(key: EnoughVar, actual: number | null, matchRef: number | null, matchPct: number | null, focus = true, dayType: EnoughDayType | null = null): VarCompare {
  const pctOfMatch = actual != null && matchRef != null && matchRef > 0 ? Math.round((actual / matchRef) * 100) : null;
  // No MD context means no verdict at all (the no_md state), whatever the day-type.
  const t = matchPct == null ? null : targetShare(key, matchPct, dayType);
  const dayTarget = matchRef != null && matchRef > 0 && t ? matchRef * t.share : null;
  const { pct, status } = statusOf(dayTarget, actual);
  return { key, actual: r0(actual), matchRef: r0(matchRef), dayTarget: r0(dayTarget), pctOfMatch, pctOfTarget: pct, targetPct: t ? Math.round(t.share * 100) : null, basis: t?.basis ?? "md", status, focus };
}

const EMPTY_CONF = (squad: number): SessionEnough["confidence"] => ({
  level: "low", judged: 0, squad, ownRef: 0, mdSource: null,
  note: { en: "Nothing to judge yet.", is: "Ekkert að meta enn." },
});

/** A non-verdict result (match day, no session, not available…). */
export function emptyEnough(state: Exclude<EnoughState, "ok">, opts?: { sessionDate?: string | null; mdLabel?: string | null; squad?: number }): SessionEnough {
  const H: Record<Exclude<EnoughState, "ok" | "no_md">, Bi> = {
    match_day: { en: "Match day — nothing to judge a training against.", is: "Leikdagur — engin æfing til að meta." },
    no_reference: { en: "Not judged yet — too few matches with movement data to know what a match demands.", is: "Ekki metið enn — of fáir leikir með hreyfigögnum til að vita hvað leikur krefst." },
    no_session: { en: "No captured training session found on or before this date.", is: "Engin skráð æfing fannst á eða fyrir þennan dag." },
    not_available: { en: "Needs Vector Pro movement data (IMA) from a football team.", is: "Þarf Vector Pro hreyfigögn (IMA) frá fótboltaliði." },
  };
  return {
    state, sessionDate: opts?.sessionDate ?? null, mdLabel: opts?.mdLabel ?? null, matchPct: null,
    dayType: null, dayTypeSource: null, focusNote: null, verdict: null,
    headline: state === "no_md" ? { en: "Not judged — no match context for this day.", is: "Ekki metið — ekkert leikjasamhengi fyrir þennan dag." } : H[state],
    facts: [], counterfactual: null, overNote: null, team: [], players: [], week: null,
    confidence: EMPTY_CONF(opts?.squad ?? 0), citations: ENOUGH_CITATIONS, movementProfile: null,
  };
}

/**
 * The squad's Football Movement Profile for the session: medians over the same pool as the team bars (full sessions,
 * not recovering starters), players with at least one band against a match only. Null under MIN_FMP_PLAYERS. Pure.
 */
/** Squad movement profile: medians over the players who have a % of a match in any band (≥ MIN_FMP_PLAYERS).
 *  One rule for the session card and the Load Intelligence movement-profile page. */
export function squadMovementProfile(lists: Array<FmpCompare[] | null | undefined>): MovementProfile | null {
  const withFmp = lists.filter((l): l is FmpCompare[] => !!l?.some((b) => b.pctOfMatch != null));
  if (withFmp.length < MIN_FMP_PLAYERS) return null;
  const bands = FMP_BANDS.map((key) => {
    const pick = (sel: (c: FmpCompare) => number | null) =>
      median(withFmp.map((l) => { const c = l.find((b) => b.key === key); return c ? sel(c) : null; }).filter((x): x is number => x != null));
    return { key, actualS: r0(pick((c) => c.actualS)), matchS: r0(pick((c) => c.matchS)), pctOfMatch: r0(pick((c) => c.pctOfMatch)) };
  });
  return bands.some((b) => b.pctOfMatch != null) ? { bands, players: withFmp.length } : null;
}
const movementProfileOf = (pool: PlayerEnough[]): MovementProfile | null => squadMovementProfile(pool.map((p) => p.fmp));

export function buildSessionEnough(input: EnoughInput): SessionEnough {
  const { mdLabel, sessionDate } = input;
  if (input.isMatchDay) return emptyEnough("match_day", { sessionDate, mdLabel: "MD", squad: input.squadSize });
  const dayType = input.dayType ?? null;
  const isTopup = dayType === "topup";
  // Top-up: low-minute players are judged against the top-up target, not the MD+1 recovery level
  // (Acc/Dec/CoD via CAL_SHARE_IMA.topup, HSR / sprint via CAL_SHARE_HI.topup in targetShare; long runs via TOPUP_MATCH_PCT).
  const matchPct = isTopup ? Math.max(input.matchPct ?? 0, TOPUP_MATCH_PCT) : input.matchPct;
  const focusSet = new Set<EnoughVar>(DAY_FOCUS[dayType ?? "mixed"]);
  // Three judged types need two readings; Locomotive's pair (HSR, sprint) can stand on one.
  const minJudged = focusSet.size >= 3 ? 2 : 1;
  const dtLabel = dayType ? DAY_TYPE_LABEL[dayType] : null;
  const md = [mdLabel ?? "", dtLabel ? dtLabel.en : ""].filter(Boolean).join(" ");
  const mdIs = [mdLabel ?? "", dtLabel ? dtLabel.is : ""].filter(Boolean).join(" ");

  // ── Per player ───────────────────────────────────────────────────────────
  const players: PlayerEnough[] = input.players.map((p) => {
    const recovering = isTopup && (p.lastMatchMinutes ?? 0) >= STARTER_MINUTES;
    const pct = recovering ? (input.matchPct ?? matchPct) : matchPct;
    const byVar = {} as Record<EnoughVar, VarCompare>;
    // A recovering starter keeps the MD-day's recovery level for display: the top-up target isn't theirs.
    for (const k of ENOUGH_VARS) byVar[k] = compareVar(k, p.actual[k], p.matchRef[k], pct, focusSet.has(k), recovering ? null : dayType);
    const statuses = ENOUGH_VARS.filter((k) => focusSet.has(k)).map((k) => byVar[k].status);
    const v = verdictOf(statuses, minJudged);
    const shortOn = ENOUGH_VARS.filter((k) => focusSet.has(k) && isShort(byVar[k].status));
    const verdict: PlayerVerdict = p.partial ? "partial_session" : recovering ? "recovery" : v ?? "no_data";
    // Movement profile: shown beside, never part of the verdict above.
    const fmp = p.fmp && FMP_BANDS.some((b) => p.fmp!.actual[b] != null)
      ? FMP_BANDS.map((b) => compareFmp(b, p.fmp!.actual[b], p.fmp!.matchRef[b]))
      : null;
    return { playerId: p.playerId, name: p.name.trim(), verdict, byVar, shortOn, refSource: p.refSource, refMatches: p.refMatches, partial: p.partial, recovering, lastMatchMinutes: p.lastMatchMinutes ?? null, fmp };
  });
  const judged = players.filter((p) => !p.partial && !p.recovering && p.verdict !== "no_data");
  const recoveringN = players.filter((p) => p.recovering).length;
  const stdPct = (t: EnoughDayType) => Math.round(CAL_SHARE_IMA[t].accel * 100);
  const stdRange = (t: EnoughDayType) => `${Math.round(CAL_SHARE_IMA_REF[t].range[0] * 100)}–${Math.round(CAL_SHARE_IMA_REF[t].range[1] * 100)}%`;
  const hiPct = (v: HiVar) => Math.round(CAL_SHARE_HI.locomotive[v] * 100);
  const hiRange = (v: HiVar) => `${Math.round(CAL_SHARE_HI_REF.locomotive[v].range[0] * 100)}–${Math.round(CAL_SHARE_HI_REF.locomotive[v].range[1] * 100)}%`;
  const topupTarget: Bi = { en: `~${stdPct("topup")}% of a match in accelerations, braking and changes of direction`, is: `~${stdPct("topup")}% af leik í hröðun, hemlun og stefnubreytingum` };
  const focusNote: Bi | null = dayType === "mechanical"
    ? { en: `Mechanical day: judged on accelerations, braking and changes of direction, against about ${stdPct("mechanical")}% of a match (published range ${stdRange("mechanical")}). Running isn't the job today.`, is: `Mechanical-dagur: metið á hröðun, hemlun og stefnubreytingum, á móti um ${stdPct("mechanical")}% af leik (birt bil ${stdRange("mechanical")}). Hlaup er ekki verkefni dagsins.` }
    : dayType === "locomotive"
      ? { en: `Locomotive day: judged on high-speed running and sprint distance, against about ${hiPct("hsr")}% of his own match (published range ${hiRange("hsr")}). Long runs are shown, not judged: in training most of them are jogs.`, is: `Locomotive-dagur: metið á háhraðahlaupi og sprettvegalengd, á móti um ${hiPct("hsr")}% af hans eigin leik (birt bil ${hiRange("hsr")}). Löng hlaup eru sýnd en ekki metin: á æfingu eru flest þeirra skokk.` }
      : dayType === "mixed" || dayType === "activation"
        ? { en: `${DAY_TYPE_LABEL[dayType].en} day: accelerations, braking and changes of direction are judged against about ${stdPct(dayType)}% of a match (published range ${stdRange(dayType)}).`, is: `${DAY_TYPE_LABEL[dayType].is}-dagur: hröðun, hemlun og stefnubreytingar eru metnar á móti um ${stdPct(dayType)}% af leik (birt bil ${stdRange(dayType)}).` }
      : isTopup && recoveringN === 0
        ? { en: `Top-up day: the players who trained are judged against a top-up target (${topupTarget.en}); starters (${STARTER_MINUTES}+ min last match) would be recovering.`, is: `Uppbótardagur: þeir sem æfðu eru metnir á móti uppbótarmarkmiði (${topupTarget.is}); byrjunarlið (${STARTER_MINUTES}+ mín í síðasta leik) væri í endurheimt.` }
      : isTopup
        ? { en: `Top-up day: ${recoveringN} starter${recoveringN === 1 ? "" : "s"} (${STARTER_MINUTES}+ min last match) recovering and not judged; the rest judged against a top-up target (${topupTarget.en}).`, is: `Uppbótardagur: ${recoveringN} byrjunarliðsmenn (${STARTER_MINUTES}+ mín í síðasta leik) í endurheimt og ekki metnir; hinir metnir á móti uppbótarmarkmiði (${topupTarget.is}).` }
        : null;
  const anyRef = input.players.some((p) => ENOUGH_VARS.some((k) => (p.matchRef[k] ?? 0) > 0));
  if (!anyRef) return emptyEnough("no_reference", { sessionDate, mdLabel, squad: input.squadSize });

  // ── Team: median across fully-participating players ─────────────────────────
  const pool = judged.length ? judged : players.filter((p) => !p.partial && !p.recovering);
  const team: VarCompare[] = ENOUGH_VARS.map((k) => {
    const pick = (sel: (c: VarCompare) => number | null) => median(pool.map((p) => sel(p.byVar[k])).filter((x): x is number => x != null));
    const pctT = pick((c) => c.pctOfTarget);
    const status: PvaStatus = pctT == null ? "na" : statusOf(100, pctT).status;
    const t = matchPct == null ? null : targetShare(k, matchPct, dayType);
    return { key: k, actual: r0(pick((c) => c.actual)), matchRef: r0(pick((c) => c.matchRef)), dayTarget: r0(pick((c) => c.dayTarget)), pctOfMatch: r0(pick((c) => c.pctOfMatch)), pctOfTarget: r0(pctT), targetPct: t ? Math.round(t.share * 100) : null, basis: t?.basis ?? "md", status, focus: focusSet.has(k) };
  });
  const movementProfile = movementProfileOf(pool);
  const citations = movementProfile ? [...ENOUGH_CITATIONS, FMP_SOURCE] : ENOUGH_CITATIONS;

  // ── Confidence ──────────────────────────────────────────────────────────────
  const squad = Math.max(input.squadSize, players.length);
  const ownRef = judged.filter((p) => p.refSource === "own").length;
  const cov = squad > 0 ? judged.length / squad : 0;
  const ownShare = judged.length ? ownRef / judged.length : 0;
  const level: SessionEnough["confidence"]["level"] = cov >= 0.6 && ownShare >= 0.6 && input.mdSource ? "high" : cov >= 0.35 && ownShare >= 0.3 ? "moderate" : "low";
  const mdSrc: Bi = input.mdSource === "week_setup" ? { en: "MD-day from your week setup", is: "MD-dagur úr vikuskipulagi" }
    : input.mdSource === "fixtures" ? { en: "MD-day from the fixture list", is: "MD-dagur úr leikjaplani" } : { en: "no MD-day", is: "enginn MD-dagur" };
  const dtSrc: Bi = !dtLabel ? { en: "no planned day-type (accelerations, braking and changes of direction judged)", is: "engin skipulögð dagsgerð (hröðun, hemlun og stefnubreytingar metnar)" }
    : input.dayTypeSource === "week_setup" ? { en: `${dtLabel.en} from your week setup`, is: `${dtLabel.is} úr vikuskipulagi` }
    : input.dayTypeSource === "meso" ? { en: `${dtLabel.en} from the Meso plan`, is: `${dtLabel.is} úr Meso-áætlun` }
    : { en: `${dtLabel.en} (MD+1 default)`, is: `${dtLabel.is} (sjálfgefið á MD+1)` };
  const confidence: SessionEnough["confidence"] = {
    level, judged: judged.length, squad, ownRef, mdSource: input.mdSource,
    note: {
      en: `${judged.length} of ${squad} players judged · ${ownRef} against their own matches, the rest against the team's · ${mdSrc.en} · ${dtSrc.en}.`,
      is: `${judged.length} af ${squad} leikmönnum metnir · ${ownRef} miðað við eigin leiki, hinir við leiki liðsins · ${mdSrc.is} · ${dtSrc.is}.`,
    },
  };

  const partialN = players.filter((p) => p.partial).length;

  // ── No MD context → describe "% of a match", no verdict ───────────────────────
  if (matchPct == null) {
    const pm = team.filter((t) => !isContextOnly(t.key)).map((t) => t.pctOfMatch).filter((x): x is number => x != null);
    const lo = pm.length ? Math.min(...pm) : null, hi = pm.length ? Math.max(...pm) : null;
    return {
      ...emptyEnough("no_md", { sessionDate, mdLabel: null, squad }),
      team, players, confidence, dayType, dayTypeSource: input.dayTypeSource ?? null, focusNote, movementProfile, citations,
      facts: lo != null ? [{
        en: `The session gave ${lo}–${hi}% of a match across the ${pm.length} movement types.`,
        is: `Æfingin gaf ${lo}–${hi}% af leik yfir hreyfiþættina ${pm.length}.`,
      }, {
        en: "Tag the day in Week setup (or add the fixture) and this becomes a yes / no answer.",
        is: "Merktu daginn í vikuskipulagi (eða bættu leiknum við) og þá verður þetta já / nei svar.",
      }] : [],
    };
  }

  // ── Team verdict ────────────────────────────────────────────────────────────
  const tv = verdictOf(team.filter((t) => t.focus).map((t) => t.status), minJudged);
  if (!tv) {
    const out = { ...emptyEnough("no_reference", { sessionDate, mdLabel, squad }), team, players, confidence, dayType, dayTypeSource: input.dayTypeSource ?? null, focusNote, movementProfile, citations };
    // Locomotive with no GPS (indoors): HSR / sprint can't be read, which is not the same as "no match data".
    const noGps = dayType === "locomotive" && team.filter((t) => t.focus).every((t) => t.actual == null);
    return noGps ? { ...out, headline: {
      en: "Not judged — a Locomotive day is judged on high-speed running and sprinting, which need GPS, and this session has no GPS reading (indoors).",
      is: "Ekki metið — Locomotive-dagur er metinn á háhraðahlaupi og sprettum, sem þurfa GPS, og þessi æfing hefur ekkert GPS (innanhúss).",
    } } : out;
  }
  const verdict: TeamVerdict = tv === "enough" ? "yes" : tv === "partly" ? "mostly" : "no";
  const shortVars = team.filter((t) => t.focus && isShort(t.status)).sort((a, b) => (a.pctOfTarget ?? 0) - (b.pctOfTarget ?? 0));
  const judgedVars = team.filter((t) => t.focus && t.status !== "na");

  const headline: Bi = verdict === "yes"
    ? { en: `Yes — the session gave what ${md || "this day"} should.`, is: `Já — æfingin skilaði því sem ${mdIs || "þessi dagur"} á að gefa.` }
    : verdict === "mostly"
      ? { en: `Mostly — short on ${listBi(shortVars.map((t) => t.key), "en")}.`, is: `Að mestu — vantaði upp á ${listBi(shortVars.map((t) => t.key), "is")}.` }
      : { en: `No — a light session for ${md || "this day"} (short on ${shortVars.length} of ${judgedVars.length} movement types).`, is: `Nei — létt æfing miðað við ${mdIs || "þennan dag"} (vantaði upp á ${shortVars.length} af ${judgedVars.length} hreyfiþáttum).` };

  // ── Facts (2–3 plain lines) ──────────────────────────────────────────────────
  const facts: Bi[] = [];
  const weakest = [...judgedVars].sort((a, b) => (a.pctOfTarget ?? 0) - (b.pctOfTarget ?? 0))[0];
  if (weakest) {
    const L = ENOUGH_LABEL[weakest.key];
    facts.push(verdict === "yes"
      ? { en: `Every judged movement type reached the day's target — lowest was ${L.en.toLowerCase()} at ${weakest.pctOfTarget}%.`, is: `Allir metnir hreyfiþættir náðu markmiði dagsins — lægst var ${L.is.toLowerCase()} í ${weakest.pctOfTarget}%.` }
      : { en: `${L.en} reached ${weakest.pctOfTarget}% of what ${md} should give (${weakest.pctOfMatch}% of a match; the day calls for ~${weakest.targetPct}%).`, is: `${L.is} náði ${weakest.pctOfTarget}% af því sem ${mdIs} á að gefa (${weakest.pctOfMatch}% af leik; dagurinn kallar á ~${weakest.targetPct}%).` });
  }
  const clearlyShort = judged.filter((p) => p.verdict === "short").sort((a, b) => b.shortOn.length - a.shortOn.length);
  const partly = judged.filter((p) => p.verdict === "partly");
  const partialTxt: Bi = partialN ? { en: ` ${partialN} with a shortened session are not judged.`, is: ` ${partialN} með styttri æfingu eru ekki metnir.` } : { en: "", is: "" };
  if (clearlyShort.length) {
    const names = clearlyShort.slice(0, 5).map((p) => p.name).join(", ") + (clearlyShort.length > 5 ? " …" : "");
    facts.push({
      en: `${clearlyShort.length} of ${judged.length} players were clearly short: ${names}.${partly.length ? ` ${partly.length} more missed one or two movement types.` : ""}${partialTxt.en}`,
      is: `${clearlyShort.length} af ${judged.length} leikmönnum voru greinilega undir: ${names}.${partly.length ? ` ${partly.length} til viðbótar misstu af einum eða tveimur hreyfiþáttum.` : ""}${partialTxt.is}`,
    });
  } else if (partly.length) {
    facts.push({
      en: `No player was clearly short; ${partly.length} of ${judged.length} missed one or two movement types.${partialTxt.en}`,
      is: `Enginn leikmaður var greinilega undir; ${partly.length} af ${judged.length} misstu af einum eða tveimur hreyfiþáttum.${partialTxt.is}`,
    });
  } else if (judged.length) {
    facts.push({
      en: `All ${judged.length} players with a full session reached it.${partialTxt.en}`,
      is: `Allir ${judged.length} leikmenn með fulla æfingu náðu því.${partialTxt.is}`,
    });
  }

  // ── Week so far ──────────────────────────────────────────────────────────────
  let week: SessionEnough["week"] = null;
  const weekDays = (input.weekDays ?? []).filter((d) => Number.isFinite(d.matchPct) && d.matchPct > 0);
  if (weekDays.length >= 2) {
    const vars: WeekVar[] = ENOUGH_VARS.map((k) => {
      // A top-up day counts at its MD-day recovery level: starters aren't expected to do the top-up.
      const targetTimes = weekDays.reduce((s, d) => s + targetShare(k, d.matchPct, d.dayType === "topup" ? null : d.dayType).share, 0);
      const perPlayer = judged.map((p) => {
        const src = input.players.find((x) => x.playerId === p.playerId);
        const wa = src?.weekActual?.[k] ?? null, ref = src?.matchRef[k] ?? null;
        return wa != null && ref != null && ref > 0 ? wa / ref : null;
      }).filter((x): x is number => x != null);
      const times = median(perPlayer);
      const { pct, status } = statusOf(targetTimes, times);
      return { key: k, pctOfTarget: pct, status, timesMatch: times == null ? null : Math.round(times * 10) / 10, targetTimesMatch: Math.round(targetTimes * 10) / 10 };
    });
    week = { sessions: weekDays.length, vars };
    const wShort = vars.filter((v) => !isContextOnly(v.key) && isShort(v.status));
    const wJudged = vars.filter((v) => !isContextOnly(v.key) && v.status !== "na");
    if (wJudged.length) {
      facts.push(wShort.length === 0
        ? { en: `Week so far (${weekDays.length} sessions since the match): on track on all ${wJudged.length} movement types.`, is: `Vikan hingað til (${weekDays.length} æfingar frá leik): á áætlun í öllum ${wJudged.length} hreyfiþáttum.` }
        : { en: `Week so far (${weekDays.length} sessions since the match): behind on ${listBi(wShort.map((v) => v.key), "en")}.`, is: `Vikan hingað til (${weekDays.length} æfingar frá leik): á eftir í ${listBi(wShort.map((v) => v.key), "is")}.` });
    }
  }

  // ── Counterfactual on the weakest short variable ──────────────────────────────
  let counterfactual: Bi | null = null;
  const cf = shortVars[0];
  if (cf && cf.dayTarget != null && cf.actual != null) {
    const need = Math.max(1, Math.ceil(cf.dayTarget * 0.85 - cf.actual));
    const L = ENOUGH_LABEL[cf.key];
    counterfactual = {
      en: `~${need} more ${ENOUGH_UNIT[cf.key].en} per player would have brought ${L.en.toLowerCase()} up to the day's target${verdict === "mostly" && shortVars.length === 1 ? " — and made this a yes" : ""}.`,
      is: `~${need} fleiri ${ENOUGH_UNIT[cf.key].is} á leikmann hefðu komið ${L.is.toLowerCase()} upp í markmið dagsins${verdict === "mostly" && shortVars.length === 1 ? " — og gert þetta að já" : ""}.`,
    };
  }

  const over = team.filter((t) => t.focus && t.status === "well_over");
  const overNote: Bi | null = over.length ? {
    en: `More ${listBi(over.map((t) => t.key), "en")} than ${md} usually calls for (${over.map((t) => `${t.pctOfTarget}%`).join(", ")} of the day's target) — fine if planned, worth a look close to a match.`,
    is: `Meira af ${listBi(over.map((t) => t.key), "is")} en ${mdIs} kallar venjulega á (${over.map((t) => `${t.pctOfTarget}%`).join(", ")} af markmiði dagsins) — í lagi ef það var ætlunin, vert að skoða nálægt leik.`,
  } : null;

  return {
    state: "ok", sessionDate, mdLabel, matchPct, dayType, dayTypeSource: input.dayTypeSource ?? null, focusNote, verdict, headline,
    facts: facts.slice(0, 3), counterfactual, overNote, team, players, week, confidence, citations, movementProfile,
  };
}

// ── Players who stood out from the squad on this session ──────────────────────
/** Below this share of the squad's median on a movement type (and short of the target) = under. */
export const OUTLIER_UNDER_VS_SQUAD = 0.8;
/** Above this share of the squad's median on a movement type (and well over the target) = over. */
export const OUTLIER_OVER_VS_SQUAD = 1.2;
const OUTLIER_UNDER_PCT = 85, OUTLIER_OVER_PCT = 140, OUTLIER_MIN_VARS = 2;

export type SessionOutlier = {
  playerId: string;
  name: string;
  direction: "under" | "over";
  refMatches: number;
  vars: Array<{ key: EnoughVar; pctOfTarget: number; squadPct: number }>;
  /** How many more of the furthest-short movement type would have reached the day's target (under only). */
  need: { key: EnoughVar; count: number } | null;
};

/**
 * The few players worth naming on Decision Summary: on at least two of the day's judged movement types they
 * missed (or well overshot) the target AND stood out from their own squad. A session that was light for
 * everyone isn't a per-player story, so past one third of the judged players it returns nothing; the team
 * chip already says it. Judged against own matches only (a team reference is too weak to single a player out);
 * shortened sessions and recovering starters are never named. Descriptive, never the readiness colour. Pure.
 */
export function sessionOutliers(enough: SessionEnough | null | undefined): SessionOutlier[] {
  if (!enough || enough.state !== "ok" || !enough.verdict) return [];
  // A squad median of 0 means nobody has that movement type on record, which says nothing about a player.
  const squad = new Map(enough.team.filter((t) => t.focus && (t.pctOfTarget ?? 0) > 0).map((t) => [t.key, t.pctOfTarget as number]));
  const judged = enough.players.filter((p) => !p.partial && !p.recovering && p.verdict !== "no_data");
  const out: SessionOutlier[] = [];
  for (const p of judged) {
    if (p.refSource !== "own") continue;
    const pick = (hit: (pct: number, squadPct: number) => boolean) => [...squad.entries()].flatMap(([key, squadPct]) => {
      const pct = p.byVar[key].pctOfTarget;
      return pct != null && hit(pct, squadPct) ? [{ key, pctOfTarget: pct, squadPct }] : [];
    });
    const under = pick((pct, s) => pct < OUTLIER_UNDER_PCT && pct <= s * OUTLIER_UNDER_VS_SQUAD);
    const over = pick((pct, s) => pct > OUTLIER_OVER_PCT && pct >= s * OUTLIER_OVER_VS_SQUAD);
    const direction = under.length >= OUTLIER_MIN_VARS ? "under" : over.length >= OUTLIER_MIN_VARS ? "over" : null;
    if (!direction) continue;
    const vars = (direction === "under" ? under : over).sort((a, b) => (direction === "under" ? a.pctOfTarget - b.pctOfTarget : b.pctOfTarget - a.pctOfTarget));
    let need: SessionOutlier["need"] = null;
    if (direction === "under") {
      const c = p.byVar[vars[0].key];
      if (c.dayTarget != null && c.actual != null) need = { key: vars[0].key, count: Math.max(1, Math.ceil(c.dayTarget * 0.85 - c.actual)) };
    }
    out.push({ playerId: p.playerId, name: p.name, direction, refMatches: p.refMatches, vars, need });
  }
  return out.length * 3 > judged.length ? [] : out;
}
