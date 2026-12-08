/**
 * One-leg swap options on the session's main two-leg lift (2026-12-08, the coach's call). Pure — no DB.
 *
 * The main lift stays the team's two-leg lift (the first on the coach's list). The player may swap it that day for a
 * one-leg lift from the team's list: on the phone ("Swap exercise") and shown on the gym TV ("or …"). It never becomes
 * the default: the engine still puts a one-leg lift in that spot by itself only when a left/right difference of 10%
 * or more is confirmed by the coach (asymmetryReview.ts).
 *
 * Which lifts: the player's own one-leg picks first, then the team's one-leg list in the coach's order; at most
 * `ONE_LEG_SWAP_MAX`. Never one today's safety rules rule out, and never one already in the session.
 *
 * The dose is the one-leg lift's own, not the two-leg lift's: its reps, load and cue for the day from the library, in
 * the spot's rest, with the spot's sets but never more than the lift's own (the same reading the team-list step uses
 * when a lift of another kind fills a spot, index.ts `applyTeamPalette`). Only a lift with a dose of its own for that
 * day is offered (or for the day that day's rule stands in for: MD-5 reads MD-4's): another day's dose is never
 * borrowed, so a max-strength dose does not land on a speed day.
 *
 * Only in a HEAVY lift's place: not when the main lift is the day's fast lift (a bar-speed zone from 0.80 m/s, its
 * own or the day rule's for that lift — MD-3's trap bar). That lift is there for bar speed, and a one-leg lift has no
 * fast zone to take its place. In a contrast round the one-leg lift stands where the heavy lift stood, first in the
 * round (the engine does the same when it puts a one-leg lift there itself).
 *
 * On a lift of the player's 8-week goal plan (2026-12-08, the coach's call) the dose is the GOAL's, not the one-leg
 * lift's own: the goal's sets, its reps on each side, its rest and its % of max. The % carries, the bar speed does not
 * (the same % moves at different speeds in different lifts): a one-leg lift with a load–velocity line of its own (the
 * Bulgarian split squat, Liao 2023) gets the speed that % stands for in that lift as its zone; the others keep the %
 * as written and have no zone. The goal's stamp stays on the item, so the goal card still reads the session as done.
 * A goal lift with no % to carry (none written, and no line to read its zone into a %) gets no one-leg option. The
 * week rule's light version close to the match (MD-2 / MD-1) is not a goal lift in this sense and has none.
 *
 * The day rules are checked last here too: each option is tried in the session and run through `enforceDayRules`. It
 * is offered with the dose the day rules leave it, and only when no other exercise in the session would have to give
 * up sets or reps to make room. When that cannot be done even with one set, the option is not offered that day.
 */
import type { ExerciseDose, PrescribedExercise, StrengthSession } from "./types";
import { EXERCISES_BY_ID } from "./exerciseLibrary";
import { DAY_RULES, coachOwn, enforceDayRules } from "./dayRules";
import { speedZoneText } from "./weekRule";
import { pctForZone, zoneForWrittenPct } from "@/lib/micropulse/vbtLoad/zoneToPct";
import { PRIMER_ONLY_IDS } from "./palette";
import { pickPool } from "./playerPicks";

/** Most one-leg options shown on the main lift. */
export const ONE_LEG_SWAP_MAX = 3;
/** A main lift whose bar-speed zone starts here or faster is the day's fast lift (dayRules.ts `dayCategoryOf`). */
const FAST_FROM_MPS = 0.8;

export type OneLegOption = {
  id: string;
  name: string;
  /** One of the player's own one-leg picks. */
  mine: boolean;
  /** The dose it takes in the main lift's spot today, after the day rules. */
  dose: ExerciseDose;
};

type Spot = { b: number; i: number; ex: PrescribedExercise };

/**
 * The session's main two-leg lift: its first compound lift (the gym TV's "main"). Null when that lift is not one to
 * swap for a one-leg lift: the day's primer, a coach's own swap (the coach decides last), a safety rule's addition,
 * the near-match dose, or — for the team's own lift — a lift run by a bar-speed zone of its own or the day's fast lift
 * (the day rule's zone for it starts at 0.80 m/s or faster): a one-leg lift has no zone to take its place. A lift of
 * the 8-week goal plan is one to swap (its % of max carries to the one-leg lift, see the file comment).
 */
export function mainTwoLegLift(session: StrengthSession | null | undefined): Spot | null {
  if (!session) return null;
  const blocks = session.blocks;
  for (let b = 0; b < blocks.length; b++) {
    for (let i = 0; i < blocks[b].exercises.length; i++) {
      const ex = blocks[b].exercises[i];
      if (ex.category !== "COMPOUND_STRENGTH") continue;
      const lib = EXERCISES_BY_ID.get(ex.exerciseId);
      const dayZone = DAY_RULES[session.mdContext]?.liftZones?.find((z) => z.ids.includes(ex.exerciseId))?.zone;
      const fast = !!dayZone && dayZone.min >= FAST_FROM_MPS;
      const goal = !!ex.goalPlan && !ex.goalPlan.nearMatch;
      const team = !ex.goalPlan && !ex.dose.speedZone && !fast;
      const own = !!lib && !lib.isUnilateral && !ex.primer && !PRIMER_ONLY_IDS.has(ex.exerciseId)
        && !coachOwn(ex) && !ex.isAdaptiveAddition && !ex.dose.nearMatch && ex.dose.sets > 0 && (goal || team);
      return own ? { b, i, ex } : null;
    }
  }
  return null;
}

/** The other exercises of a session and their doses, as one string (to see whether a swap changed any of them). */
const others = (s: StrengthSession | null, skipId: string): string =>
  JSON.stringify((s?.blocks ?? []).flatMap((b) => b.exercises.filter((e) => e.exerciseId !== skipId).map((e) => [e.exerciseId, e.dose])));

/** The session with the one-leg lift in the main lift's spot. */
function withLift(session: StrengthSession, at: Spot, next: PrescribedExercise): StrengthSession {
  return {
    ...session,
    blocks: session.blocks.map((b, bi) => (bi !== at.b ? b : { ...b, exercises: b.exercises.map((e, i) => (i === at.i ? next : e)) })),
  };
}

const WRITTEN_PCT = /(?:[≈≤~]\s*)?\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*%\s*(?:1\s*RM|of max)/i;

/** The % of max a goal lift is done at: the % written on its dose, else the % its bar-speed zone stands for in that
 *  lift's own load–velocity line. Null when there is neither (no number rather than a guess). */
export function goalPctText(ex: Pick<PrescribedExercise, "exerciseId" | "dose">): string | null {
  const written = ex.dose.intensity?.match(WRITTEN_PCT)?.[0];
  if (written) return written.replace(/\s+/g, " ").trim();
  const p = ex.dose.speedZone ? pctForZone(ex.exerciseId, ex.dose.speedZone) : null;
  if (!p) return null;
  return p.lo == null ? `≤ ${p.hi}% 1RM` : p.lo === p.hi ? `≈ ${p.hi}% 1RM` : `≈ ${p.lo}–${p.hi}% 1RM`;
}

/** The goal's dose on a one-leg lift: its sets, its reps on each side, its rest, its % of max; the speed that % stands
 *  for in the one-leg lift when that lift has a line of its own. Null when the goal lift has no % to carry. */
function goalDoseFor(goalEx: PrescribedExercise, oneLegId: string, sets: number): ExerciseDose | null {
  const pct = goalPctText(goalEx);
  if (!pct) return null;
  // An open "≤ 65%" has no two ends to read into a zone.
  const zone = /^≤/.test(pct) ? null : zoneForWrittenPct(oneLegId, pct)?.zone ?? null;
  const zText = zone ? speedZoneText(zone) : null;
  // The goal's own cue without its bar-speed sentence (that speed is the two-leg lift's).
  const planCue = (goalEx.dose.cue ?? "").split(" · ").filter((c) => c && !/^Bar speed /i.test(c)).join(" · ");
  const cue = [planCue, zText ? `Bar speed ${zText}: add weight if it is faster, take weight off if slower` : ""].filter(Boolean).join(" · ");
  const reps = /each (side|leg)/i.test(goalEx.dose.reps) ? goalEx.dose.reps : `${goalEx.dose.reps} each side`;
  return {
    sets, reps, rest: goalEx.dose.rest, intraRepRestSec: null,
    intensity: [pct, zText].filter(Boolean).join(" · "),
    ...(cue ? { cue } : {}),
    ...(goalEx.dose.velocityLossCap ? { velocityLossCap: goalEx.dose.velocityLossCap } : {}),
    ...(zone ? { speedZone: zone } : {}),
  };
}

/**
 * The one-leg swap options for an exercise of a session: empty unless it is the session's main two-leg lift.
 */
export function oneLegOptionsFor(session: StrengthSession | null | undefined, ex: Pick<PrescribedExercise, "exerciseId">): OneLegOption[] {
  if (!session) return [];
  const at = mainTwoLegLift(session);
  if (!at || at.ex.exerciseId !== ex.exerciseId) return [];
  const pool = pickPool("unilateral_strength", session.teamPalette);
  if (!pool.length) return [];
  const picks = (session.playerPicks?.unilateral_strength ?? []).filter((id) => pool.includes(id));
  const blocked = new Set<string>(session.blockedExerciseIds ?? []);
  const inSession = new Set(session.blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)));
  const order = [...picks, ...pool.filter((id) => !picks.includes(id))];
  const md = session.mdContext;
  const sameAs = DAY_RULES[md]?.sameAs;

  // What the day rules make of the session as it stands: the options are compared with this, so a change the day rules
  // would make anyway is not read as the swap's.
  const base = others(enforceDayRules(session), at.ex.exerciseId);
  const out: OneLegOption[] = [];
  for (const id of order) {
    if (out.length >= ONE_LEG_SWAP_MAX) break;
    const lib = EXERCISES_BY_ID.get(id);
    if (!lib || !lib.isUnilateral || blocked.has(id) || inSession.has(id)) continue;
    const goal = at.ex.goalPlan;
    const own = goal ? null : lib.defaultDosing[md] ?? (sameAs ? lib.defaultDosing[sameAs] : undefined);
    if (!goal && !own) continue;
    for (let sets = own ? Math.min(at.ex.dose.sets, own.sets) : at.ex.dose.sets; sets >= 1; sets--) {
      const dose = own ? { ...at.ex.dose, sets, reps: own.reps, intensity: own.intensity, cue: own.cue } : goalDoseFor(at.ex, lib.id, sets);
      if (!dose) break;
      const next: PrescribedExercise = {
        exerciseId: lib.id,
        nameEN: lib.nameEN,
        nameIS: lib.nameIS,
        category: lib.category,
        dose,
        ...(goal ? { goalPlan: goal } : {}),
      };
      const checked = enforceDayRules(withLift(session, at, next));
      const kept = checked?.blocks.flatMap((b) => b.exercises).find((e) => e.exerciseId === lib.id);
      if (!kept || kept.dose.sets < 1 || others(checked, lib.id) !== base) continue;
      out.push({ id: lib.id, name: lib.nameEN || lib.nameIS, mine: picks.includes(id), dose: kept.dose });
      break;
    }
  }
  return out;
}
