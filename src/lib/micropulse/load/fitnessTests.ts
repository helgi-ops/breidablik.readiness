/**
 * Standardized endurance / fitness tests store — the field tests coaches actually run (Yo-Yo,
 * 30-15 IFT, beep/MSFT, VAMEVAL, the 4/5/6-min max runs, 1000 m shuttle and 1200/1600/2000 m time trials, line drill,
 * max sprint). One generic
 * `player_fitness_test` row per result; this lib is the registry + the HONEST derivations
 * (MAS / VO₂max) — a derived field is filled ONLY when the test actually supports that estimate,
 * otherwise null. Pure, no I/O.
 *
 * Descriptive load/conditioning context only — it feeds MAS/VIFT running-load & HIIT prescription
 * and the CS/D′ + ASR reads, but NEVER the readiness colour or the daily decision.
 *
 * Ref: Greinar/Tholpróf-fótbolti-korfubolti-yfirlit.md
 * Cite: Bangsbo/Iaia/Krustrup 2008 (Yo-Yo) · Buchheit 2008 (30-15 IFT) · Léger 1982
 *       (20 m MSFT) · Cazorla/Léger (VAMEVAL/UMTT MAS) · Berthon 1997 / Bellenger 2015 (timed-run MAS).
 */

import type { Bi } from "./peakPeriod";

export type FitnessTestType =
  | "yo_yo_ir1" | "yo_yo_ir2" | "ift_30_15" | "msft_beep" | "mas_vameval"
  | "mas_run_4min" | "mas_run_5min" | "mas_run_6min"
  | "mas_tt_1000_shuttle" | "mas_tt_1200_shuttle" | "mas_tt_1200" | "mas_tt_1400" | "mas_tt_1600" | "mas_tt_2000"
  | "line_drill" | "suicide_17s" | "sprint_max"
  // Short sprints + 505 change of direction (2026-11-30): times in seconds, lower is better (sprints three decimals since 2026-12-09, 505 two).
  | "sprint_10m" | "sprint_30m" | "cod_505_left" | "cod_505_right";

/** A maximal MAS run: "go as far as you can in N min" (result = metres) or "run N metres as fast as you
 *  can" (result = seconds; shuttleM = length between turns, null = a straight/track run). */
export type MasRun =
  | { kind: "timed"; minutes: number }
  | { kind: "trial"; metres: number; shuttleM: number | null };

export interface FitnessTestDerived { masKmh: number | null; vo2maxEst: number | null }

export interface FitnessTestDef {
  key: FitnessTestType;
  label: Bi;
  unit: string;            // result_unit: 'm' | 'km/h' | 'level' | 's'
  resultLabel: Bi;         // what result_value means, for the entry form
  hint: Bi;                // one-line protocol/what-it-measures hint
  /** Honest derivation from the primary result (+ optional secondary fields). null when unsupported. */
  derive: (result: number) => FitnessTestDerived;
  citation: string;
  /** Older test kept so recorded results still read, but no longer offered for new results. */
  legacy?: boolean;
  /** A maximal MAS run (timed run or time trial): feeds MAS, and (straight runs) Critical Speed. */
  run?: MasRun;
  /** The MAS is a plain approximation no study validates for this protocol (shown with "≈", no benchmark band). */
  approx?: boolean;
  /** Decimals a result is shown with (short sprints: 3, e.g. 1.724 s). Omitted = as typed. */
  decimals?: number;
  /** A two-sided test: this (left) side is entered together with `pairedWith` (right) in the team table. */
  pairedWith?: FitnessTestType;
  /** The second side of a paired test — recorded through its pair in the team table, not listed on its own there. */
  pairSecondary?: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const none: FitnessTestDerived = { masKmh: null, vo2maxEst: null };

/** Bellenger 2015: MAS = time-trial average speed × (0.766 + 0.117 × distance in km), for 1200–2200 m
 *  straight time trials (2000 m ≈ 1.00, shorter trials read above MAS). */
export const bellengerFactor = (metres: number) => 0.766 + 0.117 * (metres / 1000);

/** Average speed (km/h) of a time trial: metres in `seconds`. */
const trialKmh = (metres: number, seconds: number) => (metres / seconds) * 3.6;

/** "Go as far as you can in N min": MAS = distance ÷ N (km/h). */
const timedRun = (minutes: number) => (d: number): FitnessTestDerived => ({ masKmh: d > 0 ? r1((d / minutes) * 0.06) : null, vo2maxEst: null });

/** A straight time trial of `metres`, Bellenger-corrected. */
const bellengerTrial = (metres: number) => (t: number): FitnessTestDerived => ({ masKmh: t > 0 ? r1(trialKmh(metres, t) * bellengerFactor(metres)) : null, vo2maxEst: null });

const BELLENGER_CITE = "Bellenger 2015 (MAS = time-trial speed × (0.766 + 0.117 × km), 1200–2200 m straight trials)";

export const FITNESS_TESTS: Record<FitnessTestType, FitnessTestDef> = {
  yo_yo_ir1: {
    key: "yo_yo_ir1", unit: "m",
    label: { en: "Yo-Yo IR1", is: "Yo-Yo IR1" },
    resultLabel: { en: "Total distance (m)", is: "Heildarvegalengd (m)" },
    hint: { en: "2×20 m shuttles, 10 s active recovery, to exhaustion → intermittent endurance.", is: "2×20 m fram/til baka, 10 s virk hvíld, til uppgjafar → millibils-þol." },
    derive: (d) => ({ masKmh: null, vo2maxEst: r1(0.0084 * d + 36.4) }), // Bangsbo 2008
    citation: "Bangsbo, Iaia & Krustrup 2008",
  },
  yo_yo_ir2: {
    key: "yo_yo_ir2", unit: "m",
    label: { en: "Yo-Yo IR2", is: "Yo-Yo IR2" },
    resultLabel: { en: "Total distance (m)", is: "Heildarvegalengd (m)" },
    hint: { en: "Faster start than IR1 — taxes anaerobic capacity more.", is: "Hraðari byrjun en IR1 — reynir meira á loftfirrta getu." },
    derive: (d) => ({ masKmh: null, vo2maxEst: r1(0.0136 * d + 45.3) }), // Bangsbo 2008
    citation: "Bangsbo, Iaia & Krustrup 2008",
  },
  ift_30_15: {
    key: "ift_30_15", unit: "km/h",
    label: { en: "30-15 IFT", is: "30-15 IFT" },
    resultLabel: { en: "VIFT — final speed (km/h)", is: "VIFT — lokahraði (km/klst)" },
    hint: { en: "30 s run / 15 s rest, +0.5 km/h per stage with COD. VIFT individualises HIIT (% VIFT).", is: "30 s hlaup / 15 s hvíld, +0,5 km/klst á stig með stefnubreytingum. VIFT einstaklingsmiðar HIIT (% VIFT)." },
    // VIFT bundles aerobic power + COD + accel/decel — it is NOT a clean MAS, and a VO₂max estimate
    // needs age/sex/mass. Keep the honest output: VIFT itself (the result) drives %VIFT prescription.
    derive: () => none,
    citation: "Buchheit 2008",
  },
  msft_beep: {
    key: "msft_beep", unit: "level",
    label: { en: "Beep test (20 m MSFT)", is: "Bíp-test (20 m)" },
    resultLabel: { en: "Final level (e.g. 12.5)", is: "Lokastig (t.d. 12,5)" },
    hint: { en: "20 m shuttles at rising speed to exhaustion → MAS from the final running speed.", is: "20 m fram/til baka á stigvaxandi hraða til uppgjafar → MAS úr lokahraðanum." },
    // Running speed at level L = 8 + 0.5·(L−1) km/h ≈ MAS. VO₂max (Léger) needs age → null here.
    derive: (level) => ({ masKmh: level >= 1 ? r1(8 + 0.5 * (Math.floor(level) - 1)) : null, vo2maxEst: null }),
    citation: "Léger 1982",
  },
  mas_vameval: {
    key: "mas_vameval", unit: "km/h",
    label: { en: "VAMEVAL / UMTT (MAS)", is: "VAMEVAL / UMTT (MAS)" },
    resultLabel: { en: "MAS (km/h)", is: "MAS (km/klst)" },
    hint: { en: "Incremental track run, +0.5 km/h per min → maximal aerobic speed directly.", is: "Stigvaxandi braut, +0,5 km/klst á mín → hámarks loftháður hraði beint." },
    derive: (mas) => ({ masKmh: mas > 0 ? r1(mas) : null, vo2maxEst: null }),
    citation: "Cazorla / Léger (VAMEVAL/UMTT)",
  },
  // Timed max runs: MAS = distance ÷ time. Timed-run MAS is validated at 5 min (Berthon 1997); shorter
  // efforts read above MAS (Bellenger 2015). The 4-min run is the club's test (an approximation); the
  // 5- and 6-min runs are offered as alternatives.
  mas_run_4min: {
    key: "mas_run_4min", unit: "m", run: { kind: "timed", minutes: 4 },
    label: { en: "4-min max run", is: "4-mín hámarkshlaup" },
    resultLabel: { en: "Distance in 4 min (m)", is: "Vegalengd á 4 mín (m)" },
    hint: { en: "Go as far as you can in 4 min → MAS = distance ÷ 4.", is: "Farðu eins langt og þú getur á 4 mín → MAS = vegalengd ÷ 4." },
    derive: timedRun(4),
    citation: "Approximate MAS (5-min field test: Berthon 1997; shorter runs read high: Bellenger 2015)",
  },
  mas_run_5min: {
    key: "mas_run_5min", unit: "m", run: { kind: "timed", minutes: 5 },
    label: { en: "5-min max run", is: "5-mín hámarkshlaup" },
    resultLabel: { en: "Distance in 5 min (m)", is: "Vegalengd á 5 mín (m)" },
    hint: { en: "Go as far as you can in 5 min on a track, even pace, no turns → MAS = distance ÷ 5.", is: "Farðu eins langt og þú getur á 5 mín á braut, jafn hraði, engir snúningar → MAS = vegalengd ÷ 5." },
    derive: timedRun(5),
    citation: "Berthon 1997 (5-min field test, +0.3 km/h vs treadmill MAS)",
  },
  mas_run_6min: {
    key: "mas_run_6min", unit: "m", run: { kind: "timed", minutes: 6 },
    label: { en: "6-min max run", is: "6-mín hámarkshlaup" },
    resultLabel: { en: "Distance in 6 min (m)", is: "Vegalengd á 6 mín (m)" },
    hint: { en: "Go as far as you can in 6 min → MAS = distance ÷ 6.", is: "Farðu eins langt og þú getur á 6 mín → MAS = vegalengd ÷ 6." },
    derive: timedRun(6),
    citation: "MAS from a timed run (5-min field test: Berthon 1997; 1200–2200 m time trials: Bellenger 2015)",
  },
  // Time trials: result = seconds. The 1000 m shuttle is the club's test — no study validates it, so the
  // MAS is the plain average speed, flagged as an approximation (short → reads high; turns → slow it).
  mas_tt_1000_shuttle: {
    key: "mas_tt_1000_shuttle", unit: "s", run: { kind: "trial", metres: 1000, shuttleM: 100 }, approx: true,
    label: { en: "1000 m with turns (10 × 100 m)", is: "1000 m með snúningum (10 × 100 m)" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "10 × 100 m shuttles as fast as you can → MAS ≈ 1000 m ÷ time. An approximation: a short run reads high and the 9 turns slow it.", is: "10 × 100 m fram og til baka eins hratt og þú getur → MAS ≈ 1000 m ÷ tími. Nálgun: stutt hlaup les hátt og 9 snúningar hægja á." },
    derive: (t) => ({ masKmh: t > 0 ? r1(trialKmh(1000, t)) : null, vo2maxEst: null }),
    citation: "Approximate MAS: average speed, no study validates a 1000 m shuttle (timed-run MAS: Berthon 1997; Bellenger 2015)",
  },
  // 2026-12-04 (Breiðablik): 12 × 100 m end line to end line. Same honest reading as the 1000 m shuttle: the plain
  // average speed, flagged as an approximation (no study validates it; short → reads high, 11 turns → slow it).
  mas_tt_1200_shuttle: {
    key: "mas_tt_1200_shuttle", unit: "s", run: { kind: "trial", metres: 1200, shuttleM: 100 }, approx: true,
    label: { en: "1200 m with turns (12 × 100 m)", is: "1200 m með snúningum (12 × 100 m)" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "12 × 100 m end line to end line as fast as you can → MAS ≈ 1200 m ÷ time. An approximation: compare a player with himself, same pitch and surface each time.", is: "12 × 100 m endalína í endalínu eins hratt og þú getur → MAS ≈ 1200 m ÷ tími. Nálgun: berðu leikmann saman við sjálfan sig, sami völlur og undirlag í hvert sinn." },
    derive: (t) => ({ masKmh: t > 0 ? r1(trialKmh(1200, t)) : null, vo2maxEst: null }),
    citation: "Approximate MAS: average speed, no study validates a 1200 m shuttle (timed-run MAS: Berthon 1997; Bellenger 2015)",
  },
  mas_tt_1200: {
    key: "mas_tt_1200", unit: "s", run: { kind: "trial", metres: 1200, shuttleM: null },
    label: { en: "1200 m time trial", is: "1200 m tímataka" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "1200 m on a track as fast as you can → MAS = average speed × 0.906.", is: "1200 m á braut eins hratt og þú getur → MAS = meðalhraði × 0,906." },
    derive: bellengerTrial(1200),
    citation: BELLENGER_CITE,
  },
  mas_tt_1400: {
    key: "mas_tt_1400", unit: "s", run: { kind: "trial", metres: 1400, shuttleM: null },
    label: { en: "1400 m time trial", is: "1400 m tímataka" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "1400 m on a track as fast as you can → MAS = average speed × 0.930.", is: "1400 m á braut eins hratt og þú getur → MAS = meðalhraði × 0,930." },
    derive: bellengerTrial(1400),
    citation: BELLENGER_CITE,
  },
  mas_tt_1600: {
    key: "mas_tt_1600", unit: "s", run: { kind: "trial", metres: 1600, shuttleM: null },
    label: { en: "1600 m time trial", is: "1600 m tímataka" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "1600 m on a track as fast as you can → MAS = average speed × 0.953.", is: "1600 m á braut eins hratt og þú getur → MAS = meðalhraði × 0,953." },
    derive: bellengerTrial(1600),
    citation: BELLENGER_CITE,
  },
  mas_tt_2000: {
    key: "mas_tt_2000", unit: "s", run: { kind: "trial", metres: 2000, shuttleM: null },
    label: { en: "2000 m time trial", is: "2000 m tímataka" },
    resultLabel: { en: "Time (min:sec)", is: "Tími (mín:sek)" },
    hint: { en: "2000 m on a track as fast as you can → MAS = average speed (the best distance in Bellenger 2015).", is: "2000 m á braut eins hratt og þú getur → MAS = meðalhraði (besta vegalengdin hjá Bellenger 2015)." },
    derive: bellengerTrial(2000),
    citation: BELLENGER_CITE,
  },
  line_drill: {
    key: "line_drill", unit: "s",
    label: { en: "Line drill", is: "Line drill" },
    resultLabel: { en: "Time (s)", is: "Tími (s)" },
    hint: { en: "Baseline→FT→half→far FT→far baseline, timed → court conditioning & repeatability.", is: "Grunnlína→víta→miðja→fjær víta→fjær grunnlína, tímamælt → völlunar-þol og endurtekning." },
    derive: () => none,
    citation: "—",
  },
  suicide_17s: {
    key: "suicide_17s", unit: "s",
    label: { en: "17s (suicides)", is: "17s (suicides)" },
    resultLabel: { en: "Time (s)", is: "Tími (s)" },
    hint: { en: "~15 m sideline-to-sideline ×17 under 60 s → anaerobic / repeated effort.", is: "~15 m hlið-í-hlið ×17 undir 60 s → loftfirrt / endurtekning." },
    derive: () => none,
    citation: "—",
  },
  sprint_max: {
    key: "sprint_max", unit: "km/h",
    label: { en: "Max sprint (MSS)", is: "Hámarkssprettur (MSS)" },
    resultLabel: { en: "Max sprint speed (km/h)", is: "Hámarkshraði (km/klst)" },
    hint: { en: "Flying max sprint → MSS. With MAS gives the Anaerobic Speed Reserve (MSS − MAS).", is: "Flug-hámarkssprettur → MSS. Með MAS gefur Anaerobic Speed Reserve (MSS − MAS)." },
    derive: () => none, // MSS is the result; ASR is computed in criticalSpeed.ts
    citation: "Sandford 2019 · Buchheit & Laursen 2013 (ASR)",
  },
  // Short sprints and 505 (2026-11-30): read by Total Player Analysis only (analysis-only qualities —
  // they never steer a plan). No `run`: a sprint is not a MAS run, and `run` would round to whole seconds.
  sprint_10m: {
    key: "sprint_10m", unit: "s", decimals: 3,
    label: { en: "10 m sprint", is: "10 m sprettur" },
    resultLabel: { en: "Time (s)", is: "Tími (s)" },
    hint: { en: "10 m from a standing start, timing gates; best of 2–3 trials → acceleration.", is: "10 m úr kyrrstöðu, tímahlið; besta af 2–3 tilraunum → hröðun." },
    derive: () => none,
    citation: "Haugen & Buchheit 2016 · Nimphius 2016",
  },
  sprint_30m: {
    key: "sprint_30m", unit: "s", decimals: 3,
    label: { en: "30 m sprint", is: "30 m sprettur" },
    resultLabel: { en: "Time (s)", is: "Tími (s)" },
    hint: { en: "30 m from a standing start, timing gates; best of 2–3 trials → speed over a longer run.", is: "30 m úr kyrrstöðu, tímahlið; besta af 2–3 tilraunum → hraði á lengri spretti." },
    derive: () => none,
    citation: "Haugen & Buchheit 2016 · Nimphius 2016",
  },
  cod_505_left: {
    key: "cod_505_left", unit: "s", decimals: 2, pairedWith: "cod_505_right",
    label: { en: "505 change of direction — left", is: "505 stefnubreyting — vinstri" },
    resultLabel: { en: "Left turn (s)", is: "Vinstri (s)" },
    hint: { en: "Run in, turn 180° on the line off the LEFT foot, 5 m back through the gate; best of 2–3 → change of direction.", is: "Hlaupið inn, snúið 180° á línunni á VINSTRI fæti, 5 m til baka í gegnum hliðið; besta af 2–3 → stefnubreyting." },
    derive: () => none,
    citation: "Nimphius 2016 · Stewart 2014",
  },
  cod_505_right: {
    key: "cod_505_right", unit: "s", decimals: 2, pairSecondary: true,
    label: { en: "505 change of direction — right", is: "505 stefnubreyting — hægri" },
    resultLabel: { en: "Right turn (s)", is: "Hægri (s)" },
    hint: { en: "Run in, turn 180° on the line off the RIGHT foot, 5 m back through the gate; best of 2–3 → change of direction.", is: "Hlaupið inn, snúið 180° á línunni á HÆGRI fæti, 5 m til baka í gegnum hliðið; besta af 2–3 → stefnubreyting." },
    derive: () => none,
    citation: "Nimphius 2016 · Stewart 2014",
  },
};

/** The tests a coach can record a NEW result for (older tests only read). */
export const FITNESS_TEST_TYPES = (Object.keys(FITNESS_TESTS) as FitnessTestType[]).filter((t) => !FITNESS_TESTS[t].legacy);

export function isFitnessTestType(x: unknown): x is FitnessTestType {
  return typeof x === "string" && Object.prototype.hasOwnProperty.call(FITNESS_TESTS, x);
}

/** Honest derived fields for a result. Unknown type or non-finite result → nulls. */
export function deriveFitnessTest(type: string, result: number | null | undefined): FitnessTestDerived {
  if (!isFitnessTestType(type) || typeof result !== "number" || !isFinite(result)) return { ...none };
  return FITNESS_TESTS[type].derive(result);
}

/** The tests that are a maximal MAS run (timed run or time trial). */
export const MAS_RUN_TYPES = (Object.keys(FITNESS_TESTS) as FitnessTestType[]).filter((t) => FITNESS_TESTS[t].run != null);

/** A MAS run's effort as duration (min) + distance (m), for Critical Speed. Shuttle runs return null
 *  (the turns break the distance–time line), as do bad results. */
export function masRunEffort(type: string, result: number | null | undefined): { durationMin: number; distanceM: number } | null {
  if (!isFitnessTestType(type) || typeof result !== "number" || !isFinite(result) || result <= 0) return null;
  const run = FITNESS_TESTS[type].run;
  if (!run) return null;
  if (run.kind === "timed") return { durationMin: run.minutes, distanceM: result };
  if (run.shuttleM != null) return null;
  return { durationMin: result / 60, distanceM: run.metres };
}

/** Read a typed result. Time tests take "3:30" (min:sec) or plain seconds ("210"); others a decimal
 *  (comma allowed). null when it can't be read. */
export function parseFitnessResult(type: string, text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  if (isFitnessTestType(type) && FITNESS_TESTS[type].unit === "s") {
    const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(t);
    if (m) {
      const sec = Number(m[2]);
      return sec < 60 ? Number(m[1]) * 60 + sec : null;
    }
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** A result for display: time trials as min:sec, the rest as the number. */
export function formatFitnessResult(type: string, value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (isFitnessTestType(type) && FITNESS_TESTS[type].run?.kind === "trial") {
    const s = Math.round(value);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  const dec = isFitnessTestType(type) ? FITNESS_TESTS[type].decimals : undefined;
  return dec != null ? value.toFixed(dec) : String(value);
}
