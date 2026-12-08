/**
 * Suggested weight from the player's own bar speed (2026-12-06, the coach's call): "the system has the weights the
 * players used in the trap-bar deadlift and the Bulgarian split squat — suggest the weight for today's bar-speed target,
 * and move it when the player improves". Pure and client-safe; the sets come from GymAware (and hand-entered speeds).
 *
 * How a weight is found (the coach chose this order):
 *   1. His own load–speed line: at least 3 different weights with a measured speed in the 90 days up to his newest
 *      set, a line that falls (heavier = slower) and fits (r² ≥ 0.5). The weight is read off his line at the aim speed.
 *      Load from the athlete's own load–speed profile is how the paper's speed methods set the weight (Weakley 2021,
 *      Table 5); a pooled line is less accurate than the player's own (Thompson 2021).
 *   2. Otherwise his last measured weight: the heaviest weight on his newest day (median speed of its sets), moved by the squad's slope in
 *      the same lift (within-player slope, pooled over the squad's own sets). Said as such on the card.
 *   3. Neither: no number ("not enough measured sets yet") — never a made-up weight.
 *
 * MicroPulse's rules here (not from a paper): aim at the middle of a closed zone and 0.06 m/s inside an open one
 * (the ±0.06 m/s window of Weakley 2021, so a normal set stays in the zone); never more than 10% above the heaviest
 * weight he has a speed for, nor below 80% of his lightest; rounded to 2.5 kg. A newer set changes the line the next
 * time it is read — nothing is stored, so the suggestion moves by itself when the same weight moves faster.
 * Descriptive: the speed on the day decides (adjust 4–5% when the first rep is more than 0.06 m/s off). Never the
 * readiness colour.
 */
import type { Bi } from "@/lib/micropulse/load/peakPeriod";
import { DAY_RULES } from "@/lib/micropulse/strengthProgramming/dayRules";
import { QUALITY_LABEL } from "@/lib/micropulse/goalPlan/common";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";
import type { MdContext } from "@/lib/micropulse/strengthProgramming/types";
import { VBT_LOAD_STEP_PCT, VBT_TOLERANCE_MS } from "@/lib/micropulse/vbtMethods";
import { zoneForWrittenPct } from "./zoneToPct";

export type SpeedSet = { playerId: string; date: string; loadKg: number; meanV: number };
export type SpeedZone = { min: number; max: number | null };

/** The lifts this reads, by library id, with the GymAware exercise names that are the same lift. */
export const VBT_LOAD_LIFTS: Record<string, { name: string; sourceNames: string[] }> = {
  ex_trap_bar_dl: { name: "Trap-bar deadlift", sourceNames: ["Deadlift (Trap Bar)", "Trap bar deadlift", "Trap-bar deadlift"] },
  ex_bulgarian_ss: { name: "Bulgarian split squat", sourceNames: ["Squat (Bulgarian Split)", "Bulgarian split squat"] },
  // 2026-12-08 (the coach's call: "use whatever GymAware numbers a player has"). No day rule gives the bench a speed
  // zone and no load–velocity equation for it is in zoneToPct.ts, so it shows "last time" and gets a suggested weight
  // only when a session item carries its own zone.
  ex_bb_bench_press: { name: "Bench press", sourceNames: ["Bench Press", "Barbell bench press", "Bench press (barbell)"] },
};

/** Library id for a GymAware / logged exercise name, or null. */
export function liftIdForSourceName(name: string | null | undefined): string | null {
  const n = String(name ?? "").trim().toLowerCase();
  if (!n) return null;
  for (const [id, l] of Object.entries(VBT_LOAD_LIFTS)) if (l.sourceNames.some((s) => s.toLowerCase() === n)) return id;
  return null;
}

/** The lift a free-text line names ("Trap Bar Deadlift 3x5 @ …"), for the hand-written TV templates whose items carry
 *  no library id. Loose on spelling, strict on the lift: a dumbbell bench press is not the barbell bench. */
export function liftIdInText(text: string | null | undefined): string | null {
  const t = String(text ?? "").toLowerCase();
  if (!t) return null;
  if (/\b(trap|hex)[\s-]*bar\b/.test(t) && /\b(deadlift|dl)\b/.test(t)) return "ex_trap_bar_dl";
  if (/\bbulgarian\b/.test(t) || /\brfess?\b/.test(t)) return "ex_bulgarian_ss";
  if (/\bbench press\b/.test(t) && !/\b(db|dumbbell|incline|close[\s-]grip)\b/.test(t)) return "ex_bb_bench_press";
  return null;
}

export const OWN_LINE_WINDOW_DAYS = 90;
export const OWN_LINE_MIN_LOADS = 3;
export const OWN_LINE_MIN_R2 = 0.5;
/** His own slope from two weights (2026-12-08): the lighter one at most 90% of the heavier, and the slope between
 *  half and double the squad's (a noisy pair of sets must not set the weight). MicroPulse's guards, not from a study. */
export const OWN_SLOPE_MIN_SPREAD = 0.1;
export const OWN_SLOPE_VS_SQUAD: [number, number] = [0.5, 2];
export const MAX_ABOVE_HEAVIEST = 0.1;
export const MIN_OF_LIGHTEST = 0.8;
export const ROUND_KG = 2.5;
/** Older than this, the number is a start weight only (said on the card). */
export const STALE_DAYS = 56;
export const VBT_LOAD_CITATION = "Weakley 2021 · Thompson 2021";

export type LoadSpeedModel = {
  /** own_line: his own fitted line (3+ weights). own_slope: his last set moved by his OWN speed-per-kg, read between
   *  his lightest and heaviest weight. last_set: his last set moved by the squad's speed-per-kg. */
  method: "own_line" | "own_slope" | "last_set";
  /** m/s per kg (negative). */
  slope: number;
  /** own_slope only: the two weights the slope was read between (median speed at each). */
  own?: { lightKg: number; lightV: number; heavyKg: number; heavyV: number };
  intercept: number | null;
  r2: number | null;
  anchor: { date: string; loadKg: number; meanV: number };
  sets: number;
  loads: number;
  minKg: number;
  maxKg: number;
  latestDate: string;
};

export type LoadSuggestion = {
  kg: number;
  aimV: number;
  zone: SpeedZone;
  method: LoadSpeedModel["method"];
  ageDays: number;
  stale: boolean;
  /** The weight hit the 10% / 80% guard. */
  capped: "high" | "low" | null;
  headline: Bi;
  facts: Bi[];
};

const DAY_MS = 86_400_000;
const days = (later: string, earlier: string) => Math.round((Date.parse(`${later.slice(0, 10)}T12:00:00Z`) - Date.parse(`${earlier.slice(0, 10)}T12:00:00Z`)) / DAY_MS);
const valid = (s: SpeedSet) => Number.isFinite(s.loadKg) && s.loadKg > 0 && Number.isFinite(s.meanV) && s.meanV > 0.05 && s.meanV < 3 && /^\d{4}-\d{2}-\d{2}/.test(s.date);
const f2 = (v: number) => v.toFixed(2);
const isN = (s: string) => s.replace(/(\d)\.(\d)/g, "$1,$2");

/** The day's zone for a lift: the session item's own zone wins, else the day rule's (`DAY_RULES[md].liftZones`). */
export function dayZoneForLift(md: string | null | undefined, exerciseId: string, itemZone?: unknown): SpeedZone | null {
  if (itemZone && typeof itemZone === "object") {
    const { min, max } = itemZone as { min?: unknown; max?: unknown };
    if (typeof min === "number" && min > 0 && min < 3 && (max == null || (typeof max === "number" && max > min && max < 3))) return { min, max: (max as number | null | undefined) ?? null };
  }
  const rule = md ? DAY_RULES[md.toUpperCase() as MdContext] : undefined;
  return rule?.liftZones?.find((z) => z.ids.includes(exerciseId))?.zone ?? null;
}

/** A goal quality from a session item's `goalPlan.quality`, or null. */
export function goalQualityOf(x: unknown): GoalQuality | null {
  return typeof x === "string" && x in QUALITY_LABEL ? (x as GoalQuality) : null;
}

/** The zone for a session item and where it comes from: the item's own zone (the goal's when the item is part of his
 *  8-week goal plan — goalPlanGym writes the goal's zone on its lifts), else the day rule's. */
export function zoneForItem(md: string | null | undefined, exerciseId: string, itemZone?: unknown, itemGoal?: unknown): { zone: SpeedZone | null; goal: GoalQuality | null } {
  const own = dayZoneForLift(null, exerciseId, itemZone);
  if (own) return { zone: own, goal: goalQualityOf(itemGoal) };
  return { zone: dayZoneForLift(md, exerciseId), goal: null };
}

/** Where a lift's speed target comes from, in the order it is looked for. */
export type ZoneBasis =
  | { kind: "item"; goal: GoalQuality | null }
  | { kind: "day" }
  | { kind: "pct"; pctText: string; ref: string };

/**
 * The ONE place a lift's bar-speed target is found (the phone, both gym TVs and the coach panel read it):
 *   1. the session item's own zone (the goal's, when the item is part of his 8-week goal plan);
 *   2. the day rule's zone (MD-4, MD-3);
 *   3. (2026-12-08, the coach's call) the written % of max turned into the speed that % moves at in this lift, from
 *      the lift's own published equation (zoneToPct.ts: trap bar Gantois 2023, split squat Liao 2023);
 *   4. none: no suggested weight ("last time" only).
 */
export function resolveLiftZone(md: string | null | undefined, exerciseId: string, itemZone?: unknown, itemGoal?: unknown, intensity?: string | null): { zone: SpeedZone | null; basis: ZoneBasis | null } {
  const own = dayZoneForLift(null, exerciseId, itemZone);
  if (own) return { zone: own, basis: { kind: "item", goal: goalQualityOf(itemGoal) } };
  const day = dayZoneForLift(md, exerciseId);
  if (day) return { zone: day, basis: { kind: "day" } };
  const pct = zoneForWrittenPct(exerciseId, intensity);
  if (pct) return { zone: pct.zone, basis: { kind: "pct", pctText: pct.pctText, ref: pct.ref } };
  return { zone: null, basis: null };
}

function fit(sets: SpeedSet[]): { slope: number; intercept: number; r2: number } | null {
  const n = sets.length;
  if (n < 2) return null;
  const mx = sets.reduce((a, s) => a + s.loadKg, 0) / n;
  const my = sets.reduce((a, s) => a + s.meanV, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (const s of sets) { const dx = s.loadKg - mx, dy = s.meanV - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  if (sxx === 0 || syy === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy) };
}

/** The squad's slope in one lift: within-player (each player's sets around his own means), pooled; needs 3 players
 *  with 2+ different weights and a falling line. m/s per kg, or null. */
export function squadSlope(sets: SpeedSet[]): number | null {
  const by = new Map<string, SpeedSet[]>();
  for (const s of sets.filter(valid)) by.set(s.playerId, [...(by.get(s.playerId) ?? []), s]);
  let sxx = 0, sxy = 0, players = 0;
  for (const list of by.values()) {
    if (new Set(list.map((s) => s.loadKg)).size < 2) continue;
    const mx = list.reduce((a, s) => a + s.loadKg, 0) / list.length;
    const my = list.reduce((a, s) => a + s.meanV, 0) / list.length;
    for (const s of list) { sxx += (s.loadKg - mx) ** 2; sxy += (s.loadKg - mx) * (s.meanV - my); }
    players++;
  }
  if (players < 3 || sxx === 0) return null;
  const slope = sxy / sxx;
  return slope < 0 ? slope : null;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** His own speed-per-kg between his lightest and heaviest weight (median speed at each), or null: fewer than two
 *  weights, the two too close together, or the heavier one not slower. */
function ownTwoWeightSlope(win: SpeedSet[]): { slope: number; own: NonNullable<LoadSpeedModel["own"]> } | null {
  const kgs = [...new Set(win.map((s) => s.loadKg))].sort((a, b) => a - b);
  if (kgs.length < 2) return null;
  const lightKg = kgs[0], heavyKg = kgs[kgs.length - 1];
  if (lightKg > heavyKg * (1 - OWN_SLOPE_MIN_SPREAD)) return null;
  const at = (kg: number) => Math.round(median(win.filter((s) => s.loadKg === kg).map((s) => s.meanV)) * 1000) / 1000;
  const lightV = at(lightKg), heavyV = at(heavyKg);
  const slope = (heavyV - lightV) / (heavyKg - lightKg);
  return slope < 0 ? { slope, own: { lightKg, lightV, heavyKg, heavyV } } : null;
}

/** One player's model in one lift from his sets (any order), or null when there is nothing to read. */
export function buildLoadSpeedModel(own: SpeedSet[], squad: number | null): LoadSpeedModel | null {
  const ok = own.filter(valid);
  if (!ok.length) return null;
  const latestDate = ok.reduce((a, s) => (s.date > a ? s.date : a), ok[0].date).slice(0, 10);
  const win = ok.filter((s) => days(latestDate, s.date) <= OWN_LINE_WINDOW_DAYS);
  // The anchor: the heaviest weight on his newest day, at the median speed of its sets there (one tired set or one
  // fresh set does not move it).
  const newestDay = win.filter((s) => s.date.slice(0, 10) === latestDate);
  const topKg = Math.max(...newestDay.map((s) => s.loadKg));
  const mid = median(newestDay.filter((s) => s.loadKg === topKg).map((s) => s.meanV));
  const anchor = { date: latestDate, loadKg: topKg, meanV: Math.round(mid * 1000) / 1000 };
  const loads = new Set(win.map((s) => s.loadKg)).size;
  const base = { sets: win.length, loads, minKg: Math.min(...win.map((s) => s.loadKg)), maxKg: Math.max(...win.map((s) => s.loadKg)), latestDate, anchor };
  const line = loads >= OWN_LINE_MIN_LOADS ? fit(win) : null;
  if (line && line.slope < 0 && line.r2 >= OWN_LINE_MIN_R2) return { method: "own_line", slope: line.slope, intercept: line.intercept, r2: line.r2, ...base };
  // No usable line: his last set, moved by his OWN speed-per-kg when two of his weights give one (a player who loses
  // speed faster than the squad would otherwise be sent too heavy), else by the squad's.
  const hasSquad = squad != null && squad < 0;
  const two = ownTwoWeightSlope(win);
  if (two) {
    const ratio = hasSquad ? two.slope / (squad as number) : null;
    if (ratio == null || (ratio >= OWN_SLOPE_VS_SQUAD[0] && ratio <= OWN_SLOPE_VS_SQUAD[1])) return { method: "own_slope", slope: two.slope, intercept: null, r2: null, own: two.own, ...base };
  }
  if (hasSquad) return { method: "last_set", slope: squad as number, intercept: null, r2: null, ...base };
  return null;
}

/** The speed to aim at in a zone: the middle of a closed zone, 0.06 m/s inside an open one. */
export function aimSpeed(zone: SpeedZone): number {
  return zone.max == null ? zone.min + VBT_TOLERANCE_MS : (zone.min + zone.max) / 2;
}

const zoneText = (z: SpeedZone) => (z.max == null ? `≥ ${f2(z.min)} m/s` : `${f2(z.min)}–${f2(z.max)} m/s`);
const dateText = (iso: string) => iso.slice(0, 10);
function agoText(d: number): Bi {
  if (d <= 1) return { en: d === 1 ? "yesterday" : "today", is: d === 1 ? "í gær" : "í dag" };
  if (d < 14) return { en: `${d} days ago`, is: `fyrir ${d} dögum` };
  if (d < 60) return { en: `${Math.round(d / 7)} weeks ago`, is: `fyrir ${Math.round(d / 7)} vikum` };
  const m = Math.round(d / 30.44);
  return { en: `${m} months ago`, is: `fyrir ${m} mánuðum` };
}

/** The suggested weight for a zone, or null (no model, or the line gives no sensible weight). */
export function suggestLoad(model: LoadSpeedModel | null, zone: SpeedZone | null, today: string, goal?: GoalQuality | null, basis?: ZoneBasis | null): LoadSuggestion | null {
  if (!model || !zone) return null;
  const aimV = aimSpeed(zone);
  const raw = model.method === "own_line" && model.intercept != null
    ? (aimV - model.intercept) / model.slope
    : model.anchor.loadKg + (aimV - model.anchor.meanV) / model.slope;
  if (!Number.isFinite(raw) || raw <= 0) return null;
  const hi = model.maxKg * (1 + MAX_ABOVE_HEAVIEST);
  const lo = model.minKg * MIN_OF_LIGHTEST;
  const capped = raw > hi ? "high" : raw < lo ? "low" : null;
  // Rounded to 2.5 kg, and never past a guard: rounding goes down at the 10% ceiling and up at the 80% floor.
  let kg = Math.round(Math.min(hi, Math.max(lo, raw)) / ROUND_KG) * ROUND_KG;
  if (kg > hi) kg = Math.floor(hi / ROUND_KG + 1e-9) * ROUND_KG;
  if (kg < lo) kg = Math.ceil(lo / ROUND_KG - 1e-9) * ROUND_KG;
  kg = Math.max(ROUND_KG, kg);
  const ageDays = Math.max(0, days(today, model.latestDate));
  const stale = ageDays > STALE_DAYS;
  const a = model.anchor;
  const ago = agoText(ageDays);

  const fromPct = basis?.kind === "pct" ? basis : null;
  const facts: Bi[] = [
    fromPct
      ? { en: `Aim about ${f2(aimV)} m/s — the speed ${fromPct.pctText} of max moves at in this lift (${fromPct.ref}).`, is: `Miðaðu við um ${isN(f2(aimV))} m/s — hraðinn sem ${fromPct.pctText} af hámarki fer á í þessari lyftu (${fromPct.ref}).` }
      : goal
      ? { en: `Aim about ${f2(aimV)} m/s — your goal's zone (${QUALITY_LABEL[goal].en}) ${zoneText(zone)}.`, is: `Miðaðu við um ${isN(f2(aimV))} m/s — svæði markmiðsins þíns (${QUALITY_LABEL[goal].is}) ${isN(zoneText(zone))}.` }
      : { en: `Aim about ${f2(aimV)} m/s — today's zone ${zoneText(zone)}.`, is: `Miðaðu við um ${isN(f2(aimV))} m/s — svæði dagsins ${isN(zoneText(zone))}.` },
    model.method === "own_line"
      ? {
          en: `From your own load–speed line: ${model.sets} sets at ${model.loads} weights (${dateText(model.latestDate)}); last ${a.loadKg} kg moved ${f2(a.meanV)} m/s.`,
          is: `Úr þinni eigin þyngdar- og hraðalínu: ${model.sets} sett á ${model.loads} þyngdum (${dateText(model.latestDate)}); síðast fóru ${a.loadKg} kg á ${isN(f2(a.meanV))} m/s.`,
        }
      : model.method === "own_slope" && model.own
      ? {
          en: `From your last measured set: ${a.loadKg} kg at ${f2(a.meanV)} m/s (${dateText(a.date)}), moved by your own speed-per-kg (${model.own.lightKg} kg at ${f2(model.own.lightV)} m/s, ${model.own.heavyKg} kg at ${f2(model.own.heavyV)} m/s).`,
          is: `Úr síðasta mælda settinu þínu: ${a.loadKg} kg á ${isN(f2(a.meanV))} m/s (${dateText(a.date)}), fært eftir þínum eigin hraða á kg (${model.own.lightKg} kg á ${isN(f2(model.own.lightV))} m/s, ${model.own.heavyKg} kg á ${isN(f2(model.own.heavyV))} m/s).`,
        }
      : {
          en: `From your last measured set: ${a.loadKg} kg at ${f2(a.meanV)} m/s (${dateText(a.date)}), moved by the squad's own speed-per-kg in this lift.`,
          is: `Úr síðasta mælda settinu þínu: ${a.loadKg} kg á ${isN(f2(a.meanV))} m/s (${dateText(a.date)}), fært eftir hraða á kg hjá hópnum í þessari lyftu.`,
        },
  ];
  if (capped) facts.push(capped === "high"
    ? { en: `Held at 10% above the heaviest weight you have a speed for (${model.maxKg} kg).`, is: `Haldið við 10% yfir þyngstu þyngd sem þú átt hraða fyrir (${model.maxKg} kg).` }
    : { en: `Held at 80% of the lightest weight you have a speed for (${model.minKg} kg).`, is: `Haldið við 80% af léttustu þyngd sem þú átt hraða fyrir (${model.minKg} kg).` });
  facts.push(stale
    ? { en: `Measured ${ago.en} — a start weight: check it with your first set (more than 0.06 m/s off → change ${VBT_LOAD_STEP_PCT[0]}–${VBT_LOAD_STEP_PCT[1]}%).`, is: `Mælt ${ago.is} — upphafsþyngd: staðfestu með fyrsta setti (meira en 0,06 m/s frá → breyttu um ${VBT_LOAD_STEP_PCT[0]}–${VBT_LOAD_STEP_PCT[1]}%).` }
    : { en: `First rep more than 0.06 m/s off the aim → change ${VBT_LOAD_STEP_PCT[0]}–${VBT_LOAD_STEP_PCT[1]}%. Moves by itself with your new sets.`, is: `Fyrsta endurtekning meira en 0,06 m/s frá markinu → breyttu um ${VBT_LOAD_STEP_PCT[0]}–${VBT_LOAD_STEP_PCT[1]}%. Færist sjálft með nýjum settum.` });

  return {
    kg,
    aimV,
    zone,
    method: model.method,
    ageDays,
    stale,
    capped,
    headline: stale
      ? { en: `Start weight today: about ${kg} kg`, is: `Upphafsþyngd í dag: um ${kg} kg` }
      : { en: `Suggested weight today: ${kg} kg`, is: `Ráðlögð þyngd í dag: ${kg} kg` },
    facts,
  };
}

/** A set's weight and day, speed or not (GymAware, or the player's own log). */
export type LiftedSet = { date: string; loadKg: number };

/** What he lifted last time: the heaviest weight on his newest day BEFORE today (today's sets are in the log box). */
export function lastLifted(sets: LiftedSet[], today: string): { date: string; kg: number } | null {
  let date: string | null = null;
  for (const s of sets) if (s.date < today && s.loadKg > 0 && (!date || s.date > date)) date = s.date;
  if (!date) return null;
  const kg = Math.max(...sets.filter((s) => s.date === date && s.loadKg > 0).map((s) => s.loadKg));
  return { date, kg };
}

export type LoadChange = { prevKg: number; nowKg: number; date: string; reason: Bi };

/** What his newest day changed: the suggestion from his sets before that day vs with it (same zone). Null when there
 *  is no earlier read or no change. Never stored — read from the same sets every time. */
export function loadChangeFromNewestDay(own: SpeedSet[], squad: number | null, zone: SpeedZone, today: string): LoadChange | null {
  const ok = own.filter(valid);
  if (!ok.length) return null;
  const newest = ok.reduce((a, s) => (s.date > a ? s.date : a), ok[0].date).slice(0, 10);
  const before = ok.filter((s) => s.date.slice(0, 10) < newest);
  const prev = suggestLoad(buildLoadSpeedModel(before, squad), zone, today);
  const now = suggestLoad(buildLoadSpeedModel(ok, squad), zone, today);
  if (!prev || !now || prev.kg === now.kg) return null;
  // The plainest why: the same weight on both days, faster or slower.
  const day = ok.filter((s) => s.date.slice(0, 10) === newest);
  let reason: Bi = { en: `New sets on ${newest}.`, is: `Ný sett ${newest}.` };
  for (const s of [...day].sort((x, y) => y.loadKg - x.loadKg)) {
    const old = before.filter((b) => b.loadKg === s.loadKg).sort((x, y) => y.date.localeCompare(x.date))[0];
    if (old) {
      reason = {
        en: `${s.loadKg} kg moved ${f2(s.meanV)} m/s on ${newest} (was ${f2(old.meanV)} on ${old.date.slice(0, 10)}).`,
        is: `${s.loadKg} kg fóru á ${isN(f2(s.meanV))} m/s ${newest} (var ${isN(f2(old.meanV))} ${old.date.slice(0, 10)}).`,
      };
      break;
    }
  }
  return { prevKg: prev.kg, nowKg: now.kg, date: newest, reason };
}
