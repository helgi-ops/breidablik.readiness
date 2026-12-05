/**
 * Player goal plan ("I want to improve my top speed / acceleration / braking / jump") — shared types.
 *
 * Pure and client-safe. The engine (`buildGoalPlan`) turns one player's own data into an 8-week ADD-ON plan:
 * two short sessions a week on top of team training, on its own card. It never changes "Today's session", the
 * readiness colour, a load target or a daily decision.
 *
 * Rules decide; there is no AI here. Every dose names its source, and every plan says which parts come from a
 * study and which are MicroPulse's own rule.
 */

import type { Bi } from "@/lib/micropulse/load/peakPeriod";
import type { TrainingLevel } from "./levels";
import type { SwapChoices, SwapMark } from "./swaps";
import type { LiftRx } from "./liftRx";

export type { Bi };

export type GoalQuality = "top_speed" | "acceleration" | "braking" | "jump" | "max_strength" | "explosive" | "strength_power";

/** The four goals with a running / jumping session (A) on the goal card and a gym session (B). */
export type PitchQuality = "top_speed" | "acceleration" | "braking" | "jump";
export const PITCH_QUALITIES: PitchQuality[] = ["top_speed", "acceleration", "braking", "jump"];

/** Gym-only goals (2026-11-18): no extra session; their lifts go into the team strength session. */
export type GymQuality = "max_strength" | "explosive" | "strength_power";
export const GYM_ONLY_QUALITIES: GymQuality[] = ["max_strength", "explosive", "strength_power"];

export const GOAL_QUALITIES: GoalQuality[] = [...PITCH_QUALITIES, ...GYM_ONLY_QUALITIES];

export const isGymQuality = (q: GoalQuality): q is GymQuality => (GYM_ONLY_QUALITIES as string[]).includes(q);
export const isPitchQuality = (q: GoalQuality): q is PitchQuality => (PITCH_QUALITIES as string[]).includes(q);

/**
 * The goals a player can ask for or a coach can start today: all seven since the gym-only goals' delivery shipped
 * (step 2 of the 2026-11-18 plan: database checks, placement, merge into the strength session, tests).
 */
export const OPEN_GOAL_QUALITIES: GoalQuality[] = [...GOAL_QUALITIES];
export const isOpenGoalQuality = (x: unknown): x is GoalQuality => typeof x === "string" && (OPEN_GOAL_QUALITIES as string[]).includes(x);

export type GoalSport = "football" | "basketball" | "other";

/** How well the plan as a whole rests on research. */
export type GoalEvidence = "researched" | "partly" | "rule_of_thumb";

/** "full_text" = MicroPulse read the paper; "abstract" = only the abstract or a published summary. */
/** How a reference was checked: the full paper, its abstract, or only its record (title, authors, journal) when no abstract exists. */
export type VerifiedFrom = "full_text" | "abstract" | "record";

export type GoalRef = { key: string; short: string; cite: string; verifiedFrom: VerifiedFrom };

/** One finding behind a method, with its source. */
export type GoalFinding = { text: Bi; ref: string };

/** One training method in a quality's library. */
export type GoalMethod = {
  key: string;
  label: Bi;
  /** One plain sentence: what it is and what it does. */
  summary: Bi;
  /** "trial" = tested in a training study; "review" = recommended by a review, not trialled; "rule" = MicroPulse. */
  basis: "trial" | "review" | "rule";
  dose: Bi;
  findings: GoalFinding[];
  /** "How to run it": set-up, cues, rest and stop rules, from the doses above. Lines not taken from a study say so. */
  howTo?: Bi[];
  caution?: Bi;
};

/** One block inside a session. Counters feed the safety checks. */
export type GoalBlock = {
  method: string;
  what: Bi;
  dose: Bi;
  /** Metres run flat out (build-up excluded). */
  flatOutM?: number;
  /** A run meant to reach top speed (counts for the 2-day rule). */
  topSpeed?: boolean;
  /** Foot contacts from jumps / bounds / landings. */
  contacts?: number;
  /** Hard stops from speed (braking drills). */
  hardStops?: number;
  /** Drop jumps from a box. */
  dropJumps?: boolean;
  /** Metres pulled with a sled (sled volume check). */
  sledM?: number;
  /** Must be done in the team warm-up with a coach there (flat-out sprints, hard stops, drop jumps). */
  supervised?: boolean;
  /** A test that measures progress. */
  test?: boolean;
  /** Set only on a block the coach's team swap changed (lota 5): the planned exercise is kept here. */
  swap?: SwapMark;
  /** Gym lifts only (lota 7): every training variable, with where each number comes from. Never stored: derived on
   *  read from the frozen block by `goalPlanWithRx` (it would triple the stored plan, read every morning on Today). */
  rx?: LiftRx[];
};

export type GoalSessionSlot = "A" | "B" | "C";

export type GoalSession = {
  slot: GoalSessionSlot;
  focus: Bi;
  /** When it fits in the week (relative to the match). */
  when: Bi;
  minutes: number;
  blocks: GoalBlock[];
};

export type GoalWeek = { week: number; label: Bi; sessions: GoalSession[] };

export type GoalBlockReason =
  | "injured_or_rtt"
  | "goalkeeper"
  | "not_for_sport"
  | "sport_not_supported"
  | "player_inactive";

// ─── Input: the player's data, already read ────────────────────────────────

export type StrengthBand = "elite" | "good" | "average" | "below";

export type GoalPlanInput = {
  quality: GoalQuality;
  todayIso: string;
  sport: GoalSport;
  isGoalkeeper: boolean;
  isActive: boolean;
  /** null = date of birth unknown → treated as under 18 (most restricted). */
  ageYears: number | null;
  /** Marked injured / in rehab / in return-to-train, or the RTP engine says currently injured. */
  unavailable: boolean;
  /** In season: 2 add-on sessions a week; out of season up to 3. */
  inSeason: boolean;
  topSpeed: {
    level: "ok" | "due" | "long_gap";
    daysSince: number | null;
    refKmh: number;
    targetKmh: number;
    confidence: "high" | "moderate";
  } | null;
  sprintTimes: { s5: number | null; s10: number | null; s20: number | null; date: string } | null;
  cmj: { heightCm: number | null; rsiMod: number | null; date: string | null; heightBand: StrengthBand | null; rsiBand: StrengthBand | null } | null;
  strength: {
    /** IMTP relative peak force, N/kg. */
    imtpRelNkg: number | null;
    imtpBand: StrengthBand | null;
    /** Dynamic Strength Index tier (squad-relative when the squad has enough tests). */
    dsiTier: "ballistic" | "concurrent" | "max_strength" | null;
    dsiBasis: "squad" | "absolute" | null;
    date: string | null;
  } | null;
  braking: {
    /** McBurnie hard-braking load over 28 days vs own baseline. */
    overloadFlag: "green" | "yellow" | "red" | "unknown" | null;
    /** High-intensity change-of-direction L/R asymmetry over 14 days, %. */
    codAsymHighPct: number | null;
    codLean: "left" | "right" | "balanced" | null;
  } | null;
  /** The newest 505 from the team test day (≤12 months), both sides on one day, plus the time lost turning
   *  (505 − 10 m, same day) when there is one. Listed only: never picks the braking start or the extra set. */
  cod505?: { left: number; right: number; mean: number; deficit: number | null; date: string } | null;
  /** Weaker leg from a VALD single-leg test (≥10% asymmetry), when one exists. */
  weakerLeg: { side: "left" | "right"; asymPct: number; test: string; date: string | null } | null;
  /**
   * The coach's choice of start (a branch key), logged with a reason. Used only when it is one of the starts the
   * safety rules allow for this player (`allowedStarts`); anything else falls back to the rule's start.
   */
  startOverride?: string | null;
  /** The coach's level for this plan (lota 5; default the team's saved level, else intermediate). Ignored under 18
   *  and when the level is not offered for the start (`allowedLevels`). */
  level?: TrainingLevel | null;
  /** The team's saved exercise swaps for this quality (Programme Library). Only the exercise changes, never the dose. */
  swaps?: SwapChoices | null;
};

// ─── Output ────────────────────────────────────────────────────────────────

export type GoalPlan = {
  quality: GoalQuality;
  engineVersion: string;
  contentVersion: string;
  status: "ok" | "blocked";
  blocked: { reason: GoalBlockReason; text: Bi } | null;
  /** Layer 0: one sentence. */
  verdict: Bi;
  /** Layer 1: 2–3 plain facts — the why. */
  facts: Bi[];
  branch: { key: string; label: Bi; why: Bi } | null;
  /** The start (one of `allowedStarts`); the branch key may add more (top speed adds the gym emphasis). */
  start: string | null;
  /** Set when the coach chose a different start than the rule: both branch keys. */
  startOverride: { rule: string; chosen: string } | null;
  /** "If X had been Y → a different start." */
  counterfactual: Bi | null;
  evidence: GoalEvidence;
  confidence: { level: "high" | "moderate" | "low"; used: Bi[]; missing: Bi[] };
  sessionsPerWeek: number;
  /** Under 18 or age unknown: easier level, everything hard is supervised. */
  youthLevel: boolean;
  /** Built as the youth version because no date of birth was on record (2026-11-23): the card and the coach say so,
   *  and where it is added. Absent on plans built before then. */
  ageUnknown?: true;
  weeks: GoalWeek[];
  /** Which weeks hold a test, and what counts as real change. */
  tests: { weeks: number[]; what: Bi; change: Bi };
  supervision: Bi;
  safety: Bi[];
  /** No study tested this exact plan. */
  basis: Bi;
  /** "What the research does not show": honest limits, behind "Show details". */
  limits: Bi[];
  refs: GoalRef[];
  /** The level the plan was built at (lota 5). Absent on plans approved before levels existed = intermediate. */
  level?: TrainingLevel;
  /** The team swaps the plan was built with (lota 5). Absent or empty = none. */
  swaps?: SwapChoices;
};
