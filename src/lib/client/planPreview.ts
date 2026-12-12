import type { MyProfileRow, RowResult } from "./sessionRows";

/**
 * What `v_coach_plan_preview_today` answers for an account that is not linked to a player.
 *
 * The view reads today's plan through the signed-in user's own `profiles.player_id`. Coach accounts have none
 * (0 of 18 on 12 Dec 2026), so for them it plans and runs a stack of views to return this fixed row: their team
 * and "GENERIC". On a busy database that took 6.5 s, and Today's first paint waits for it.
 */
export type UnlinkedPlanPreview = {
  team_id: string | null;
  md_day: "GENERIC";
  day_type: null;
  focus: null;
  title: null;
  plan_json: null;
  coach_message: null;
};

/**
 * The view's row, worked out from the user's own profile, or null when the view has to be asked: the account is
 * linked to a player, or the profile could not be read.
 */
export function planPreviewWithoutPlayer(profile: RowResult<MyProfileRow> | null): UnlinkedPlanPreview | null {
  if (!profile || profile.error || !profile.data) return null;
  if (profile.data.player_id) return null;
  return {
    team_id: profile.data.team_id ?? null,
    md_day: "GENERIC",
    day_type: null,
    focus: null,
    title: null,
    plan_json: null,
    coach_message: null,
  };
}
