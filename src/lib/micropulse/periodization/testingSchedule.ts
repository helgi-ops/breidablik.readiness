/**
 * Pre-season TESTING schedule — what to measure, HOW to run it, and WHEN to repeat it across the
 * pre-season, so the coach re-baselines fitness (aerobic) and strength/neuromuscular qualities as the
 * players adapt. Descriptive/advisory — the coach schedules the sessions; nothing here sets the
 * readiness colour or a training decision.
 *
 * Repeat-testing rationale: pre-season adaptations move fast (detrained → trained), so a single
 * baseline goes stale — re-testing at block boundaries keeps MAS/velocity zones and strength loads
 * anchored to the player's CURRENT capacity (Buchheit 2008/2010; Bangsbo 2008; Mann/Weakley VBT;
 * Claudino 2017 CMJ monitoring; Bourne 2018 Nordic/eccentric).
 *
 * Pure, deterministic, null-safe. No readiness/decision/load-target import (boundary-tested).
 */

import { FITNESS_TESTS } from "@/lib/micropulse/load/fitnessTests";

type Bi = { en: string; is: string };

export type TestKey = "aerobic" | "cmj" | "maxStrength" | "nordbord" | "sprint";

/**
 * The team's aerobic test — one of the aerobic tests in the shared fitness-test registry
 * (`load/fitnessTests.ts`, the same list Conditioning records). The keys ARE the registry keys, so a
 * result recorded on Conditioning and the test the hub schedules are the same thing.
 */
export const AEROBIC_TEST_KEYS = [
  "ift_30_15", "yo_yo_ir1", "yo_yo_ir2", "msft_beep", "mas_vameval",
  "mas_run_4min", "mas_run_5min", "mas_run_6min",
  "mas_tt_1000_shuttle", "mas_tt_1200_shuttle", "mas_tt_1200", "mas_tt_1400", "mas_tt_1600", "mas_tt_2000",
] as const;
export type AerobicMode = (typeof AEROBIC_TEST_KEYS)[number];
export const DEFAULT_AEROBIC_TEST: AerobicMode = "ift_30_15";

export function isAerobicMode(x: unknown): x is AerobicMode {
  return typeof x === "string" && (AEROBIC_TEST_KEYS as readonly string[]).includes(x);
}

/** A saved choice or a recorded result as the aerobic test it is (null when it isn't one). */
export function aerobicModeOf(x: unknown): AerobicMode | null {
  return isAerobicMode(x) ? x : null;
}

/** What the test's number can honestly set: a running speed (MAS → interval speeds), an intermittent
 *  speed (VIFT → %VIFT), or a capacity trend only (Yo-Yo: distance, no speed). */
export type AerobicOutput = "mas" | "vift" | "capacity";
const AEROBIC_OUTPUT: Record<AerobicMode, AerobicOutput> = {
  ift_30_15: "vift", yo_yo_ir1: "capacity", yo_yo_ir2: "capacity",
  msft_beep: "mas", mas_vameval: "mas",
  mas_run_4min: "mas", mas_run_5min: "mas", mas_run_6min: "mas",
  mas_tt_1000_shuttle: "mas", mas_tt_1200_shuttle: "mas", mas_tt_1200: "mas", mas_tt_1400: "mas", mas_tt_1600: "mas", mas_tt_2000: "mas",
};

export type AerobicTestOption = { key: AerobicMode; label: Bi; output: AerobicOutput; note: Bi; cite: string };

/** The picker list — names + citations straight from the registry, plus what each test gives the plan. */
export const AEROBIC_TESTS: AerobicTestOption[] = AEROBIC_TEST_KEYS.map((key) => {
  const def = FITNESS_TESTS[key];
  const output = AEROBIC_OUTPUT[key];
  const note: Bi = output === "mas"
    ? { en: "Gives a running speed (MAS), so interval speeds follow the result.", is: "Gefur hlaupahraða (MAS), svo millibilshraðar fylgja niðurstöðunni." }
    : output === "vift"
      ? { en: "Gives VIFT for %VIFT intervals; the MAS shown from it is an estimate (× 0.86).", is: "Gefur VIFT fyrir %VIFT-millibil; MAS sem af því er reiknað er áætlun (× 0,86)." }
      : { en: "Gives a distance, not a speed. It tracks capacity; interval speeds stay on the last speed test or the squad default.", is: "Gefur vegalengd, ekki hraða. Það fylgist með getu; millibilshraðar haldast á síðasta hraðaprófi eða sjálfgefnu liðsgildi." };
  return { key, label: def.label, output, note, cite: def.citation };
});

/** Short name of a test for the chips: the aerobic chip names the team's chosen test. */
export function testShortName(key: TestKey, aerobicMode?: AerobicMode | null): Bi {
  if (key === "aerobic" && aerobicMode) return FITNESS_TESTS[aerobicMode].label;
  return TEST_SHORT[key];
}

// ── Every test the coach can put on the calendar (2026-11-30) ─────────────────────────────────────
// The five keys above are what the plan RECOMMENDS (they drive the "+ Schedule" suggestions and the
// "due now" counts). A coach may schedule any other test too: every test in the fitness registry
// (one 505 entry for both sides), the VALD tests, the movement screen and body composition. These
// extra keys are calendar entries only — they never change what the plan recommends.
type ExtraGroup = "fitness" | "speed" | "strength" | "screen";
const EXTRA: Array<{ key: string; group: ExtraGroup; label: Bi }> = [
  ...AEROBIC_TEST_KEYS.map((k) => ({ key: k as string, group: "fitness" as const, label: FITNESS_TESTS[k].label })),
  { key: "line_drill", group: "fitness", label: FITNESS_TESTS.line_drill.label },
  { key: "suicide_17s", group: "fitness", label: FITNESS_TESTS.suicide_17s.label },
  { key: "sprint_10m", group: "speed", label: FITNESS_TESTS.sprint_10m.label },
  { key: "sprint_30m", group: "speed", label: FITNESS_TESTS.sprint_30m.label },
  { key: "sprint_max", group: "speed", label: FITNESS_TESTS.sprint_max.label },
  { key: "cod_505", group: "speed", label: { en: "505 change of direction (left + right)", is: "505 stefnubreyting (vinstri + hægri)" } },
  { key: "imtp", group: "strength", label: { en: "IMTP (mid-thigh pull)", is: "IMTP (togpróf)" } },
  { key: "forceframe", group: "strength", label: { en: "ForceFrame (hip / groin)", is: "ForceFrame (mjöðm / nári)" } },
  { key: "movement_screen", group: "screen", label: { en: "Movement screen", is: "Hreyfiskimun" } },
  { key: "body_composition", group: "screen", label: { en: "Body composition", is: "Líkamssamsetning" } },
];
export const EXTRA_SCHEDULE_KEYS = EXTRA.map((e) => e.key);
/** Any key a scheduled test can carry: a recommended `TestKey` or one of the extras (validated by
 *  `isScheduleKey` in the API and by the table's check constraint). */
export type ScheduleKey = string;
const RECOMMENDED_KEYS: TestKey[] = ["aerobic", "cmj", "maxStrength", "nordbord", "sprint"];
export const SCHEDULE_KEYS: string[] = [...RECOMMENDED_KEYS, ...EXTRA_SCHEDULE_KEYS];
export function isScheduleKey(x: unknown): x is ScheduleKey {
  return typeof x === "string" && SCHEDULE_KEYS.includes(x);
}
const EXTRA_BY_KEY = new Map(EXTRA.map((e) => [e.key, e]));

/** Name of any scheduled test (recommended or extra); an unknown key shows as itself. */
export function scheduleTestName(key: ScheduleKey, aerobicMode?: AerobicMode | null): Bi {
  if ((RECOMMENDED_KEYS as string[]).includes(key)) return testShortName(key as TestKey, aerobicMode);
  return EXTRA_BY_KEY.get(key)?.label ?? { en: key, is: key };
}

const GROUP_LABEL: Record<ExtraGroup | "recommended", Bi> = {
  recommended: { en: "Recommended in this plan", is: "Mælt með í þessu plani" },
  fitness: { en: "Fitness and running tests", is: "Þol- og hlaupapróf" },
  speed: { en: "Speed and change of direction", is: "Hraði og stefnubreyting" },
  strength: { en: "Strength and force plates", is: "Styrkur og kraftplötur" },
  screen: { en: "Screening and body", is: "Skimun og líkami" },
};

/** The picker, grouped. The team's own aerobic test is already the "recommended" aerobic entry, so it
 *  is not listed twice. */
export function scheduleTestGroups(aerobicMode?: AerobicMode | null): Array<{ label: Bi; keys: ScheduleKey[] }> {
  const groups: Array<{ label: Bi; keys: ScheduleKey[] }> = [{ label: GROUP_LABEL.recommended, keys: RECOMMENDED_KEYS }];
  for (const g of ["fitness", "speed", "strength", "screen"] as const) {
    groups.push({ label: GROUP_LABEL[g], keys: EXTRA.filter((e) => e.group === g && e.key !== aerobicMode).map((e) => e.key) });
  }
  return groups;
}

export interface TestProtocol {
  key: TestKey;
  name: Bi;
  measures: Bi;      // what it quantifies
  prescribes: Bi;    // what the number then sets in the plan
  how: Bi[];         // the protocol cues (standardisation + execution)
  cite: string;
}

export interface TestPlan {
  protocol: TestProtocol;
  weeks: number[];   // pre-season week indices to run it (1 = first week)
  cadence: Bi;       // human phrasing of the repeat rhythm
  priority: "core" | "recommended";
}

const STANDARDISE: Bi = { en: "Standardise: same surface + footwear, ≥48 h rested, same time of day, full progressive warm-up.", is: "Staðlaðu: sama undirlag + skór, ≥48 klst hvíld, sami tími dags, full stigvaxandi upphitun." };

/** A protocol built from the registry entry (name, hint, result, citation) — used for the tests that have
 *  no hand-written protocol below, so no protocol text is invented. */
function registryProtocol(mode: AerobicMode): TestProtocol {
  const def = FITNESS_TESTS[mode];
  const output = AEROBIC_OUTPUT[mode];
  return {
    key: "aerobic",
    name: def.label,
    measures: def.hint,
    prescribes: output === "mas"
      ? { en: "MAS → interval speeds (%MAS) for running prescription.", is: "MAS → millibilshraða (%MAS) fyrir hlaupaáætlun." }
      : { en: "A capacity trend across the season. It gives no running speed, so interval speeds stay on the last speed test.", is: "Getu-þróun yfir tímabilið. Gefur engan hlaupahraða, svo millibilshraðar haldast á síðasta hraðaprófi." },
    how: [
      STANDARDISE,
      { en: `Record: ${def.resultLabel.en}.`, is: `Skráðu: ${def.resultLabel.is}.` },
    ],
    cite: def.citation,
  };
}

const aerobicProtocol = (mode: AerobicMode): TestProtocol => {
  if (mode === "yo_yo_ir1") {
    return {
      key: "aerobic",
      name: { en: "Yo-Yo IR1", is: "Yo-Yo IR1" },
      measures: { en: "High-intensity intermittent running capacity (total distance).", is: "Geta í ákafri endurtekinni hlaupavinnu (heildarvegalengd)." },
      prescribes: { en: "A capacity trend across the season. It gives no running speed, so interval speeds stay on the last speed test.", is: "Getu-þróun yfir tímabilið. Gefur engan hlaupahraða, svo millibilshraðar haldast á síðasta hraðaprófi." },
      how: [
        { en: "Standardise: same surface + footwear, ≥48 h rested, same time of day, full progressive warm-up.", is: "Staðlaðu: sama undirlag + skór, ≥48 klst hvíld, sami tími dags, full stigvaxandi upphitun." },
        { en: "20 m shuttles to the beeps with a 10 m active recovery jog each turn; stop at the 2nd failure to reach the line.", is: "20 m shuttles eftir píptóni með 10 m virkri hvíld á hverjum snúningi; hættu við 2. sinn sem línan næst ekki." },
        { en: "Record the last completed stage → total distance (m).", is: "Skráðu síðasta kláraða stig → heildarvegalengd (m)." },
      ],
      cite: "Bangsbo 2008; Krustrup 2003",
    };
  }
  if (mode === "mas_vameval") {
    return {
      key: "aerobic",
      name: { en: "VAMEVAL", is: "VAMEVAL" },
      measures: { en: "Maximal aerobic speed (MAS) via an incremental track test.", is: "Hámarks loftháður hraði (MAS) með stigvaxandi brautarprófi." },
      prescribes: { en: "MAS → interval speeds (%MAS) for running prescription.", is: "MAS → millibilshraða (%MAS) fyrir hlaupaáætlun." },
      how: [
        { en: "Standardise: track with cones every 20 m, ≥48 h rested, same time of day, full warm-up.", is: "Staðlaðu: braut með keilum á 20 m fresti, ≥48 klst hvíld, sami tími dags, full upphitun." },
        { en: "Start ~8 km/h, +0.5 km/h each minute, run to the audio pace; stop when the player can't hold the cone pace.", is: "Byrja ~8 km/klst, +0,5 km/klst á mínútu, halda hljóð-hraða; hætta þegar keilu-hraði næst ekki." },
        { en: "MAS = speed of the last completed stage (km/h).", is: "MAS = hraði síðasta kláraða stigs (km/klst)." },
      ],
      cite: "Cazorla 1990 (protocol); Bok & Foster 2021 (field-test validity); di Prampero 1986",
    };
  }
  if (mode !== "ift_30_15") return registryProtocol(mode);
  return {
    key: "aerobic",
    name: { en: "30-15 IFT", is: "30-15 IFT" },
    measures: { en: "Intermittent fitness — the end velocity VIFT (intermittent running + change of direction + recovery).", is: "Millibils-þol — lokahraði VIFT (millibilshlaup + stefnubreyting + endurheimt)." },
    prescribes: { en: "VIFT → individualised HIIT speeds (%VIFT) for interval prescription.", is: "VIFT → einstaklingsmiðaða HIIT-hraða (%VIFT) fyrir millibilsáætlun." },
    how: [
      { en: "Standardise: same surface + footwear, ≥48 h rested, same time of day, full progressive warm-up.", is: "Staðlaðu: sama undirlag + skór, ≥48 klst hvíld, sami tími dags, full stigvaxandi upphitun." },
      { en: "40 m course; 30 s runs / 15 s walking recovery to the audio; +0.5 km/h per stage.", is: "40 m braut; 30 s hlaup / 15 s göngu-hvíld eftir hljóði; +0,5 km/klst á stig." },
      { en: "Stop when the player fails to reach the zone 3× or can't keep pace; VIFT = last completed stage speed.", is: "Hætta þegar leikmaður nær ekki svæðinu 3× eða heldur ekki hraða; VIFT = hraði síðasta kláraða stigs." },
    ],
    cite: "Buchheit 2008/2010",
  };
};

const CMJ: TestProtocol = {
  key: "cmj",
  name: { en: "CMJ (jump)", is: "CMJ (stökk)" },
  measures: { en: "Neuromuscular readiness + lower-limb power (jump height, RSI-mod).", is: "Taugavöðva-viðbragð + neðri-útlima kraftur (stökkhæð, RSI-mod)." },
  prescribes: { en: "Fatigue/adaptation trend (monitoring), not a load by itself.", is: "Þreytu/aðlögunar-þróun (vöktun), ekki álag í sjálfu sér." },
  how: [
    { en: "3 maximal jumps, hands on hips, ~10 s apart; standardise footwear + surface + time of day.", is: "3 hámarks-stökk, hendur á mjöðmum, ~10 s á milli; staðlaðu skó + undirlag + tíma dags." },
    { en: "Take the trial MEAN (not the single best) as the day's value; flag beyond the player's own CV.", is: "Taktu MEÐALTAL tilrauna (ekki eitt besta) sem gildi dagsins; flaggaðu umfram eigin CV leikmanns." },
    { en: "Force plate (ForceDecks) preferred; a jump mat gives height only.", is: "Kraftplata (ForceDecks) helst; stökkmotta gefur aðeins hæð." },
  ],
  cite: "Claudino 2017; Gathercole 2015",
};

const MAX_STRENGTH: TestProtocol = {
  key: "maxStrength",
  name: { en: "Max strength (VBT / 1RM)", is: "Hámarksstyrkur (VBT / 1RM)" },
  measures: { en: "Maximal strength via a load-velocity profile or an estimated 1RM.", is: "Hámarksstyrkur með hraða-álags sniði eða áætluðu 1RM." },
  prescribes: { en: "Working loads (%1RM) + velocity targets for the strength blocks.", is: "Vinnuálag (%1RM) + hraðamörk fyrir styrktarlotur." },
  how: [
    { en: "Build up in the main lift; record bar velocity at each load to fit the load-velocity line.", is: "Byggðu upp í aðal-lyftu; skráðu stangarhraða við hvert álag til að fitta hraða-álags línu." },
    { en: "Estimate 1RM from the velocity at a submax load (avoids true-max testing on detrained players).", is: "Áætlaðu 1RM út frá hraða við undir-hámarks álag (forðast raun-hámark á vanþjálfuðum)." },
    { en: "Re-profile at each block boundary — strength moves fast early in pre-season.", is: "Endur-profílaðu við hver lotuskil — styrkur breytist hratt snemma í undirbúningi." },
  ],
  cite: "Mann 2015; Weakley 2021 (VBT)",
};

const NORDBORD: TestProtocol = {
  key: "nordbord",
  name: { en: "NordBord (eccentric hamstring)", is: "NordBord (sérvirkni aftanlæris)" },
  measures: { en: "Eccentric hamstring strength + left/right asymmetry.", is: "Sérvirkur styrkur aftanlæris + hægri/vinstri ósamhverfa." },
  prescribes: { en: "Injury-risk flag + a Nordic/eccentric emphasis where low or asymmetric.", is: "Meiðsla-áhættu flagg + Nordic/sérvirkni áhersla þar sem lágt eða ósamhverft." },
  how: [
    { en: "Bilateral Nordic on the device; 3 reps; record peak force (N) each side + % imbalance.", is: "Tvíhliða Nordic á tækinu; 3 endurtekningar; skráðu hámarkskraft (N) hvorum megin + % ójafnvægi." },
    { en: "Same warm-up + rested; re-test through pre-season as eccentric capacity builds.", is: "Sama upphitun + hvíld; endurtaktu gegnum undirbúning eftir því sem sérvirkni byggist." },
  ],
  cite: "Bourne 2018; Opar 2013",
};

const SPRINT: TestProtocol = {
  key: "sprint",
  name: { en: "Sprint (10-30 m + max velocity)", is: "Sprettur (10-30 m + hámarkshraði)" },
  measures: { en: "Acceleration (10 m) + maximal sprinting speed (flying 10-30 m).", is: "Hröðun (10 m) + hámarks spretthraði (fljúgandi 10-30 m)." },
  prescribes: { en: "Speed reserve + high-speed-running exposure targets.", is: "Hraðaforða + háhraðahlaups-viðmið." },
  how: [
    { en: "Timing gates; ≥48 h rested; full sprint-specific warm-up + 2-3 build-ups; best of 2-3 trials.", is: "Tímahlið; ≥48 klst hvíld; full sprett-sértæk upphitun + 2-3 uppbyggingar; besta af 2-3 tilraunum." },
    { en: "Record 10 m (accel) + peak flying velocity (m/s or km/h).", is: "Skráðu 10 m (hröðun) + hámarks fljúgandi hraða (m/s eða km/klst)." },
  ],
  cite: "Haugen 2019",
};

/** Spread test weeks across the pre-season: baseline (wk 1), a mid re-test, and an end-of-block re-test. */
function boundaryWeeks(preseasonWeeks: number): number[] {
  const w = Math.max(1, Math.round(preseasonWeeks));
  if (w <= 2) return Array.from({ length: w }, (_, i) => i + 1);
  const mid = Math.max(2, Math.round(w / 2));
  return Array.from(new Set([1, mid, w])).sort((a, b) => a - b);
}

export interface TestingScheduleOpts {
  preseasonWeeks: number;
  hasGps?: boolean;         // GPS team → sprint/HSR testing is more actionable
  hasVald?: boolean;        // VALD ForceDecks/NordBord available
  aerobicMode?: AerobicMode | null; // the team's chosen aerobic test (default 30-15 IFT)
}

/**
 * The recommended pre-season testing schedule. Aerobic + max-strength re-test at block boundaries;
 * CMJ is a weekly monitoring test; NordBord + sprint are recommended add-ons (VALD/GPS gated).
 */
export function recommendTestingSchedule(opts: TestingScheduleOpts): TestPlan[] {
  const w = Math.max(1, Math.round(opts.preseasonWeeks));
  const bounds = boundaryWeeks(w);
  const everyWeek = Array.from({ length: w }, (_, i) => i + 1);
  const plans: TestPlan[] = [];

  plans.push({
    protocol: aerobicProtocol(opts.aerobicMode ?? DEFAULT_AEROBIC_TEST),
    weeks: bounds,
    cadence: { en: "Baseline in week 1, then re-test every ~3-4 weeks (block boundaries).", is: "Grunnmæling í viku 1, svo endurtaka á ~3-4 vikna fresti (lotuskil)." },
    priority: "core",
  });

  plans.push({
    protocol: MAX_STRENGTH,
    weeks: Array.from(new Set([1, w])).sort((a, b) => a - b),
    cadence: { en: "Profile at the start and end of the pre-season block (and each new block).", is: "Profílaðu í upphafi og lok undirbúningslotu (og hverrar nýrrar lotu)." },
    priority: "core",
  });

  if (opts.hasVald !== false) {
    plans.push({
      protocol: CMJ,
      weeks: everyWeek,
      cadence: { en: "Weekly monitoring (same day each week) — track the trend, not one number.", is: "Vikuleg vöktun (sami dagur í viku) — fylgstu með þróun, ekki einni tölu." },
      priority: "core",
    });
    plans.push({
      protocol: NORDBORD,
      weeks: bounds,
      cadence: { en: "Baseline + re-test through pre-season as eccentric capacity builds.", is: "Grunnmæling + endurtaka gegnum undirbúning eftir því sem sérvirkni byggist." },
      priority: "recommended",
    });
  }

  plans.push({
    protocol: SPRINT,
    weeks: Array.from(new Set([1, w])).sort((a, b) => a - b),
    cadence: { en: "Baseline + an end-of-pre-season re-test.", is: "Grunnmæling + endurmæling í lok undirbúnings." },
    priority: opts.hasGps ? "recommended" : "recommended",
  });

  return plans;
}

// ── Season-long testing (Macro / Meso) ───────────────────────────────────────────────────────────
// Short labels for the compact timeline chips.
export const TEST_SHORT: Record<TestKey, Bi> = {
  aerobic: { en: "Aerobic", is: "Þol" },
  cmj: { en: "CMJ", is: "CMJ" },
  maxStrength: { en: "Strength", is: "Styrkur" },
  nordbord: { en: "NordBord", is: "NordBord" },
  sprint: { en: "Sprint", is: "Sprettur" },
};

export type BlockTestGoal = "accum" | "transmute" | "realize" | "deload";

export interface BlockTesting {
  protocols: TestProtocol[]; // which performance tests to run at this block
  when: Bi;                  // when within the block + why (the coach-facing "when to test")
}

/**
 * Which performance tests to run for a Meso block, by its goal — the in-season extension of the
 * "re-test at block boundaries" rule. Accumulation re-baselines aerobic + strength; Transmutation
 * re-checks speed; Realization is monitoring-only (no fatiguing tests into matches); the deload week
 * is the low-fatigue window to re-profile strength + CMJ. Descriptive — the coach schedules it.
 */
export function testsForBlock(goal: BlockTestGoal, opts: { hasVald?: boolean; hasGps?: boolean; aerobicMode?: AerobicMode | null } = {}): BlockTesting {
  const aer = aerobicProtocol(opts.aerobicMode ?? DEFAULT_AEROBIC_TEST);
  const vald = opts.hasVald !== false;
  if (goal === "accum") {
    return {
      protocols: [aer, MAX_STRENGTH, ...(vald ? [NORDBORD, CMJ] : [])],
      when: { en: "At the block start — re-baseline aerobic + max strength so the new zones/loads fit current capacity.", is: "Við upphaf lotu — endur-grunnmæla þol + hámarksstyrk svo ný svæði/álög passi núverandi getu." },
    };
  }
  if (goal === "transmute") {
    return {
      protocols: [aer, SPRINT, ...(vald ? [CMJ] : [])],
      when: { en: "At the block start — re-check running speed + sprint as the work turns football-specific.", is: "Við upphaf lotu — endurmæla hlaupahraða + sprett þegar vinnan verður fótbolta-sértæk." },
    };
  }
  if (goal === "realize") {
    return {
      protocols: [...(vald ? [CMJ] : []), SPRINT],
      when: { en: "Monitoring only — track the CMJ trend; keep it light, no fatiguing tests into the matches.", is: "Aðeins vöktun — fylgstu með CMJ-þróun; haltu léttu, engin þreytandi próf inn í leikina." },
    };
  }
  return {
    protocols: vald ? [CMJ, MAX_STRENGTH] : [MAX_STRENGTH],
    when: { en: "Deload week = a low-fatigue window to re-profile max strength + CMJ before the next build.", is: "Niðurtröppunarvika = lág-þreytu gluggi til að endur-profíla hámarksstyrk + CMJ fyrir næstu uppbyggingu." },
  };
}
