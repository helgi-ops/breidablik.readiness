/**
 * ONE source for the pre-season the coach is planning: which window it is, the coach's saved choices for
 * it, which week a date falls in, and the week-by-week load ramp. The Periodization Hub (Pre-season and
 * Macro tabs, PDF), the Week Setup pre-season card and the Weekly Load "plan" target all read through here,
 * so the same week shows the same number everywhere.
 *
 * Pure and deterministic. No new rules: the window is `detectSeasonPhases` + the next opener, the ramp is
 * `preseasonStartRamp`, the meso split is the hub's backwards layout. Descriptive — never the readiness colour.
 */

import { preseasonStartRamp, PRESEASON_WEEK1_BASE, NORMATIVE_MATCH_KPI, NORMATIVE_MATCH_LOAD, type LoadAnchor, type PreseasonWeekTarget } from "./preseasonStart";
import { teamKpiAvg } from "./preseasonKpiMap";
import type { MatchUnit } from "./index";
import type { WeeklyLoadMetricKey } from "../externalLoad/weeklyLoadTypes";

type PhaseLike = { key: string; start: string; end: string; weeks: number };
export type PreseasonWindow = { start: string; weeks: number; end?: string };

const DAY = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** The pre-season to PLAN FOR, relative to today. `detectSeasonPhases` only ever emits ONE pre-season
 *  (the build-up before THIS season's first fixture — in the past once the season is under way). Once
 *  we're in or past the off-season, the pre-season that matters is the NEXT one, which starts when the
 *  off-season ends (= the coach's next-pre-season date, or the shown off-season horizon). Its length is
 *  computed to the NEXT season's first competitive game (`nextFirstFixture`) when the coach has entered it,
 *  else it reuses the detected pre-season's week count. Returns null when there's no pre-season to plan. */
export function upcomingPreseason(phases: PhaseLike[], todayIso: string, nextFirstFixture?: string | null): PreseasonWindow | null {
  const pre = phases.find((p) => p.key === "preseason");
  const off = phases.find((p) => p.key === "offseason");
  if (off && todayIso >= off.start) {
    // Compute to the real opener when known, else fall back to the detected pre-season length.
    if (nextFirstFixture && nextFirstFixture > off.end) {
      const weeks = Math.max(1, Math.round((ms(nextFirstFixture) - ms(off.end)) / (7 * DAY)));
      return { start: off.end, weeks, end: nextFirstFixture };
    }
    return { start: off.end, weeks: Math.max(1, pre?.weeks ?? 10) };
  }
  if (pre) return { start: pre.start, weeks: Math.max(1, pre.weeks), end: pre.end };
  return null;
}

/** 1-based pre-season week a date falls in, or null when it's outside the window. */
export function preseasonWeekOf(dateIso: string, win: PreseasonWindow): number | null {
  if (dateIso < win.start) return null;
  const w = Math.floor((ms(dateIso) - ms(win.start)) / (7 * DAY)) + 1;
  return w >= 1 && w <= win.weeks ? w : null;
}

// Backwards periodization: given the pre-season window length and the coach's game-anchored TAIL blocks
// (lengths of the meso cycles nearest the opener — e.g. a short power/peaking block that ends ON the first
// game), lay out every block so the LAST ends at the opener and the FIRST (base) block absorbs the leftover
// weeks. Tail blocks that would leave < 2 base weeks are dropped from the earliest tail inward. Returns the
// split so the editor can render the flexible base separately from the coach's exact tail.
export const PRE_MIN_BLOCK = 2, PRE_MAX_BLOCK = 8;
export function preseasonMeso(windowWeeks: number, tail: number[], cadence: number): { lens: number[]; base: number[]; tail: number[] } {
  const W = Math.max(1, Math.round(windowWeeks));
  let t = tail.map((n) => Math.max(PRE_MIN_BLOCK, Math.min(PRE_MAX_BLOCK, Math.round(n))));
  let sumTail = t.reduce((s, n) => s + n, 0);
  while (t.length && W - sumTail < PRE_MIN_BLOCK) { sumTail -= t[0]; t = t.slice(1); }
  const baseWeeks = Math.max(0, W - sumTail);
  const base: number[] = [];
  if (baseWeeks > 0) {
    const n = Math.max(1, Math.ceil(baseWeeks / Math.max(2, cadence)));
    for (let k = 0; k < n; k++) base.push(Math.max(2, cadence));
    base[0] = baseWeeks - Math.max(2, cadence) * (n - 1); // earliest block absorbs the remainder
    if (base[0] < PRE_MIN_BLOCK && base.length > 1) { base[1] += base[0]; base.shift(); }
    if (base.length === 1) base[0] = baseWeeks;           // single base block = all the base weeks
  }
  return { lens: [...base, ...t], base, tail: t };
}

// ─── The coach's saved pre-season choices ────────────────────────────────────

export const PRESEASON_DEFAULT_SESSIONS = 4;
export const PRESEASON_DEFAULT_WEEK1 = PRESEASON_WEEK1_BASE;
const SESSION_CHOICES = [3, 4, 5, 6];

/** The overrides keys the pre-season reads (season_plans.overrides, or the API's savedWindow / savedWindowNext). */
export type PreseasonSavedRow = {
  preseasonSessions?: number | null;
  preseasonWeek1Mult?: number | null;
  preWeek1Kpi?: Record<string, number> | null;
  preMesoTail?: number[] | null;
  /** % cut of the light week before the opener (0 = none). */
  preTaperPct?: number | null;
  /** Weekend games are assumed in weeks without an entered game from this day on (ISO); "none" = no assumed games;
   *  unset = from the first entered friendly. */
  preGamesFrom?: string | null;
  /** The coach's per-week assumed game: week Monday (ISO) → day offset 0–6 (Mon–Sun) or null (no game that week). */
  preAssumedGames?: Record<string, number | null> | null;
} | null | undefined;

export type PreseasonSettings = {
  sessionsPerWeek: number;
  week1MatchMultiple: number;
  week1Kpi: Record<string, number>;
  mesoTail: number[] | null;
  /** % cut of the light week before the opener (0 = no light week). */
  taperPct: number;
  /** From this day (ISO) a week without an entered game gets an assumed weekend game. `GAMES_FROM_NONE` = the coach
   *  wants no assumed games; null = not set → from the first entered friendly (the user's rule, 2026-11-25). */
  gamesFrom: string | null;
  /** Week Monday → the day the assumed game is on (0 Mon … 6 Sun), or null = no game that week. A week missing
   *  from the map follows the rule (Saturday from `gamesFrom`). An entered game in the week always wins. */
  assumedGames: Record<string, number | null>;
  /** Which of the above the coach actually saved (the rest are defaults) — "his choice stands". */
  saved: { sessionsPerWeek: boolean; week1MatchMultiple: boolean; week1Kpi: boolean; mesoTail: boolean; taperPct: boolean; gamesFrom: boolean; assumedGames: boolean };
};

/** "Weekend games from" set to none: only the entered games, no assumed Saturday games. */
export const GAMES_FROM_NONE = "none";

/** A saved "weekend games from": an ISO day, `GAMES_FROM_NONE`, or null (not set). */
export function cleanGamesFrom(v: unknown): string | null {
  if (v === GAMES_FROM_NONE) return GAMES_FROM_NONE;
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

/** Clean a saved `preAssumedGames` map: ISO Monday keys, values null or an integer 0–6. Anything else is dropped. */
export function cleanAssumedGames(v: unknown): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || new Date(`${k}T00:00:00Z`).getUTCDay() !== 1) continue;
    if (x === null) out[k] = null;
    else if (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 6) out[k] = x;
  }
  return out;
}

/** Normalise one saved row to the settings the ramp uses (same clamps the hub applies on load). */
export function preseasonSettingsFrom(row: PreseasonSavedRow): PreseasonSettings {
  const r = row ?? {};
  const sessOk = typeof r.preseasonSessions === "number" && SESSION_CHOICES.includes(r.preseasonSessions);
  const w1Ok = typeof r.preseasonWeek1Mult === "number" && Number.isFinite(r.preseasonWeek1Mult);
  const kpi: Record<string, number> = {};
  if (r.preWeek1Kpi && typeof r.preWeek1Kpi === "object") {
    for (const [k, v] of Object.entries(r.preWeek1Kpi)) if (typeof v === "number" && Number.isFinite(v) && v > 0) kpi[k] = v;
  }
  const tpOk = typeof r.preTaperPct === "number" && Number.isFinite(r.preTaperPct);
  const gamesFrom = cleanGamesFrom(r.preGamesFrom);
  const assumedGames = cleanAssumedGames(r.preAssumedGames);
  const tail = Array.isArray(r.preMesoTail) ? r.preMesoTail.filter((n) => typeof n === "number" && Number.isFinite(n)) : [];
  return {
    sessionsPerWeek: sessOk ? (r.preseasonSessions as number) : PRESEASON_DEFAULT_SESSIONS,
    week1MatchMultiple: w1Ok ? Math.max(0.5, Math.min(3, r.preseasonWeek1Mult as number)) : PRESEASON_DEFAULT_WEEK1,
    week1Kpi: kpi,
    mesoTail: tail.length ? tail : null,
    taperPct: tpOk ? clampTaperPct(r.preTaperPct as number) : PRESEASON_DEFAULT_TAPER_PCT,
    gamesFrom,
    assumedGames,
    saved: { sessionsPerWeek: sessOk, week1MatchMultiple: w1Ok, week1Kpi: Object.keys(kpi).length > 0, mesoTail: tail.length > 0, taperPct: tpOk, gamesFrom: gamesFrom != null, assumedGames: Object.keys(assumedGames).length > 0 },
  };
}

type PlanYears = { seasonYear: number; nextSeasonYear?: number | null; phases: PhaseLike[] };

/** True when the pre-season being planned belongs to the NEXT season row (the hub's `upcomingYear`).
 *  That is only the case when the window shown IS the next one: `upcomingPreseason` returns the off-season →
 *  next-opener window once today is in or past the viewed season's off-season. Before that (a season viewed
 *  ahead of time, e.g. 2027 in Nov 2026) the shown pre-season is that season's OWN, so its choices live in its
 *  own row. Read and write must pick the same row, or an edit is saved where the page never reads it back
 *  (the 2028-row bug, 2026-11-28). */
export function plansNextSeason(plan: PlanYears, todayIso: string): boolean {
  if (plan.nextSeasonYear == null || plan.nextSeasonYear === plan.seasonYear) return false;
  const off = plan.phases.find((p) => p.key === "offseason");
  return !!off && todayIso >= off.start;
}

/** The season row whose overrides hold the planned pre-season's choices. */
export function preseasonSeasonYear(plan: PlanYears, todayIso: string): number {
  return plansNextSeason(plan, todayIso) ? plan.nextSeasonYear! : plan.seasonYear;
}

/** The planned pre-season's settings from the periodization API echo (savedWindow = loaded season,
 *  savedWindowNext = the season the upcoming pre-season opens). Mirrors the hub's psSess / psW1 pick. */
export function preseasonSettingsForPlan(
  plan: PlanYears,
  todayIso: string,
  savedWindow: PreseasonSavedRow,
  savedWindowNext: PreseasonSavedRow,
): PreseasonSettings {
  return preseasonSettingsFrom(plansNextSeason(plan, todayIso) ? savedWindowNext : savedWindow);
}

export type PreseasonForDate = {
  window: PreseasonWindow;
  settings: PreseasonSettings;
  /** 1-based week `date` falls in, or null when it's outside the window. */
  weekIndex: number | null;
  /** "upcoming" = the pre-season the hub plans; "current" = this season's own (past) pre-season. */
  which: "upcoming" | "current";
};

/** Which pre-season a date belongs to, with the coach's settings for it. The planned (upcoming) pre-season
 *  is the default — exactly what the hub's Pre-season tab shows. A date inside THIS season's own, already
 *  past pre-season reads that window with this season's saved row instead. */
export function preseasonForDate(input: {
  phases: PhaseLike[];
  seasonYear: number;
  nextSeasonYear?: number | null;
  nextFirstFixture?: string | null;
  today: string;
  date: string;
  savedWindow: PreseasonSavedRow;
  savedWindowNext: PreseasonSavedRow;
}): PreseasonForDate | null {
  const up = upcomingPreseason(input.phases, input.today, input.nextFirstFixture);
  if (!up) return null;
  const pre = input.phases.find((p) => p.key === "preseason");
  if (pre && pre.start !== up.start) {
    const cur: PreseasonWindow = { start: pre.start, weeks: Math.max(1, pre.weeks), end: pre.end };
    const w = preseasonWeekOf(input.date, cur);
    if (w != null) return { window: cur, settings: preseasonSettingsFrom(input.savedWindow), weekIndex: w, which: "current" };
  }
  return {
    window: up,
    settings: preseasonSettingsForPlan({ seasonYear: input.seasonYear, nextSeasonYear: input.nextSeasonYear, phases: input.phases }, input.today, input.savedWindow, input.savedWindowNext),
    weekIndex: preseasonWeekOf(input.date, up),
    which: "upcoming",
  };
}

// ─── The load anchor + ramp ──────────────────────────────────────────────────

export type PreseasonAnchor = {
  kpi: Partial<Record<WeeklyLoadMetricKey, number>>;
  matchLoad: number | null;
  anchor: LoadAnchor;
  /** The team has its own match KPIs (else the normative reference is used, low confidence). */
  hasOwnKpi: boolean;
};

/** What the ramp is anchored on: the team's own near-full match unit (with IMA KPIs), else the normative
 *  reference (adult football; a starting point the coach adjusts), labelled sRPE-only when that's all there is. */
export function preseasonAnchor(input: { matchUnits: MatchUnit[]; matchLoad: number | null; matchSrpe: number | null; loadSource: string }): PreseasonAnchor {
  const raw = teamKpiAvg(input.matchUnits, { ima: true });
  const hasOwnKpi = raw.totalPlayerLoad != null && Number.isFinite(raw.totalPlayerLoad);
  if (hasOwnKpi) return { kpi: raw, matchLoad: raw.totalPlayerLoad ?? input.matchLoad, anchor: "match_this_season", hasOwnKpi };
  return {
    kpi: NORMATIVE_MATCH_KPI as Partial<Record<WeeklyLoadMetricKey, number>>,
    matchLoad: NORMATIVE_MATCH_LOAD,
    anchor: input.loadSource === "srpe" && input.matchSrpe != null ? "srpe_only" : "normative",
    hasOwnKpi,
  };
}

/** The week-by-week pre-season load ramp for a window + the coach's settings. */
export function preseasonRamp(a: PreseasonAnchor, matchSrpe: number | null, weeks: number, s: Pick<PreseasonSettings, "sessionsPerWeek" | "week1MatchMultiple" | "week1Kpi"> & { taperPct?: number }): PreseasonWeekTarget[] {
  const n = Math.max(1, Math.round(weeks));
  const pct = clampTaperPct(s.taperPct ?? PRESEASON_DEFAULT_TAPER_PCT);
  // The last week before the opener is LIGHT (a taper — the coach's call, 2026-11-25): the build peaks the week
  // before, then the taper week cuts it. Short pre-seasons (< 3 weeks) or a 0% cut keep the straight build.
  const taper = n >= 3 && pct > 0;
  const build = preseasonStartRamp({
    matchTypicalLoad: a.matchLoad, matchKpiAvg: a.kpi, matchSrpeAu: matchSrpe,
    sessionsPerWeek: s.sessionsPerWeek, preseasonWeeks: taper ? n - 1 : n, week1MatchMultiple: s.week1MatchMultiple,
    anchor: a.anchor, week1KpiOverride: s.week1Kpi,
  });
  if (!taper) return build;
  return [...build, taperWeek(build[build.length - 1], n, pct)];
}

/** Default cut of the light week before the opener, in % of the peak week: the calendar's standard unload week
 *  (×0.6, the no-goal deload) — the coach's pick on 2026-11-25. The coach can change it (0 = no light week). */
export const PRESEASON_DEFAULT_TAPER_PCT = 40;
/** The research range shown next to it: Bosquet 2007 (meta-analysis) — the best taper cuts training volume by
 *  41–60% and keeps intensity. The coach's input is capped at the top of that range. */
export const PRESEASON_TAPER_RESEARCH: [number, number] = [41, 60];
export function clampTaperPct(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(PRESEASON_TAPER_RESEARCH[1], Math.round(v))) : PRESEASON_DEFAULT_TAPER_PCT;
}

/** The taper week = the peak week cut by ONE factor for the whole week. Every variable keeps its own research
 *  share of the week (sprint < HSR < distance ≈ decel ≤ accel — the training:match ratios of Clemente 2019c and
 *  Gualtieri 2023 behind KPI_TAPER_EXPONENT), so the taper never turns that order round. */
export function taperWeek(peak: PreseasonWeekTarget, weekIndex: number, pct = PRESEASON_DEFAULT_TAPER_PCT): PreseasonWeekTarget {
  const cut = clampTaperPct(pct), f = 1 - cut / 100;
  const r = (v: number | null) => (v == null ? null : Math.round(v * f));
  const byKpi: Partial<Record<string, number>> = {};
  for (const [k, v] of Object.entries(peak.byKpi)) if (typeof v === "number") byKpi[k] = Math.round(v * f);
  const mult = peak.multipleOfMatch == null ? null : Math.round(peak.multipleOfMatch * f * 100) / 100;
  return {
    ...peak, weekIndex, taper: true, multipleOfMatch: mult,
    weeklyLoadTarget: r(peak.weeklyLoadTarget), perSessionLoad: r(peak.perSessionLoad), sRpeAuTarget: r(peak.sRpeAuTarget), byKpi,
    note: {
      en: `Week ${weekIndex} — light week before the opener (~${mult}× a match): the peak week −${cut}%, every variable keeps its own share.`,
      is: `Vika ${weekIndex} — létt vika fyrir fyrsta leik (~${mult}× leik): toppvikan −${cut}%, hver breyta heldur sínu hlutfalli.`,
    },
  };
}
