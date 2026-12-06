/**
 * "Set up your training" as ONE guided flow (2026-12-05, the coach's call): 1. the 8-week goal → 2. the leg exercises →
 * 3. upper body and power (optional) → a short summary. Pure: reads the two player GET responses the Today card and
 * the sheets already use (/api/player/strength-picks, /api/player/goal-plan) and says which steps apply and which are
 * done. Nothing is decided here about the session itself: the player chooses, the coach and the app set the rest.
 *
 * A group counts as done when it has a pick, when the coach locked it, or when the team's list does not offer it
 * (fewer than 2 exercises → the server leaves it out of `groups`). Before, a missing leg group meant the card could
 * never finish.
 */

export const LEG_SLOTS = ["bilateral_strength", "unilateral_strength"] as const;
export const EXTRA_SLOTS = ["power_explosive", "upper_pull", "upper_press"] as const;

export type SetupStepKey = "goal" | "legs" | "extra" | "done";

export type SetupStatus = {
  /** The player may start an 8-week goal now, or has one open (then the step shows its state). */
  goalOn: boolean;
  /** An open goal: requested, approved (running or waiting for its Monday) or paused. */
  goalDone: boolean;
  /** The team's exercise list is on for this player. */
  picksOn: boolean;
  /** Leg groups the player can choose from (offered and not locked). */
  legSlots: string[];
  /** Upper body / power groups the player can choose from (offered and not locked). */
  extraSlots: string[];
  legsDone: boolean;
  extraDone: boolean;
};

type PicksResponse = {
  enabled?: unknown;
  groups?: unknown;
  picks?: unknown;
  locked?: unknown;
} | null | undefined;

type GoalResponse = {
  autoStart?: unknown;
  current?: unknown;
} | null | undefined;

const OPEN_GOAL = new Set(["requested", "approved", "paused"]);

/** Slots the player can still choose in: offered by the team's list and not locked by the coach. */
function choosable(slots: readonly string[], groups: string[], locked: string[]): string[] {
  return slots.filter((s) => groups.includes(s) && !locked.includes(s));
}

export function setupStatus(picks: PicksResponse, goal: GoalResponse): SetupStatus {
  const picksOn = picks?.enabled === true;
  const groups = picksOn && Array.isArray(picks?.groups)
    ? (picks!.groups as { slot?: unknown }[]).map((g) => String(g?.slot ?? "")).filter(Boolean)
    : [];
  const locked = picksOn && Array.isArray(picks?.locked) ? (picks!.locked as unknown[]).map(String) : [];
  const chosen = (picksOn && picks?.picks && typeof picks.picks === "object" ? picks.picks : {}) as Record<string, unknown>;
  const has = (slot: string) => Array.isArray(chosen[slot]) && (chosen[slot] as unknown[]).length > 0;

  const legSlots = choosable(LEG_SLOTS, groups, locked);
  const extraSlots = choosable(EXTRA_SLOTS, groups, locked);
  const current = (goal?.current ?? null) as { status?: unknown } | null;
  const goalDone = !!current && OPEN_GOAL.has(String(current.status));
  return {
    goalOn: goal?.autoStart === true || goalDone,
    goalDone,
    picksOn,
    legSlots,
    extraSlots,
    legsDone: legSlots.every(has),
    // Optional: one pick in either group is enough to show it as done.
    extraDone: extraSlots.length === 0 || extraSlots.some(has),
  };
}

/** The player skipped the goal (2026-12-06, "Skip the goal"): the goal step is left out until they start one. An open
 *  goal always wins (a goal started from "My goal" shows as done, whatever the device remembers). */
export function withGoalSkipped(s: SetupStatus, skipped: boolean): SetupStatus {
  return skipped && !s.goalDone ? { ...s, goalOn: false } : s;
}

/** The steps that apply, in order, always ending with the summary when anything applies. */
export function setupSteps(s: SetupStatus): SetupStepKey[] {
  const out: SetupStepKey[] = [];
  if (s.goalOn) out.push("goal");
  if (s.picksOn && s.legSlots.length > 0) out.push("legs");
  if (s.picksOn && s.extraSlots.length > 0) out.push("extra");
  if (out.length) out.push("done");
  return out;
}

/** The required steps are done (the optional upper body / power step never holds the card open). */
export function setupComplete(s: SetupStatus): boolean {
  const steps = setupSteps(s);
  if (!steps.length) return true;
  return (!steps.includes("goal") || s.goalDone) && (!steps.includes("legs") || s.legsDone);
}

export function stepDone(step: SetupStepKey, s: SetupStatus): boolean {
  if (step === "goal") return s.goalDone;
  if (step === "legs") return s.legsDone;
  if (step === "extra") return s.extraDone;
  return setupComplete(s);
}

/** Where "Start" / "Continue" opens: the first required step not done, else the optional one, else the summary. */
export function firstOpenStep(s: SetupStatus): SetupStepKey | null {
  const steps = setupSteps(s);
  if (!steps.length) return null;
  return steps.find((k) => k !== "done" && !stepDone(k, s)) ?? "done";
}

/** "Next" is on when the step's required part is done. The goal step moves on by itself once the plan starts; a
 *  player with an open goal can go on; the optional step can always be left ("Skip"). */
export function canGoNext(step: SetupStepKey, s: SetupStatus): boolean {
  if (step === "goal") return s.goalDone;
  if (step === "legs") return s.legsDone;
  return true;
}
