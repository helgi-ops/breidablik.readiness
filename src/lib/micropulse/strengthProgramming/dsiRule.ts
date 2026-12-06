/**
 * DSI in every player's strength session (2026-12-03, the coach's call: "if a player picks no goal, the system still
 * has to read DSI"). Pure.
 *
 * Dynamic Strength Index = CMJ peak force ÷ mid-thigh pull (IMTP) peak force (Suchomel 2016), read against the player's
 * own team in thirds (the same squad read as the goal suggestion and the 8-week plans; `deriveDsi.ts` says why not the
 * textbook 0.6 / 0.8). Before this rule DSI only shaped the 8-week goal plans; a player with no goal got the same heavy
 * lift as everyone.
 *
 * What it does, on a heavy day only, to the heavy two-leg lift only (`isHeavyLift`), never to a goal-plan lift (the
 * plan already started from DSI) and never close to the match (no heavy lift there):
 *   - lower third ("ballistic": strong, slower to use it) → the load range 5 points lower and a "move it fast" cue:
 *     same reps, more speed. Suchomel 2020: a low DSI points to ballistic / fast-force work.
 *   - upper third ("max_strength": uses its strength fast) → the load range 3 points higher (top at 90%), only when a
 *     set holds 4 reps or fewer, so it stays clear of failure. Suchomel 2020: a high DSI points to maximal strength.
 *   - middle third → unchanged.
 * Sets, reps, the week's heavy reps, the day's speed-loss stop, readiness and every safety rule stay as they were; the
 * day rule checks the result afterwards. Only applied when the range is a heavy one already (top ≥ 80%), so a technique
 * or light method is never made heavier.
 *
 * RFD check (2026-12-04, coach's call): a low DSI is read WITH the early rate of force development (IMTP RFD at
 * 100 ms). When that RFD is in the team's upper third the low ratio comes from a very strong pull, not a slow one
 * (Suchomel 2020: read DSI with the strength test, a low ratio often means a strong pull) → no lighter heavy lift;
 * the "why" line says so. No RFD on record → the DSI third alone, as before.
 *
 * Not from a study: the size of the shift (±3–5 points) and the thirds are MicroPulse's rule. Suchomel 2020 gives the
 * direction (strength vs ballistic emphasis), not a dose, and its 0.6 / 0.8 cut-offs were never tested in training.
 * Tests older than 12 months are not used; fewer than 4 tested team-mates → no read.
 */

import type { AppliedAdaptation, SessionBlock } from "./types";
import { isHeavyLift } from "./weekRule";
import type { DsiCoverageInput } from "./deriveDsi";

export type DsiSessionTier = "ballistic" | "concurrent" | "max_strength";
export type DsiSessionRead = {
  tier: DsiSessionTier; ratio: number; squadN: number; testDate: string | null;
  /** Early RFD (IMTP, 100 ms) in the team's upper third: a low DSI is then a strong pull, not a slow one. */
  fastRfd?: { rfd100: number; upperCut: number; n: number };
};

export const DSI_SESSION_RULE = "DSI_HEAVY_LIFT_EMPHASIS";
export const DSI_MAX_TEST_AGE_DAYS = 365;
export const DSI_MIN_SQUAD = 4;
/** The session acts on an IMTP value (RFD, pull per kg) only while the pull test is ≤ 8 weeks old (the deficit
 *  ledger's IMTP window; imtpTeamThirds re-exports it). */
export const IMTP_SESSION_MAX_TEST_AGE_DAYS = 56;
export const BALLISTIC_SHIFT = -5;
export const MAX_STRENGTH_SHIFT = 3;
export const MAX_STRENGTH_TOP = 90;
const MAX_STRENGTH_MAX_REPS = 4;
const HEAVY_TOP_MIN = 80;
const BALLISTIC_FLOOR = 65;

export const DSI_SESSION_EVIDENCE =
  "Dynamic Strength Index = jump (CMJ) peak force ÷ mid-thigh pull peak force (Suchomel 2016). A low ratio points to " +
  "ballistic / fast-force work, a high one to maximal strength (Suchomel 2020; its 0.6 / 0.8 cut-offs were not tested in " +
  "training). Read against the team in thirds, and the size of the load shift (−5 / +3 points), are MicroPulse's rule.";

const daysBetween = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
const fresh = (d: string | null | undefined, today: string) => !!d && daysBetween(d, today) <= DSI_MAX_TEST_AGE_DAYS;

/** Every team-mate with both tests fresh (≤ 12 months): their DSI ratio and the older of the two test dates. */
export function dsiFreshRatios(team: Map<string, DsiCoverageInput>, todayIso: string): Map<string, { ratio: number; date: string | null }> {
  const out = new Map<string, { ratio: number; date: string | null }>();
  for (const [id, v] of team) {
    if (!(typeof v.cmjPeakForceN === "number" && typeof v.imtpPeakForceN === "number" && v.imtpPeakForceN > 0)) continue;
    if (!fresh(v.cmjTestDate, todayIso) || !fresh(v.imtpTestDate, todayIso)) continue;
    const r = v.cmjPeakForceN / v.imtpPeakForceN;
    if (!Number.isFinite(r)) continue;
    out.set(id, { ratio: r, date: [v.cmjTestDate, v.imtpTestDate].sort()[0] ?? null });
  }
  return out;
}

/** The team's third cut-offs (linear-interpolated 1/3 and 2/3 quantiles), or null under DSI_MIN_SQUAD players. */
export function dsiThirdCutoffs(ratios: number[]): { lower: number; upper: number } | null {
  if (ratios.length < DSI_MIN_SQUAD) return null;
  const s = [...ratios].sort((a, b) => a - b);
  const q = (p: number) => {
    const idx = (s.length - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return s[lo] + (s[hi] - s[lo]) * (idx - lo);
  };
  return { lower: q(1 / 3), upper: q(2 / 3) };
}

/** Which third a ratio falls in, given the cut-offs (strictly below / above; the cut-offs themselves are middle). */
export function dsiTierFor(ratio: number, cut: { lower: number; upper: number }): DsiSessionTier {
  return ratio < cut.lower ? "ballistic" : ratio > cut.upper ? "max_strength" : "concurrent";
}

/** The team's thirds of one IMTP value (RFD 0–100 ms, pull per kg): every pull test ≤ 12 months, ≥ 4 players, unrounded.
 *  One pool for the lowest third (imtpTeamThirds) and the upper third (fast-RFD exception below), 2026-12-05. */
export function imtpValueThirds(team: Map<string, DsiCoverageInput>, key: "imtpRfd100Ns" | "imtpRelNkg", todayIso: string): { lower: number; upper: number; n: number } | null {
  const vals: number[] = [];
  for (const v of team.values()) {
    const x = v[key];
    if (typeof x !== "number" || !Number.isFinite(x) || !(x > 0) || !fresh(v.imtpTestDate, todayIso)) continue;
    vals.push(x);
  }
  const cut = dsiThirdCutoffs(vals);
  return cut ? { ...cut, n: vals.length } : null;
}

/** One player's DSI third within the team, from fresh tests only (both tests ≤ 12 months, ≥ 4 such team-mates). */
export function dsiSessionReadFor(playerId: string, team: Map<string, DsiCoverageInput>, todayIso: string): DsiSessionRead | null {
  const all = dsiFreshRatios(team, todayIso);
  const mine = all.get(playerId);
  const cut = dsiThirdCutoffs([...all.values()].map((x) => x.ratio));
  if (!mine || !cut) return null;
  const read: DsiSessionRead = { tier: dsiTierFor(mine.ratio, cut), ratio: Math.round(mine.ratio * 100) / 100, squadN: all.size, testDate: mine.date };
  // Early RFD in the team's upper third — the same team thirds as the low-RFD rule (every pull test ≤ 12 months), and only
  // from a pull test ≤ 8 weeks old, like every IMTP rule the session acts on (2026-12-05).
  const me = team.get(playerId);
  const myRfd = me?.imtpRfd100Ns;
  const rfdCut = imtpValueThirds(team, "imtpRfd100Ns", todayIso);
  const recent = !!me?.imtpTestDate && daysBetween(me.imtpTestDate.slice(0, 10), todayIso) <= IMTP_SESSION_MAX_TEST_AGE_DAYS;
  if (typeof myRfd === "number" && rfdCut && recent && myRfd > rfdCut.upper) read.fastRfd = { rfd100: Math.round(myRfd), upperCut: Math.round(rfdCut.upper), n: rfdCut.n };
  return read;
}

const PCT_RANGE = /(\d{2,3})\s*[–-]\s*(\d{2,3})\s*%/;
const PCT_ONE = /(\d{2,3})\s*%/;
const repsOf = (r: string) => Number(/^\s*(\d+)/.exec(r)?.[1] ?? NaN);

/** The load range of an intensity line ("80–85% 1RM …"), or null. */
function rangeOf(intensity: string): { lo: number; hi: number; match: string } | null {
  const m = PCT_RANGE.exec(intensity);
  if (m) return { lo: Number(m[1]), hi: Number(m[2]), match: m[0] };
  const one = PCT_ONE.exec(intensity);
  return one ? { lo: Number(one[1]), hi: Number(one[1]), match: one[0] } : null;
}

/** Applies the DSI emphasis to today's heavy lift(s). Mutates the blocks; returns the "why" line, or nothing. */
export function applyDsiEmphasis(blocks: SessionBlock[], read: DsiSessionRead | null | undefined): AppliedAdaptation[] {
  if (!read || read.tier === "concurrent") return [];
  // Low DSI but fast early RFD → strong pull, not slow: keep the heavy lift as it is, and say why.
  if (read.tier === "ballistic" && read.fastRfd) {
    const hasHeavy = blocks.some((b) => b.exercises.some((ex) => isHeavyLift(ex) && !ex.goalPlan && !ex.dose.nearMatch));
    if (!hasHeavy) return [];
    return [{
      ruleId: DSI_SESSION_RULE,
      triggerEN: `Jump ÷ strength test (DSI) ${read.ratio.toFixed(2)}: lower third, but early force (RFD 100 ms) ${read.fastRfd.rfd100} N/s is in the team's upper third`,
      triggerIS: `Stökk ÷ styrkpróf (DSI) ${read.ratio.toFixed(2).replace(".", ",")}: neðsti þriðjungur, en snemmkraftur (RFD 100 ms) ${read.fastRfd.rfd100} N/s er í efsta þriðjungi liðsins`,
      actionEN: "Heavy lift unchanged: the low ratio comes from a very strong pull, not from using strength slowly.",
      actionIS: "Þunga lyftan óbreytt: lága hlutfallið kemur af mjög sterku togi, ekki af því að styrkurinn nýtist hægt.",
      evidence: DSI_SESSION_EVIDENCE + " Suchomel 2020: read DSI with the strength test; a low ratio often means a strong pull. Reading it with early RFD (upper third of the team) is MicroPulse's rule.",
    }];
  }
  const changed: string[] = [];
  let shiftUsed = 0;
  blocks.forEach((blk) => {
    blk.exercises = blk.exercises.map((ex) => {
      if (!isHeavyLift(ex) || ex.goalPlan || ex.dose.nearMatch) return ex;
      const intensity = String(ex.dose.intensity ?? "");
      const r = rangeOf(intensity);
      if (!r || r.hi < HEAVY_TOP_MIN) return ex;
      let lo: number, hi: number;
      if (read.tier === "ballistic") {
        lo = Math.max(BALLISTIC_FLOOR, r.lo + BALLISTIC_SHIFT);
        hi = Math.max(lo, r.hi + BALLISTIC_SHIFT);
      } else {
        if (!(repsOf(ex.dose.reps) <= MAX_STRENGTH_MAX_REPS)) return ex;
        hi = Math.min(MAX_STRENGTH_TOP, r.hi + MAX_STRENGTH_SHIFT);
        lo = Math.min(hi, r.lo + MAX_STRENGTH_SHIFT);
        if (hi === r.hi && lo === r.lo) return ex;
      }
      shiftUsed = read.tier === "ballistic" ? BALLISTIC_SHIFT : MAX_STRENGTH_SHIFT;
      changed.push(ex.nameEN);
      const newRange = lo === hi ? `${lo}%` : `${lo}–${hi}%`;
      const cue = read.tier === "ballistic"
        ? "Move the bar as fast as you can on every rep"
        : "Heavy and clean: every rep with good form";
      return {
        ...ex,
        dose: {
          ...ex.dose,
          intensity: intensity.replace(r.match, newRange),
          cue: ex.dose.cue ? `${ex.dose.cue.replace(/[\s.]+$/, "")}. ${cue}` : cue,
        },
      };
    });
  });
  if (!changed.length) return [];
  const third = read.tier === "ballistic"
    ? { en: "lower third of the team", is: "neðsta þriðjungi liðsins" }
    : { en: "upper third of the team", is: "efsta þriðjungi liðsins" };
  const action = read.tier === "ballistic"
    ? { en: `Heavy lift ${Math.abs(shiftUsed)} points lighter and moved fast (same sets and reps): strong, so the next gain is using that strength faster.`, is: `Þunga lyftan ${Math.abs(shiftUsed)} prósentustigum léttari og hreyfð hratt (sömu sett og endurtekningar): sterkur, svo næsta bæting er að nýta styrkinn hraðar.` }
    : { en: `Heavy lift ${shiftUsed} points heavier, top at ${MAX_STRENGTH_TOP}% (same sets and reps): already uses the strength fast, so more strength is the next gain.`, is: `Þunga lyftan ${shiftUsed} prósentustigum þyngri, mest ${MAX_STRENGTH_TOP}% (sömu sett og endurtekningar): nýtir styrkinn þegar hratt, svo meiri styrkur er næsta bæting.` };
  return [{
    ruleId: DSI_SESSION_RULE,
    triggerEN: `Jump ÷ strength test (DSI) ${read.ratio.toFixed(2)}: ${third.en} (${read.squadN} tested)`,
    triggerIS: `Stökk ÷ styrkpróf (DSI) ${read.ratio.toFixed(2).replace(".", ",")}: ${third.is} (${read.squadN} prófaðir)`,
    actionEN: action.en,
    actionIS: action.is,
    evidence: DSI_SESSION_EVIDENCE,
  }];
}
