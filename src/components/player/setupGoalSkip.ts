/**
 * "Skip the goal" on "Set up your training" (2026-12-06, the coach's call): a player who does not want an 8-week goal
 * can take the goal step off the card and the guided flow. It holds until the player starts a goal themselves (then it
 * is cleared), so the card does not come back on its own; "My goal" under See more stays.
 *
 * Stored on the server too (same day, so the coach sees it): PATCH /api/player/goal-plan { skipped } →
 * player_strength_picks.goal_skipped_at; GET returns `goalSkippedAt`. The device flag is kept as the quick answer
 * (and for a skip made before the server had it: the card sends it up once). A goal start clears both.
 */

import { getSupabaseClient } from "@/lib/supabaseClient";
import { GOAL_URL, dropSetupReply } from "./setupReplyCache";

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

/** Tell the server (so the coach sees it). Fire and forget: a failed send leaves the device flag, and the card sends it
 *  again on its next read. */
export async function saveGoalSkip(on: boolean): Promise<boolean> {
  try {
    const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
    const res = await fetch(GOAL_URL, {
      method: "PATCH",
      cache: "no-store",
      headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
      body: JSON.stringify({ skipped: on }),
    });
    dropSetupReply(GOAL_URL);
    return res.ok;
  } catch {
    return false;
  }
}

/** The skip as the server reports it on the goal reply (`goalSkippedAt`), or false. */
export const serverGoalSkipped = (goalReply: Record<string, unknown> | null | undefined): boolean =>
  typeof goalReply?.goalSkippedAt === "string" && goalReply.goalSkippedAt.length > 0;
