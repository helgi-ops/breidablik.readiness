/**
 * "Skip the goal" on "Set up your training" (2026-12-06, the coach's call): a player who does not want an 8-week goal
 * can take the goal step off the card and the guided flow. It holds until the player starts a goal themselves (then it
 * is cleared), so the card does not come back on its own; "My goal" under See more stays. On this device only, like
 * "Later" and "done": no API, no table, the coach is not told.
 */

const KEY = "mp_setup_goal_skipped_v1";

export function goalSkipped(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function setGoalSkipped(on: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (on) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch { /* no storage: the card simply shows the goal step again next time */ }
}
