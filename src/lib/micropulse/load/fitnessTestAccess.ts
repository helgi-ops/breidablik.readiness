/**
 * Who may read / record fitness tests for which players — the team comes from the PLAYERS, not from the
 * coach's last-selected team (profiles.team_id). So a result is always saved on the team of the player it
 * is for, whichever team another browser tab switched to since this page loaded.
 *
 * Access = the same rule as the rest of the coach API (`requireCoachAccessForTeam`): an admin; the coach's
 * own team; or a team the coach is an explicit coach_teams member of. Anything else is refused.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";

export type PlayersTeamAccess =
  | { ok: true; teamId: string | null; names: Map<string, string | null> }
  | { ok: false; status: number; error: string };

/**
 * Resolve the one team the given players belong to and check the caller may act on it.
 * - Players that don't exist are left out of `names` (the caller reports them as skipped).
 * - Players from more than one team → 400 (one test day is one team).
 * - No existing player → ok with teamId null (nothing to save).
 */
export async function authorizeCoachForPlayersTeam(sb: SupabaseClient, req: Request, playerIds: string[]): Promise<PlayersTeamAccess> {
  const ids = Array.from(new Set(playerIds.filter(Boolean)));
  const { data, error } = ids.length
    ? await sb.from("players").select("id, full_name, team_id").in("id", ids)
    : { data: [] as Array<{ id: string; full_name: string | null; team_id: string | null }>, error: null };
  if (error) return { ok: false, status: 500, error: error.message };
  const rows = ((data ?? []) as Array<{ id: string; full_name: string | null; team_id: string | null }>).filter((r) => r.team_id);
  const teams = Array.from(new Set(rows.map((r) => String(r.team_id))));
  const teamId = teams[0] ?? null;
  try {
    // Always authenticate (even with no player found), so an unauthenticated call learns nothing.
    await requireCoachAccessForTeam(sb, req, teamId);
  } catch (e) {
    const res = authErrorToResponse(e);
    if (res?.status === 401) return { ok: false, status: 401, error: "Unauthorized" };
    // Forbidden, or a coach with no team asking about no player: never say whether the player exists.
    if (res) return { ok: false, status: 403, error: "Player not on your team" };
    return { ok: false, status: 500, error: e instanceof Error ? e.message : "Error" };
  }
  // Only after the caller is known to coach the first team, so a stranger learns nothing from this.
  if (teams.length > 1) return { ok: false, status: 400, error: "Players from more than one team" };
  return { ok: true, teamId, names: new Map(rows.map((r) => [String(r.id), r.full_name])) };
}
