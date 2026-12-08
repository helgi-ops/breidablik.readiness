/**
 * Primer first, then power, then strength (the coach's rule, 2026-12-08, with the goal TV view; skill
 * "æfingauppsetning": in a power/strength session the power exercises always come first).
 *
 * Runs last on a built session, after the day rules and the new-exercise rule, so nothing reorders it again. It only
 * moves things, never adds, removes or changes a dose:
 *   1. The primer block (the Yuri, `PRIMER_ONLY_IDS`) goes first after the warm-up.
 *   2. In a plain block (no method), power exercises go before the block's first strength exercise.
 *   3. A plain power block that comes after a plain block with a strength lift moves up to just before it.
 * Left as designed:
 *   - A block with a method (contrast, cluster, … — `structureId` or FRENCH_CONTRAST): in a contrast set the heavy lift
 *     comes before the jump by design (the coach's call, 2026-11-18). A finisher after it stays after it.
 *   - A template primer block (type POWER_PRIMER), e.g. the isometric primer on MD-2 / MD-1 that comes before the light
 *     jumps on purpose (potentiation). It is a primer, not a strength block.
 * Everything else (prevention, upper body, accessories, a coach's own block) stays where it was. Pure.
 */

import type { AppliedAdaptation, PrescribedExercise, SessionBlock, StrengthSession } from "./types";
import { PREVENTION_IDS, STRENGTH_CATS, dayCategoryOf } from "./dayRules";
import { PRIMER_ONLY_IDS } from "./palette";

export const SESSION_ORDER = "SESSION_ORDER";
export const SESSION_ORDER_SOURCE =
  "MicroPulse rule (the coach's call, 2026-12-08): primer first, then power, then strength. Contrast sets keep the heavy lift first (the method).";

/** The day's primer (yuriPrimer.ts: IMTP or the Yuri), or the Yuri anywhere. */
const isPrimer = (ex: PrescribedExercise) => !!ex.primer || PRIMER_ONLY_IDS.has(ex.exerciseId);
/** A fast exercise: jumps, throws, Olympic-style pulls, sprints, the primer. */
export function isPowerExercise(ex: PrescribedExercise): boolean {
  if (isPrimer(ex)) return true;
  const c = dayCategoryOf(ex);
  return c === "plyo" || c === "ballistic" || c === "fast" || c === "med_ball" || c === "sprint";
}
/** A strength lift (heavy compound, single-leg, posterior chain, isometric); not the Nordic / Copenhagen. */
export function isStrengthExercise(ex: PrescribedExercise): boolean {
  return STRENGTH_CATS.has(ex.category) && !PREVENTION_IDS.has(ex.exerciseId) && !isPowerExercise(ex);
}
const isWarmup = (b: SessionBlock) => b.type === "PREP" || b.type === "MOBILITY";
const hasMethod = (b: SessionBlock) => !!b.structureId || b.type === "FRENCH_CONTRAST";
const isPrimerBlock = (b: SessionBlock) => b.exercises.length > 0 && b.exercises.every(isPrimer);
const isPowerBlock = (b: SessionBlock) => !isWarmup(b) && !hasMethod(b) && b.exercises.length > 0 && b.exercises.every(isPowerExercise);
/** A plain block with a strength lift: the point plain power blocks move ahead of (never a method or a primer block). */
const hasStrength = (b: SessionBlock) => !isWarmup(b) && !hasMethod(b) && b.type !== "POWER_PRIMER" && b.exercises.some(isStrengthExercise);

/** The blocks in "primer → power → strength" order (see the header). Pure: returns new arrays, never mutates. */
export function orderBlocks(input: SessionBlock[]): { blocks: SessionBlock[]; moved: string[] } {
  const moved: string[] = [];
  // 2. Inside a plain block: power before the first strength exercise.
  let blocks = input.map((b) => {
    if (hasMethod(b) || isWarmup(b) || b.type === "POWER_PRIMER") return b;
    const firstStrength = b.exercises.findIndex(isStrengthExercise);
    if (firstStrength < 0) return b;
    const late = b.exercises.filter((ex, i) => i > firstStrength && isPowerExercise(ex));
    if (!late.length) return b;
    const rest = b.exercises.filter((ex, i) => !(i > firstStrength && isPowerExercise(ex)));
    late.forEach((ex) => moved.push(ex.nameEN));
    return { ...b, exercises: [...rest.slice(0, firstStrength), ...late, ...rest.slice(firstStrength)] };
  });
  // 1. The primer block right after the leading warm-up.
  const primers = blocks.filter(isPrimerBlock);
  if (primers.length) {
    const others = blocks.filter((b) => !isPrimerBlock(b));
    let at = 0;
    while (at < others.length && isWarmup(others[at])) at++;
    const next = [...others.slice(0, at), ...primers, ...others.slice(at)];
    if (next.some((b, i) => b !== blocks[i])) primers.forEach((b) => moved.push(b.titleEN));
    blocks = next;
  }
  // 3. Plain power blocks after the first strength block move up to just before it.
  const firstStrengthBlock = blocks.findIndex(hasStrength);
  if (firstStrengthBlock >= 0) {
    const late = blocks.filter((b, i) => i > firstStrengthBlock && isPowerBlock(b));
    if (late.length) {
      const rest = blocks.filter((b) => !late.includes(b));
      late.forEach((b) => moved.push(b.titleEN));
      blocks = [...rest.slice(0, firstStrengthBlock), ...late, ...rest.slice(firstStrengthBlock)];
    }
  }
  return { blocks, moved };
}

/** Applies the order to a built session and logs one line when anything moved. */
export function orderPrimerPowerStrength(session: StrengthSession | null): StrengthSession | null {
  if (!session || !session.blocks.length) return session;
  const { blocks, moved } = orderBlocks(session.blocks);
  if (!moved.length) return session;
  const line: AppliedAdaptation = {
    ruleId: SESSION_ORDER,
    triggerEN: "Session order: primer first, then power, then strength",
    triggerIS: "Röð æfinga: virkjun fyrst, svo kraftur (power), svo styrkur",
    actionEN: `Moved earlier: ${moved.join(", ")}. Nothing added, removed or changed.`,
    actionIS: `Fært framar: ${moved.join(", ")}. Engu bætt við, ekkert tekið út eða breytt.`,
    evidence: SESSION_ORDER_SOURCE,
  };
  return { ...session, blocks, appliedAdaptations: [...session.appliedAdaptations, line] };
}
