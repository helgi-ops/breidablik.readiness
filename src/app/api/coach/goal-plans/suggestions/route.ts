/**
 * GET /api/coach/goal-plans/suggestions — the "System suggestions" tab on /coach/goal-requests (2026-12-07).
 *
 * For the coach's current team: the DSI page's overview (every active player's jump and pull numbers, their third and
 * what is missing), the 8-week goal the tests suggest per player (loadDsiGoalSuggestions — the same suggestion the
 * player sees on My goal), each player's open goal, and the team's saved level per quality (the start form's default).
 * Read-only: nothing is written or sent. Rules, not AI.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is scoped to that team. FREE-locked like the other
 * goal-plan routes (FREE_BLOCKED_READ_PATHS).
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { readDsiForTeam } from "@/lib/micropulse/strengthProgramming/dsiServer";
import { loadDsiGoalSuggestions } from "@/lib/micropulse/strengthProgramming/loadDsiForTeam";
import { loadTeamQualityPrefs } from "@/lib/micropulse/goalPlan/teamPrefs";
import { OPEN_STATUSES } from "@/lib/micropulse/goalPlan/requests";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const today = new Date().toISOString().slice(0, 10);

    const [{ overview, teamName }, suggestions, openRes, prefs] = await Promise.all([
      readDsiForTeam(sb, teamId),
      loadDsiGoalSuggestions(sb, teamId, today),
      sb.from("player_goal_plans").select("id, player_id, quality, status").eq("team_id", teamId).in("status", OPEN_STATUSES),
      loadTeamQualityPrefs(sb, teamId),
    ]);
    if (openRes.error) throw new Error(openRes.error.message);

    const openGoals: Record<string, { id: string; quality: GoalQuality; status: string }> = {};
    for (const g of (openRes.data ?? []) as Array<{ id: string; player_id: string; quality: GoalQuality; status: string }>) {
      openGoals[g.player_id] = { id: g.id, quality: g.quality, status: g.status };
    }
    const levels = Object.fromEntries(Object.entries(prefs).map(([q, p]) => [q, p.level]));

    return NextResponse.json({ ok: true, today, teamName, overview, suggestions: Object.fromEntries(suggestions), openGoals, levels });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
