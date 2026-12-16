/**
 * The drills of one session for the Post-Training report: how much load each drill (and each set of it) carried,
 * where the day's judged movement came from, how the sets changed, the plan against what was run, and the players
 * who stood out. Built from the per-player Catapult period rows (player_drill_load).
 *
 * Shown, never judged — no study gives a target per drill, so there is no verdict colour here, and it is never the
 * readiness colour. Pure; the loader reads the rows.
 */
import { parsePeriodCode, ranDifferentlyText, setsSummary, type ActualSpec, type SetsSummary } from "@/lib/micropulse/drillCatalogue";
import { isWarmupPeriod, summarizePeriods, MATCHED_TARGET_PCT } from "@/lib/micropulse/drillActuals/unmatched";
import { statusOf, type PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { positionGroup } from "@/lib/micropulse/positionStyle";
import { ENOUGH_LABEL, OUTLIER_OVER_VS_SQUAD, OUTLIER_UNDER_VS_SQUAD, type Bi, type EnoughVar } from "@/lib/micropulse/sessionEnough";
import { drillExplosive, drillKind, KIND_LABEL, type DrillKind } from "@/lib/micropulse/explosiveEfforts";
import type { PlannedStimulus, StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";
import type { DrillWhy } from "@/lib/micropulse/drillIntensity/why";
import { HR_METHOD, combineSamples, hottestDrillFact, hrSampleOf, squadHr, type HrRead, type HrSample, type PlayerHrMax } from "./hr";

/** One player's row for one period (player_drill_load). */
export type DrillLoadRow = {
  player_id: string;
  period_norm: string;
  period_name: string | null;
  period_order: number | null;
  drill_id: string | null;
  drill_code: string | null;
  bout_no: number | null;
  matched_by: string | null;
  duration_min: number | null;
  player_load: number | null;
  distance_m: number | null;
  vel_b5: number | null;
  vel_b6: number | null;
  max_velocity: number | null;
  ima_accel: number | null;
  ima_decel: number | null;
  ima_cod_total: number | null;
  long_runs: number | null;
  /** IMA by intensity, for the hard movements (drillIntensity/hardIma): null = 0 or not sent. `high_ima` = changes of
   *  direction in the high band. */
  ima_accel_low?: number | null; ima_accel_med?: number | null; ima_accel_high?: number | null;
  ima_decel_low?: number | null; ima_decel_med?: number | null; ima_decel_high?: number | null;
  ima_cod_low?: number | null; ima_cod_med?: number | null; high_ima?: number | null;
  /** Catapult Explosive Efforts in the period — band 3 only (null = not sent; filled from 2026-12-01). */
  explosive_efforts?: number | null;
  /** Catapult Explosive Efforts (B2) in the period (from 2026-12-09). The report reads B2 + B3. */
  explosive_efforts_b2?: number | null;
  /** Catapult FMP seconds in the period: fast running in a line, sharp speed changes and turns (from February 2026). */
  fmp_running_high_s?: number | null;
  fmp_dynamic_high_s?: number | null;
  /** Heart rate in the period (belt worn); absent/null = no reading. Filled from 2026-12-01. */
  avg_heart_rate?: number | null;
  max_heart_rate?: number | null;
  pct_avg_heart_rate?: number | null;
  hr_zone_1_time_s?: number | null;
  hr_zone_2_time_s?: number | null;
  hr_zone_3_time_s?: number | null;
  hr_zone_4_time_s?: number | null;
  hr_zone_5_time_s?: number | null;
  hr_zone_6_time_s?: number | null;
  hr_zone_7_time_s?: number | null;
  hr_zone_8_time_s?: number | null;
};

export type LibDrill = {
  id: string;
  drill_name: string;
  drill_code: string | null;
  player_load: number | null;
  duration_min: number | null;
  rest_between_reps_s: number | null;
  /** Library category (ssg, possession, warmup, …) — decides the drill kind. */
  category?: string | null;
  field_length_m?: number | null;
  field_width_m?: number | null;
  outfield_players?: number | null;
  neutrals?: number | null;
  total_players?: number | null;
  area_per_player_m2?: number | null;
  /** Areas of that size with a run across between them (null = one area). */
  transfer_areas?: number | null;
  /** Library type (mechanical / mixed / locomotive / technical) and format, for the planned type. */
  stimulus_type?: string | null;
  drill_format?: string | null;
};

export type PlanItem = { drill_id: string; drill_name: string; sets: number; actual_spec?: ActualSpec | null };
export type ReportPlayer = { id: string; name: string; position: string | null };

export const METRIC_KEYS = ["min", "pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl", "longRuns", "maxV"] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];
export type Metrics = Record<MetricKey, number | null>;

export const METRIC_LABEL: Record<MetricKey, Bi> = {
  min: { en: "Minutes", is: "Mínútur" },
  pl: { en: "Player Load", is: "Player Load" },
  dist: { en: "Distance (m)", is: "Vegalengd (m)" },
  hsr: { en: "High-speed running (m)", is: "Háhraðahlaup (m)" },
  sprint: { en: "Sprint (m)", is: "Sprettir (m)" },
  accel: { en: "Accelerations", is: "Hraðaaukningar" },
  decel: { en: "Braking", is: "Hemlun" },
  cod: { en: "Changes of direction", is: "Stefnubreytingar" },
  expl: { en: "Explosive efforts", is: "Sprengiátök" },
  longRuns: { en: "Long runs", is: "Löng hlaup" },
  maxV: { en: "Top speed", is: "Hámarkshraði" },
};

/** The judged "Did we do enough?" movement types that a drill row can carry, and the metric that holds each. */
export const ENOUGH_TO_METRIC: Partial<Record<EnoughVar, MetricKey>> = {
  imaAccel: "accel", imaDecel: "decel", imaCod: "cod", hsr: "hsr", sprint: "sprint", longRuns: "longRuns",
};

/** "af …" takes the dative in Icelandic: "62% af háhraðahlaupum kom úr …". */
const IS_DATIVE: Partial<Record<EnoughVar, string>> = {
  imaAccel: "hraðaaukningum", imaDecel: "hemlun", imaCod: "stefnubreytingum", hsr: "háhraðahlaupum", sprint: "sprettvegalengd", longRuns: "löngum hlaupum",
};

/** A peak, not a total: across sets the highest counts. */
const PEAK: ReadonlySet<MetricKey> = new Set(["maxV"]);
/** A change in intensity between the first and last set at or above this is named in the facts (the table shows all). */
export const SET_CHANGE_PCT = 10;
/** Fewer players than this in a drill → nobody is singled out. */
export const MIN_OUTLIER_PLAYERS = 5;

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** The report's metrics from one row. High-speed running = velocity bands 5 + 6, sprint = band 6 (as "Did we do enough?"). */
export function metricsOf(r: DrillLoadRow): Metrics {
  const b5 = num(r.vel_b5), b6 = num(r.vel_b6);
  return {
    min: num(r.duration_min), pl: num(r.player_load), dist: num(r.distance_m),
    hsr: b5 == null && b6 == null ? null : (b5 ?? 0) + (b6 ?? 0), sprint: b6,
    accel: num(r.ima_accel), decel: num(r.ima_decel), cod: num(r.ima_cod_total), expl: drillExplosive(r.explosive_efforts, r.explosive_efforts_b2), longRuns: num(r.long_runs), maxV: num(r.max_velocity),
  };
}

// ── Players resting in a set (2026-12-14) ───────────────────────────────────────────────────────────────────────
/** A player whose distance per minute in a set is under this share of the playing group's is resting in that set
 *  (the other half of a rotation, a sub waiting at the side): he wears the vest, so Catapult gives him the period, but
 *  he did not play it. The playing group's level = the median of the faster half of the set. */
export const RESTING_SHARE = 0.3;
/** Below this many players with distance in a set, nobody is read as resting (too few to tell a group). */
export const RESTING_MIN_PLAYERS = 4;

/**
 * The players resting in each set of one day, as "period_norm|player_id". S12 5v5 on 11 Dec 2026: 18 players in every
 * set, 8–11 of them at 1–27 m/min (waiting) and the rest at 98–159 m/min (playing); a mean over all 18 halved the
 * game's intensity. A tight rondo or a walk-through keeps everybody: nobody is far below the group.
 */
export function restingKeys(rows: ReadonlyArray<Pick<DrillLoadRow, "period_norm" | "player_id" | "distance_m" | "duration_min">>): Set<string> {
  const bySet = new Map<string, Array<{ p: string; v: number }>>();
  for (const r of rows) {
    const d = num(r.distance_m), m = num(r.duration_min);
    if (d == null || m == null || !(m > 0)) continue;
    const xs = bySet.get(r.period_norm) ?? [];
    xs.push({ p: r.player_id, v: d / m });
    bySet.set(r.period_norm, xs);
  }
  const out = new Set<string>();
  for (const [norm, xs] of bySet) {
    if (xs.length < RESTING_MIN_PLAYERS) continue;
    const sorted = xs.map((x) => x.v).sort((a, b) => b - a);
    const level = median(sorted.slice(0, Math.ceil(sorted.length / 2)));
    if (level == null || !(level > 0)) continue;
    for (const x of xs) if (x.v < level * RESTING_SHARE) out.add(`${norm}|${x.p}`);
  }
  return out;
}

const emptyMetrics = (): Metrics => Object.fromEntries(METRIC_KEYS.map((k) => [k, null])) as Metrics;
const perMin = (pl: number | null, min: number | null) => (pl != null && min != null && min > 0 ? Math.round((pl / min) * 100) / 100 : null);

/** The metrics that read per minute (2026-12-09): totals ÷ the drill's (or set's) minutes, per player. Peaks and
 *  minutes themselves don't. */
export const PER_MIN_METRICS = ["pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"] as const satisfies readonly MetricKey[];
export type PerMinMetric = (typeof PER_MIN_METRICS)[number];
/** Decimals per minute: metres and load read in tens, counts in hundredths. */
export const PER_MIN_DIGITS: Record<PerMinMetric, number> = { pl: 1, dist: 0, hsr: 1, sprint: 1, accel: 2, decel: 2, cod: 2, expl: 2 };
export function perMinuteMetrics(m: Metrics): Record<PerMinMetric, number | null> {
  return Object.fromEntries(PER_MIN_METRICS.map((k) => [k, perMin(m[k], m.min)])) as Record<PerMinMetric, number | null>;
}

export type DrillSet = {
  label: string;
  /** The Catapult period behind the set. */
  norm: string;
  boutNo: number | null;
  /** Players who played the set (the numbers are their mean). */
  players: number;
  /** Players with the period who rested in it (restingKeys) — left out of the set's numbers. */
  resting: number;
  m: Metrics; plPerMin: number | null; hr: HrRead | null; pm: Record<PerMinMetric, number | null>;
  /** Mechanical / mixed / locomotive / light against the players' match level (attachStimulus; loader only). */
  stimulus?: StimulusRead | null;
};
export type StoodOut = { playerId: string; name: string; direction: "under" | "over"; ratio: number };
export type MissedSets = { playerId: string; name: string; ran: number; of: number };
export type UnitPlan = {
  plannedSets: number;
  plannedPl: number | null;
  pctOfPlan: number | null;
  status: PvaStatus;
  sets: SetsSummary | null;
  ranDifferently: Bi | null;
};
export type DrillUnit = {
  key: string;
  drillId: string | null;
  code: string | null;
  label: string;
  tied: boolean;
  warmup: boolean;
  /** SSG / possession / other — the library category, else the period name. */
  kind: DrillKind;
  order: number;
  players: number;
  sets: DrillSet[];
  /** Per player, the drill as a whole: totals summed over the sets, peaks the highest. */
  m: Metrics;
  plPerMin: number | null;
  /** Explosive efforts per player per minute (null without the count or the minutes). */
  explPerMin: number | null;
  /** Each total per player per minute (2026-12-09). */
  pm: Record<PerMinMetric, number | null>;
  /** Share (0–100) of the squad's total for the day, per metric. */
  share: Partial<Record<MetricKey, number | null>>;
  /** Intensity (load per minute) of the last set against the first, in % (null with fewer than two sets). */
  setChangePct: number | null;
  plan: UnitPlan | null;
  stoodOut: StoodOut[];
  missedSets: MissedSets[];
  /** The squad's heart rate in the drill (null = no belts). */
  hr: HrRead | null;
  /** Drill type (attachStimulus; loader only): what it played as, what it was planned as, the plain sentence. */
  stimulus?: StimulusRead | null;
  planned?: PlannedStimulus | null;
  stimulusText?: Bi | null;
  /** When it missed the planned type: the pitch that would more likely give it (pitchFix; a suggestion). */
  pitchFix?: Bi | null;
  asPlanned?: boolean | null;
  /** Why it played as it did (attachWhy; loader only). Its player list is left empty here. */
  why?: DrillWhy | null;
};

export type DrillReport = {
  state: "ok" | "no_periods";
  sessionDate: string;
  verdict: Bi | null;
  facts: Bi[];
  units: DrillUnit[];
  /** Planned drills with no period that day. */
  notRun: Array<{ drillId: string; label: string; sets: number }>;
  judged: EnoughVar[];
  confidence: { tiedPct: number | null; targetPct: number; players: number; periods: number; note: Bi };
  method: Bi;
  /** Heart rate: the session as a whole (day rows), the hottest drill, how it is counted. */
  hr: { session: HrRead | null; fact: Bi | null; method: Bi };
};

const stripBout = (s: string) => s.replace(/\s+L\d{1,2}\s*$/i, "").trim();
const fmtPct = (n: number) => `${Math.round(n)}%`;
const fmtMin = (n: number | null, lang: "en" | "is") => (n == null ? "-" : lang === "is" ? String(Math.round(n * 10) / 10).replace(".", ",") : String(Math.round(n * 10) / 10));
const listNames = (xs: string[], lang: "en" | "is") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "og"} ${xs[xs.length - 1]}`);

/**
 * The drills of one session. `judged` = the movement types "Did we do enough?" judged that day (empty when it did not
 * run) — they decide which shares are named first. Goalkeepers are never singled out.
 */
export function buildDrillReport(args: {
  sessionDate: string;
  rows: DrillLoadRow[];
  drills: LibDrill[];
  plan: PlanItem[] | null;
  players: ReportPlayer[];
  judged?: EnoughVar[];
  sport?: string | null;
  /** Each player's HRmax and where it came from (Heart Rate Intelligence's ladder). */
  hrMax?: Map<string, PlayerHrMax>;
  /** The day's whole-session rows (player_external_load_daily) of the players in the report, for the session's heart rate. */
  dayRows?: Array<Record<string, unknown> & { player_id: string }>;
}): DrillReport {
  const { sessionDate, rows } = args;
  const judged = (args.judged ?? []).filter((k) => ENOUGH_TO_METRIC[k]);
  const lib = new Map(args.drills.map((d) => [d.id, d]));
  const who = new Map(args.players.map((p) => [p.id, p]));
  const isGk = (id: string) => positionGroup(who.get(id)?.position ?? null, args.sport ?? null) === "GK";
  const nameOf = (id: string) => who.get(id)?.name?.trim() || null;
  const hrMax = args.hrMax ?? new Map<string, PlayerHrMax>();
  // The session's heart rate: each player's whole-day reading (the day rows), over the players in the report.
  const sessionHr = (() => {
    const byPlayer = new Map<string, HrSample | null>();
    for (const p of new Set(rows.map((r) => r.player_id))) byPlayer.set(p, null);
    for (const d of args.dayRows ?? []) {
      if (!byPlayer.has(d.player_id) || byPlayer.get(d.player_id)) continue;
      byPlayer.set(d.player_id, hrSampleOf(d, null));
    }
    return squadHr(byPlayer, hrMax);
  })();

  const method: Bi = {
    en: "Each Catapult period is one set; periods named with a drill code and L1, L2 … are the sets of that drill. A set is the mean per player who played it — a player far below the playing group in a set (under 30% of its distance per minute: the other half of a rotation, a sub waiting) is resting and left out of that set; a drill is its sets added up (top speed: the highest). Shares are of the squad's total over all periods that day. Intensity = Player Load per minute. A player stands out at 0.8× or 1.2× the squad's median intensity in a drill (not with fewer than 5 players, not goalkeepers, and nobody when more than a third would). Shown, not judged: no study gives a target per drill.",
    is: "Hver Catapult-kafli er eitt sett; kaflar með kóða æfingar og L1, L2 … eru sett þeirrar æfingar. Sett er meðaltal á hvern leikmann sem spilaði það — leikmaður langt undir hópnum sem spilar settið (undir 30% af vegalengd hans á mínútu: hinn helmingur skiptingar, varamaður sem bíður) hvílir og er ekki með í því setti; æfing er summa settanna (hámarkshraði: hæsta gildið). Hlutir eru af heildarálagi hópsins í öllum köflum dagsins. Ákefð = Player Load á mínútu. Leikmaður sker sig úr við 0,8× eða 1,2× miðgildi hópsins í æfingu (ekki með færri en 5 leikmönnum, ekki markmenn, og enginn ef fleiri en þriðjungur myndu gera það). Sýnt, ekki dæmt: engin rannsókn gefur markmið á hverja æfingu.",
  };

  if (!rows.length) {
    return {
      state: "no_periods", sessionDate, verdict: null, facts: [], units: [], notRun: [], judged,
      confidence: { tiedPct: null, targetPct: MATCHED_TARGET_PCT, players: 0, periods: 0, note: { en: "No Catapult periods that day.", is: "Engir Catapult-kaflar þann dag." } },
      method,
      hr: { session: null, fact: null, method: HR_METHOD },
    };
  }

  // ── Group: a drill (every period tied to it) or, untied, the period on its own. Sets = periods.
  // byPlayer = every player with the period (his load counts in the day's shares and he was there); active = those
  // who played the set (the set's numbers, intensity and who stood out).
  type SetAcc = { norm: string; name: string; boutNo: number | null; order: number; byPlayer: Map<string, Metrics>; active: Map<string, Metrics>; hrByPlayer: Map<string, HrSample | null> };
  const resting = restingKeys(rows);
  type UnitAcc = { key: string; drillId: string | null; code: string | null; name: string; order: number; sets: Map<string, SetAcc> };
  const units = new Map<string, UnitAcc>();
  for (const r of rows) {
    const key = r.drill_id ? `d:${r.drill_id}` : `p:${r.period_norm}`;
    const order = num(r.period_order) ?? 999;
    let u = units.get(key);
    if (!u) {
      u = { key, drillId: r.drill_id, code: r.drill_code ?? (r.drill_id ? lib.get(r.drill_id)?.drill_code ?? null : null), name: r.period_name ?? r.period_norm, order, sets: new Map() };
      units.set(key, u);
    }
    u.order = Math.min(u.order, order);
    let s = u.sets.get(r.period_norm);
    if (!s) {
      s = { norm: r.period_norm, name: r.period_name ?? r.period_norm, boutNo: num(r.bout_no) ?? parsePeriodCode(r.period_name)?.bout ?? null, order, byPlayer: new Map(), active: new Map(), hrByPlayer: new Map() };
      u.sets.set(r.period_norm, s);
    }
    s.order = Math.min(s.order, order);
    s.byPlayer.set(r.player_id, metricsOf(r));
    if (!resting.has(`${r.period_norm}|${r.player_id}`)) {
      s.active.set(r.player_id, metricsOf(r));
      s.hrByPlayer.set(r.player_id, hrSampleOf(r, num(r.duration_min)));
    }
  }

  // Squad totals over every period, for the shares.
  const dayTotal = emptyMetrics();
  for (const r of rows) {
    const m = metricsOf(r);
    for (const k of METRIC_KEYS) if (!PEAK.has(k) && m[k] != null) dayTotal[k] = (dayTotal[k] ?? 0) + (m[k] as number);
  }

  const planByDrill = new Map<string, PlanItem>();
  for (const it of args.plan ?? []) if (it.drill_id && !planByDrill.has(it.drill_id)) planByDrill.set(it.drill_id, it);

  const out: DrillUnit[] = [];
  for (const u of units.values()) {
    const sets = [...u.sets.values()].sort((a, b) => (a.boutNo ?? Infinity) - (b.boutNo ?? Infinity) || a.order - b.order);
    const d = u.drillId ? lib.get(u.drillId) : undefined;
    const label = d ? `${d.drill_code ? `${d.drill_code} ` : ""}${d.drill_name}` : stripBout(u.name);

    const setRows: DrillSet[] = sets.map((s) => {
      const m = emptyMetrics();
      for (const k of METRIC_KEYS) {
        const vals = [...s.active.values()].map((x) => x[k]).filter((v): v is number => v != null);
        m[k] = vals.length ? r1(PEAK.has(k) ? Math.max(...vals) : vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      }
      return { label: s.boutNo != null ? `L${s.boutNo}` : s.name, norm: s.norm, boutNo: s.boutNo, players: s.active.size, resting: s.byPlayer.size - s.active.size, m, plPerMin: perMin(m.pl, m.min), hr: squadHr(s.hrByPlayer, hrMax), pm: perMinuteMetrics(m) };
    });
    const m = emptyMetrics();
    for (const k of METRIC_KEYS) {
      const vals = setRows.map((s) => s.m[k]).filter((v): v is number => v != null);
      m[k] = vals.length ? r1(PEAK.has(k) ? Math.max(...vals) : vals.reduce((a, b) => a + b, 0)) : null;
    }
    const allPlayers = new Set<string>();
    for (const s of sets) for (const p of s.byPlayer.keys()) allPlayers.add(p);
    // The drill's heart rate: per player, the sets combined (weighted by minutes), then the squad.
    const unitHr = squadHr(new Map([...allPlayers].map((p) => [p, combineSamples(sets.map((s) => s.hrByPlayer.get(p)).filter((x): x is HrSample => x != null), hrMax.get(p))])), hrMax);

    // Shares of the squad's day: this unit's squad total / the day's.
    const share: DrillUnit["share"] = {};
    for (const k of METRIC_KEYS) {
      if (PEAK.has(k) || k === "min") continue;
      let tot = 0, has = false;
      for (const s of sets) for (const x of s.byPlayer.values()) if (x[k] != null) { tot += x[k] as number; has = true; }
      const day = dayTotal[k];
      share[k] = has && day != null && day > 0 ? Math.round((tot / day) * 1000) / 10 : null;
    }

    // Intensity of the last set against the first.
    const timed = setRows.filter((s) => s.plPerMin != null);
    const setChangePct = timed.length >= 2 ? Math.round(((timed[timed.length - 1].plPerMin as number) / (timed[0].plPerMin as number) - 1) * 1000) / 10 : null;

    // Players who stood out on intensity, and players who missed sets (goalkeepers never named).
    const warmup = isWarmupPeriod(u.name) || (u.code ?? "").startsWith("W");
    const field = [...allPlayers].filter((p) => !isGk(p));
    const intensity = new Map<string, number>();
    for (const p of field) {
      let pl = 0, mn = 0;
      for (const s of sets) { const x = s.active.get(p); if (x?.pl != null && x.min != null && x.min > 0) { pl += x.pl; mn += x.min; } }
      if (mn > 0) intensity.set(p, pl / mn);
    }
    let stoodOut: StoodOut[] = [];
    const med = median([...intensity.values()]);
    if (!warmup && med != null && med > 0 && intensity.size >= MIN_OUTLIER_PLAYERS) {
      for (const [p, v] of intensity) {
        const ratio = v / med;
        const name = nameOf(p) ?? "";
        if (ratio <= OUTLIER_UNDER_VS_SQUAD) stoodOut.push({ playerId: p, name, direction: "under", ratio: Math.round(ratio * 100) / 100 });
        else if (ratio >= OUTLIER_OVER_VS_SQUAD) stoodOut.push({ playerId: p, name, direction: "over", ratio: Math.round(ratio * 100) / 100 });
      }
      // The rule counts everyone; a player no longer on record is left unnamed.
      stoodOut = stoodOut.length * 3 > intensity.size ? [] : stoodOut.filter((x) => x.name);
      stoodOut.sort((a, b) => Math.abs(b.ratio - 1) - Math.abs(a.ratio - 1));
    }
    const missedSets: MissedSets[] = sets.length >= 2
      ? field.filter((p) => nameOf(p)).map((p) => ({ playerId: p, name: nameOf(p) as string, ran: sets.filter((s) => s.byPlayer.has(p)).length, of: sets.length })).filter((x) => x.ran < x.of)
      : [];

    // The plan against what was run.
    let plan: UnitPlan | null = null;
    const pi = u.drillId ? planByDrill.get(u.drillId) : undefined;
    if (pi) {
      const plannedPl = d?.player_load != null ? d.player_load * (pi.sets || 1) : null;
      const st = statusOf(plannedPl, m.pl);
      const split = sets.some((s) => s.boutNo != null);
      const sets_ = setsSummary(
        { matched_by: split ? "code" : "name", bouts: sets.length, bout_minutes: setRows.map((s) => s.m.min), duration_min: m.min },
        pi.actual_spec ?? null, d ?? null, pi.sets || 1,
      );
      const rd = pi.actual_spec && d ? { en: ranDifferentlyText(pi.actual_spec, d, "en"), is: ranDifferentlyText(pi.actual_spec, d, "is") } : null;
      plan = { plannedSets: pi.sets || 1, plannedPl: r1(plannedPl), pctOfPlan: st.pct, status: st.status, sets: sets_, ranDifferently: rd && (rd.en || rd.is) ? rd : null };
    }

    out.push({
      key: u.key, drillId: u.drillId, code: d?.drill_code ?? u.code, label, tied: !!u.drillId, warmup,
      kind: warmup ? "other" : drillKind(d?.category ?? null, label), order: u.order,
      players: allPlayers.size, sets: setRows, m, plPerMin: perMin(m.pl, m.min), explPerMin: perMin(m.expl, m.min), pm: perMinuteMetrics(m), share, setChangePct, plan, stoodOut, missedSets, hr: unitHr,
    });
  }
  out.sort((a, b) => a.order - b.order);

  const ran = new Set(out.map((u) => u.drillId).filter(Boolean));
  const notRun = [...planByDrill.values()].filter((p) => !ran.has(p.drill_id)).map((p) => {
    const d = lib.get(p.drill_id);
    return { drillId: p.drill_id, label: d ? `${d.drill_code ? `${d.drill_code} ` : ""}${d.drill_name}` : p.drill_name, sets: p.sets };
  });

  // ── Confidence: how much of the training time is tied to a drill, and how many players are behind the numbers.
  const sum = summarizePeriods(rows.map((r) => ({ session_date: sessionDate, period_norm: r.period_norm, period_name: r.period_name, period_order: r.period_order, drill_id: r.drill_id, matched_by: r.matched_by, player_id: r.player_id, duration_min: r.duration_min })));
  const players = new Set(rows.map((r) => r.player_id)).size;
  const tiedPct = sum.kpi.pct;
  const confidence: DrillReport["confidence"] = {
    tiedPct, targetPct: MATCHED_TARGET_PCT, players, periods: sum.periods.length,
    note: tiedPct == null
      ? { en: `Only warm-up periods that day · ${players} players.`, is: `Aðeins upphitunarkaflar þann dag · ${players} leikmenn.` }
      : tiedPct >= MATCHED_TARGET_PCT
        ? { en: `${fmtPct(tiedPct)} of training time is tied to a drill (goal ${MATCHED_TARGET_PCT}%) · ${players} players.`, is: `${fmtPct(tiedPct)} af æfingatímanum er tengt æfingu (markmið ${MATCHED_TARGET_PCT}%) · ${players} leikmenn.` }
        : { en: `${fmtPct(tiedPct)} of training time is tied to a drill (goal ${MATCHED_TARGET_PCT}%) — the rest shows under its period name. Name periods with the drill code to tie them. · ${players} players.`, is: `${fmtPct(tiedPct)} af æfingatímanum er tengt æfingu (markmið ${MATCHED_TARGET_PCT}%) — hitt birtist undir heiti kaflans. Nefndu kafla með kóða æfingar til að tengja þá. · ${players} leikmenn.` },
  };

  // ── Verdict: the drill that carried the most load.
  const top = [...out].filter((u) => u.share.pl != null).sort((a, b) => (b.share.pl as number) - (a.share.pl as number))[0];
  const verdict: Bi | null = top
    ? {
        en: `Most load came from ${top.label}: ${fmtPct(top.share.pl as number)} of the session's Player Load${top.m.min != null ? ` in ${fmtMin(top.m.min, "en")} min` : ""}.`,
        is: `Mest álag kom úr ${top.label}: ${fmtPct(top.share.pl as number)} af Player Load æfingarinnar${top.m.min != null ? ` á ${fmtMin(top.m.min, "is")} mín` : ""}.`,
      }
    : null;

  // ── Facts, each only when it has something to say.
  const facts: Bi[] = [];
  // 1. Where the day's judged movement came from (else distance).
  const srcKeys: Array<{ k: MetricKey; label: Bi }> = judged.length
    ? judged.map((v) => ({ k: ENOUGH_TO_METRIC[v] as MetricKey, label: { en: ENOUGH_LABEL[v].en, is: IS_DATIVE[v] ?? ENOUGH_LABEL[v].is } }))
    : [{ k: "dist", label: { en: "Distance", is: "vegalengd" } }];
  const srcParts = srcKeys.flatMap(({ k, label }) => {
    const best = [...out].filter((u) => (u.share[k] ?? 0) > 0).sort((a, b) => (b.share[k] as number) - (a.share[k] as number))[0];
    return best ? [{ en: `${fmtPct(best.share[k] as number)} of ${label.en.toLowerCase()} came from ${best.label}`, is: `${fmtPct(best.share[k] as number)} af ${label.is.toLowerCase()} kom úr ${best.label}` }] : [];
  }).slice(0, 3);
  if (srcParts.length) facts.push({ en: `${srcParts.map((p) => p.en).join("; ")}.`, is: `${srcParts.map((p) => p.is).join("; ")}.` });
  // 2. The biggest change in intensity between sets.
  const change = out.filter((u) => u.setChangePct != null && Math.abs(u.setChangePct) >= SET_CHANGE_PCT).sort((a, b) => Math.abs(b.setChangePct as number) - Math.abs(a.setChangePct as number))[0];
  if (change) {
    const c = change.setChangePct as number, n = change.sets.length;
    facts.push(c < 0
      ? { en: `${change.label}: set ${n} was ${fmtPct(-c)} less intense than set 1 (load per minute).`, is: `${change.label}: sett ${n} var ${fmtPct(-c)} rólegra en sett 1 (álag á mínútu).` }
      : { en: `${change.label}: set ${n} was ${fmtPct(c)} more intense than set 1 (load per minute).`, is: `${change.label}: sett ${n} var ${fmtPct(c)} ákafara en sett 1 (álag á mínútu).` });
  }
  // 3. Off the plan: sets run ≠ planned first, then a drill well off its planned load, then a planned drill not run.
  const setsOff = out.find((u) => u.plan?.sets?.setsDiffer);
  const loadOff = out.find((u) => u.plan && (u.plan.status === "well_under" || u.plan.status === "well_over"));
  if (setsOff?.plan?.sets) {
    const s = setsOff.plan.sets;
    facts.push({ en: `${setsOff.label}: planned ${s.plannedSets} sets, ran ${s.sets}.`, is: `${setsOff.label}: planað ${s.plannedSets} sett, keyrð ${s.sets}.` });
  } else if (loadOff?.plan?.pctOfPlan != null) {
    facts.push({ en: `${loadOff.label}: ${loadOff.plan.pctOfPlan}% of the planned load.`, is: `${loadOff.label}: ${loadOff.plan.pctOfPlan}% af plönuðu álagi.` });
  } else if (notRun.length) {
    facts.push({ en: `Planned but not run: ${listNames(notRun.map((x) => x.label), "en")}.`, is: `Planað en ekki keyrt: ${listNames(notRun.map((x) => x.label), "is")}.` });
  }
  // 4. Up to three players who stood out (furthest from the squad first).
  const named = out.flatMap((u) => u.stoodOut.map((s) => ({ ...s, drill: u.label }))).sort((a, b) => Math.abs(b.ratio - 1) - Math.abs(a.ratio - 1));
  const seen = new Set<string>();
  const three = named.filter((s) => (seen.has(s.playerId) ? false : (seen.add(s.playerId), true))).slice(0, 3);
  if (three.length) {
    const pct = (r: number) => fmtPct(Math.abs(r - 1) * 100);
    facts.push({
      en: `Stood out: ${three.map((s) => `${s.name} (${s.drill}, ${pct(s.ratio)} ${s.direction === "under" ? "below" : "above"} the squad's intensity)`).join(", ")}.`,
      is: `Skáru sig úr: ${three.map((s) => `${s.name} (${s.drill}, ${pct(s.ratio)} ${s.direction === "under" ? "undir" : "yfir"} ákefð hópsins)`).join(", ")}.`,
    });
  }

  // 5. Explosive efforts: how much came from SSG and possession drills, and the drill with the most per minute.
  if ((dayTotal.expl ?? 0) > 0) {
    const fromGames = out.filter((u) => u.kind !== "other").reduce((s, u) => s + (u.share.expl ?? 0), 0);
    const best = [...out].filter((u) => u.explPerMin != null && (u.m.min ?? 0) >= 3).sort((a, b) => (b.explPerMin as number) - (a.explPerMin as number))[0];
    const rate = (n: number, lang: "en" | "is") => (lang === "is" ? String(Math.round(n * 100) / 100).replace(".", ",") : String(Math.round(n * 100) / 100));
    const parts: Bi[] = [];
    if (fromGames > 0) parts.push({ en: `${fmtPct(fromGames)} of explosive efforts came from SSG and possession drills`, is: `${fmtPct(fromGames)} af sprengiátökum kom úr SSG og spilum til að halda bolta` });
    if (best) parts.push({ en: `most per minute in ${best.label} (${rate(best.explPerMin as number, "en")} per player per min, ${KIND_LABEL[best.kind].en})`, is: `flest á mínútu í ${best.label} (${rate(best.explPerMin as number, "is")} á leikmann á mín, ${KIND_LABEL[best.kind].is})` });
    if (parts.length) facts.push({ en: `${parts.map((p) => p.en).join("; ").replace(/^./, (c) => c.toUpperCase())}.`, is: `${parts.map((p) => p.is).join("; ").replace(/^./, (c) => c.toUpperCase())}.` });
  }

  return { state: "ok", sessionDate, verdict, facts, units: out, notRun, judged, confidence, method, hr: { session: sessionHr, fact: hottestDrillFact(out), method: HR_METHOD } };
}
