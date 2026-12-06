/**
 * Does today's session follow the block's written rule? (the coach's call, 2026-12-06)
 *
 * The player's Today shows the meso block's rule as one line ("Block: Hypertrophy + base · 65–80% 1RM · 3–4 × 8–12").
 * On a day whose own method is something else (a short MD-5 contrast at 2 × 3) that line says the opposite of what the
 * player is about to do, so it is hidden there. The check is on numbers only, read from the line itself:
 *   - % of max ("65–80% 1RM"; a % without "1RM", like the deload's volume cut, is not a load),
 *   - sets × reps ("3–4 × 8–12").
 * The session follows the block when at least one main exercise (not warm-up / mobility, not the 8-week goal's own
 * lifts, not injury prevention) falls inside every range both sides state. A rule with no numbers ("5/3/1 waves",
 * "keep intensity, cut volume") cannot contradict a dose, so it stays.
 */
import type { SessionBlock } from "./types";
import type { BlockEmphasis } from "./blockEmphasis";
import { PREVENTION_IDS } from "./dayRules";

type Range = { lo: number; hi: number };

const range = (a: string, b?: string): Range => {
  const lo = Number(a.replace(",", "."));
  const hi = b != null ? Number(b.replace(",", ".")) : lo;
  return { lo: Math.min(lo, hi), hi: Math.max(lo, hi) };
};
const overlaps = (x: Range, y: Range) => x.lo <= y.hi && y.lo <= x.hi;

const BLOCK_PCT_RE = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*%\s*1RM/i;
const SCHEME_RE = /^\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*[×x]\s*(\d+)(?:\s*[–-]\s*(\d+))?/;
const DOSE_PCT_RE = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*%/;
const REPS_RE = /^\s*(\d+)(?:\s*[–-]\s*(\d+))?/;
const TIMED_RE = /^\s*\d+(?:\s*[–-]\s*\d+)?\s*(?:s|sec|m|min)\b/i;

export type BlockNumbers = { pct: Range | null; sets: Range | null; reps: Range | null };

/** The numbers the block line states (null where it states none). */
export function blockNumbers(be: Pick<BlockEmphasis, "pct1rm" | "intent">): BlockNumbers {
  const p = be.pct1rm?.en?.match(BLOCK_PCT_RE);
  const s = be.intent?.en?.match(SCHEME_RE);
  return {
    pct: p ? range(p[1], p[2]) : null,
    sets: s ? range(s[1], s[2]) : null,
    reps: s ? range(s[3], s[4]) : null,
  };
}

const isMainBlock = (b: SessionBlock) => b.type !== "PREP" && b.type !== "MOBILITY";

export function sessionFollowsBlock(blocks: SessionBlock[], be: Pick<BlockEmphasis, "pct1rm" | "intent">): boolean {
  const want = blockNumbers(be);
  if (!want.pct && !want.sets && !want.reps) return true;
  const main = blocks.filter(isMainBlock).flatMap((b) => b.exercises)
    .filter((ex) => !ex.goalPlan && !PREVENTION_IDS.has(ex.exerciseId));
  return main.some((ex) => {
    let compared = 0;
    const check = (have: Range | null, need: Range | null) => {
      if (!have || !need) return true;
      compared += 1;
      return overlaps(have, need);
    };
    const pm = String(ex.dose.intensity ?? "").match(DOSE_PCT_RE);
    const repsText = String(ex.dose.reps ?? "");
    const rm = TIMED_RE.test(repsText) ? null : repsText.match(REPS_RE);
    const sets = Number(ex.dose.sets);
    const ok = check(pm ? range(pm[1], pm[2]) : null, want.pct)
      && check(Number.isFinite(sets) && sets > 0 ? { lo: sets, hi: sets } : null, want.sets)
      && check(rm ? range(rm[1], rm[2]) : null, want.reps);
    return ok && compared > 0;
  });
}
