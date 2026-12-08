/**
 * MAS interval-session builder — turns a player's MAS speed ZONES into an actual running HIIT
 * session: reps × work / rest × sets at HIS km/h, with the per-rep distance. A format maps a
 * training goal to a work/rest structure (Buchheit & Laursen 2013 "weapons"); the SPEED comes from
 * the player's MAS zone (via the shared `intervalSpeedsFromMas` — never re-derived here).
 *
 * Descriptive planning aid the coach OWNS and adjusts — a starting template, not a prescription. It
 * never touches the readiness colour, the load target, or the daily decision (same framing as
 * sessionPlan.ts). Pure, no I/O; returns null (never a fabricated speed) when MAS is missing.
 *
 * Cite: Buchheit & Laursen 2013 (HIIT programming review, Part I — work/rest formats + intensity as % of MAS);
 * Buchheit 2008 (30-15 IFT / %VIFT). Same zones as periodization/index.ts.
 *
 * 2026-12-04 (coach's call):
 *  - Long intervals (4 × 4 min) run at 95% of MAS with 3 min rest, not the zone's 105%: most players hold MAS itself
 *    only ~4–6 min, so four 4-min bouts above it are not doable. Helgerud 2001's 4 × 4 was set by heart rate
 *    (90–95% of max, 3 min active rest); 90–95% of MAS as its running speed is MicroPulse's reading, not the paper's.
 *  - A course: straight (a loop, no turns) or shuttles of N m (e.g. touchline to touchline, 68 m). With shuttles each
 *    180° turn is taken as 0.7 s lost (the correction Kavanagh 2025 used for the 1200 m shuttle: 0.7 s a turn off the
 *    total time; practice, not validated against measured VO2max), i.e. 0.7 s × the rep's speed in metres off the
 *    straight distance, and the rep is given as lengths + metres. The MAS itself always comes from a straight test.
 */

import type { Bi } from "./peakPeriod";
import { intervalSpeedsFromMas } from "@/lib/micropulse/periodization";

export type HiitFormatId = "long" | "short" | "threshold" | "rsa" | "recovery";
export type MasConfidence = "high" | "moderate" | "low";

export interface HiitFormatDef {
  id: HiitFormatId; label: Bi; goal: Bi; zoneType: number;
  workSec: number; restSec: number; reps: number; sets: number; restBetweenSetsSec?: number;
  codNote?: boolean; nearMax?: boolean; continuous?: boolean; cite: string;
  /** Run at this % of MAS instead of the zone's (long intervals: 95%). */
  pctMas?: number;
}

/** Straight (loop / track, no turns) or shuttles between two lines `shuttleM` apart. */
export type IntervalCourse = { kind: "straight" } | { kind: "shuttle"; shuttleM: number };
/** Seconds a 180° turn costs (Kavanagh 2025's 1200 m shuttle correction; field practice, not validated). */
export const TURN_COST_S = 0.7;

export interface IntervalPrescription {
  format: HiitFormatId; label: Bi; goal: Bi;
  masKmh: number; pctMas: number; speedKmh: number; speedMs: number;
  workSec: number; restSec: number; reps: number; sets: number; restBetweenSetsSec: number | null;
  repDistanceM: number | null; totalWorkMin: number; totalSessionMin: number; sessionDistanceM: number | null;
  note: Bi; confidence: MasConfidence; cite: string;
  /** The course the rep distance is for. Shuttle: lengths + metres, the turns, and the straight distance it came from. */
  course: IntervalCourse;
  shuttle: { shuttleM: number; turnsPerRep: number; straightRepM: number; lengths: number; extraM: number; turnCostM: number } | null;
}

const CITE = "Buchheit & Laursen 2013 (HIIT programming review, Part I); Buchheit 2008 (30-15 IFT)";
const CITE_LONG = "Helgerud 2001 (4 × 4 min at 90–95% of max heart rate, 3 min active rest); Buchheit & Laursen 2013";

// The format weapons — editable starting defaults (the coach adjusts reps/rest to the block).
export const HIIT_FORMATS: Record<HiitFormatId, HiitFormatDef> = {
  long: {
    id: "long", zoneType: 4, pctMas: 95, workSec: 240, restSec: 180, reps: 4, sets: 1, cite: CITE_LONG,
    label: { en: "Long intervals", is: "Löng intervöl" },
    goal: { en: "VO₂max / aerobic power", is: "VO₂max / loftháð afl" },
  },
  short: {
    id: "short", zoneType: 4, workSec: 15, restSec: 15, reps: 15, sets: 2, restBetweenSetsSec: 180, codNote: true, cite: CITE,
    label: { en: "Short intervals (15-15)", is: "Stutt intervöl (15-15)" },
    goal: { en: "VO₂max at a lower mechanical load", is: "VO₂max með minna vélrænu álagi" },
  },
  threshold: {
    id: "threshold", zoneType: 3, workSec: 300, restSec: 75, reps: 3, sets: 1, cite: CITE,
    label: { en: "Threshold / tempo", is: "Þröskuldur / tempó" },
    goal: { en: "Extensive aerobic (tempo)", is: "Almennt loftháð þol (tempó)" },
  },
  rsa: {
    id: "rsa", zoneType: 5, workSec: 6, restSec: 20, reps: 7, sets: 2, restBetweenSetsSec: 240, codNote: true, nearMax: true, cite: CITE,
    label: { en: "Repeated-sprint (RSA)", is: "Endurteknir sprettir (RSA)" },
    goal: { en: "Speed endurance / repeated-sprint ability", is: "Hraðaþol / endurtekin sprettgeta" },
  },
  recovery: {
    id: "recovery", zoneType: 1, workSec: 1800, restSec: 0, reps: 1, sets: 1, continuous: true, cite: CITE,
    label: { en: "Aerobic / recovery run", is: "Loftháð / endurheimtar-hlaup" },
    goal: { en: "Recovery / aerobic base", is: "Endurheimt / loftháður grunnur" },
  },
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const r1 = (n: number) => Math.round(n * 10) / 10;
const pos = (v: number | undefined, fallback: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback);

/**
 * Build a per-player interval session for one format. Pure.
 * Speed comes only from `intervalSpeedsFromMas` at the format's zoneType. Returns null when MAS is
 * missing (the caller shows "record a MAS test first" — never a fabricated speed).
 */
export function buildIntervalSession(opts: {
  masKmh: number | null;
  masConfidence?: MasConfidence;
  format: HiitFormatId;
  overrides?: Partial<Pick<HiitFormatDef, "workSec" | "restSec" | "reps" | "sets">>;
  course?: IntervalCourse;
}): IntervalPrescription | null {
  const mas = num(opts.masKmh);
  if (mas === null || mas <= 0) return null;

  const def = HIIT_FORMATS[opts.format];
  if (!def) return null;

  const zone = intervalSpeedsFromMas(mas).find((z) => z.type === def.zoneType);
  const pctMas = def.pctMas ?? zone?.pctMas ?? 0;
  const speedKmh = def.pctMas != null ? r1(mas * (def.pctMas / 100)) : zone?.kmh ?? null;
  if (speedKmh === null) return null; // guard (mas present → won't happen, but never fabricate)

  const workSec = pos(opts.overrides?.workSec, def.workSec);
  const restSec = def.continuous ? 0 : Math.max(0, opts.overrides?.restSec ?? def.restSec);
  const reps = Math.round(pos(opts.overrides?.reps, def.reps));
  const sets = Math.round(pos(opts.overrides?.sets, def.sets));
  const restBetweenSetsSec = def.restBetweenSetsSec ?? null;

  const speedMs = speedKmh / 3.6;
  const straightRepM = Math.round(speedMs * workSec);
  const course: IntervalCourse = opts.course?.kind === "shuttle" && opts.course.shuttleM > 0 ? opts.course : { kind: "straight" };
  const shuttle = course.kind === "shuttle" && !def.continuous ? shuttleRep(straightRepM, course.shuttleM, TURN_COST_S * speedMs) : null;
  const repDistanceM = shuttle ? shuttle.lengths * shuttle.shuttleM + shuttle.extraM : straightRepM;
  const totalWorkMin = r1((workSec * reps * sets) / 60);
  const totalSessionMin = r1(((workSec + restSec) * reps * sets + (restBetweenSetsSec ?? 0) * Math.max(0, sets - 1)) / 60);
  const sessionDistanceM = repDistanceM * reps * sets;

  // Honest note: template, coach-owned, speed only as good as the MAS test. COD / near-max caveats.
  const codEn = shuttle
    ? ` Shuttles of ${shuttle.shuttleM} m: ${shuttle.turnsPerRep} turns a rep, each taken as ${TURN_COST_S} s lost (${shuttle.turnCostM} m) off the straight ${shuttle.straightRepM} m (Kavanagh 2025's turn correction; practice, not validated).`
    : def.codNote ? " Run with turns? Pick the shuttle length and the distance is cut for the turns." : "";
  const codIs = shuttle
    ? ` Skutlur ${shuttle.shuttleM} m: ${shuttle.turnsPerRep} snúningar á endurtekningu, hver talinn ${String(TURN_COST_S).replace(".", ",")} sek (${shuttle.turnCostM} m) af beinum ${shuttle.straightRepM} m (snúningaleiðrétting Kavanagh 2025; venja, ekki staðfest).`
    : def.codNote ? " Hlaupið með snúningum? Veldu lengd skutlunnar og vegalengdin styttist fyrir snúningana." : "";
  const nmEn = def.nearMax ? " Sprint reps are run near-maximal — the km/h shown is an indicative floor, not a cap." : "";
  const nmIs = def.nearMax ? " Sprettir eru nálægt hámarki — km/klst sem sýnt er er viðmiðunar-lágmark, ekki þak." : "";
  const note: Bi = {
    en: `Starting template (Buchheit & Laursen 2013) — the coach adjusts reps/rest to the block. Speeds are only as accurate as the MAS test; run it as time or as the marked distance on the pitch.${codEn}${nmEn} Descriptive planning aid — it never sets the readiness colour or the daily plan.`,
    is: `Byrjunar-sniðmát (Buchheit & Laursen 2013) — þjálfari stillir endurtekningar/hvíld eftir blokkinni. Hraðar eru aðeins jafn nákvæmir og MAS-prófið; keyrðu sem tíma eða mælda vegalengd á vellinum.${codIs}${nmIs} Lýsandi skipulags-hjálp — hún setur aldrei readiness-litinn eða dagsáætlunina.`,
  };

  return {
    format: def.id, label: def.label, goal: def.goal,
    masKmh: r1(mas), pctMas, speedKmh, speedMs: r1(speedMs),
    workSec, restSec, reps, sets, restBetweenSetsSec,
    repDistanceM, totalWorkMin, totalSessionMin, sessionDistanceM,
    note, confidence: opts.masConfidence ?? "moderate", cite: def.cite,
    course: shuttle ? course : { kind: "straight" }, shuttle,
  };
}

/** A straight rep distance as shuttles: the longest shuttle distance d that, counting `turnCostM` metres for each
 *  180° turn, fits the straight rep (d + turnCostM × turns ≤ straight). The rep starts on a line, so a turn comes after
 *  every full length except the last one run. */
export function shuttleRep(straightRepM: number, shuttleM: number, turnCostM: number): { shuttleM: number; turnsPerRep: number; straightRepM: number; lengths: number; extraM: number; turnCostM: number } {
  const turnsFor = (d: number) => Math.max(0, Math.ceil(d / shuttleM) - 1);
  let d = Math.max(0, Math.round(straightRepM));
  while (d > 0 && d + turnCostM * turnsFor(d) > straightRepM) d--;
  const lengths = Math.floor(d / shuttleM);
  return { shuttleM, turnsPerRep: turnsFor(d), straightRepM, lengths, extraM: Math.round(d - lengths * shuttleM), turnCostM: Math.round(turnCostM * 10) / 10 };
}
