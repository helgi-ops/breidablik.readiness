import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserIdFromBearer, requireCoachProfile, resolvePlayerIdForUser } from "@/lib/notifications/auth";

export type CoachProfile = {
  id: string;
  role: string | null;
  team_id: string | null;
};

export async function requireAuthedPlayerId(sb: SupabaseClient, req: Request): Promise<{ userId: string; playerId: string }> {
  const userId = await getUserIdFromBearer(sb, req);
  if (!userId) throw new Error("Unauthorized");

  const playerId = await resolvePlayerIdForUser(sb, userId);
  if (!playerId) throw new Error("Authenticated user is not mapped to a player");

  return { userId, playerId };
}

export async function getPlayerTeamId(sb: SupabaseClient, playerId: string): Promise<string | null> {
  const { data, error } = await sb.from("players").select("team_id").eq("id", playerId).maybeSingle();
  if (error) throw new Error(error.message);
  return ((data as { team_id?: string | null } | null)?.team_id ?? null) as string | null;
}

export async function requireCoachAccessForTeam(
  sb: SupabaseClient,
  req: Request,
  requestedTeamId?: string | null
): Promise<{ coachUserId: string; teamId: string | null; role: string }> {
  // One profiles read (role + team) instead of a role check followed by a second read of the same row.
  const coach = await requireCoachProfile(sb, req);
  const coachUserId = coach.userId;
  const role = coach.role.toLowerCase();
  const ownTeamId = coach.teamId;

  // Admin: unrestricted — may act on any requested team (or none). This is the
  // documented admin cross-team model (see memory admin-cross-team-send).
  if (role === "admin") {
    return { coachUserId, teamId: requestedTeamId ?? ownTeamId, role };
  }

  const targetTeamId = requestedTeamId ?? ownTeamId;
  if (!targetTeamId) {
    throw new Error("Team context is required");
  }

  // Non-admin: their primary team, OR any team they're an explicit coach_teams
  // member of (multi-team coaches). Anything else — including a coach with no
  // primary team requesting an arbitrary team — is Forbidden. (The coach_teams
  // lookup only runs on the cross-team path, so the own-team hot path is unchanged.)
  if (targetTeamId !== ownTeamId) {
    const { data: ctRow, error: ctErr } = await sb
      .from("coach_teams")
      .select("team_id")
      .eq("coach_id", coachUserId)
      .eq("team_id", targetTeamId)
      .maybeSingle();
    if (ctErr) throw new Error(ctErr.message);
    if (!ctRow) throw new Error("Forbidden");
  }

  return {
    coachUserId,
    teamId: targetTeamId,
    role,
  };
}
