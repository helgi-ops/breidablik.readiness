export const runtime = "nodejs";

/**
 * POST /api/coach/drill-periods/assign
 * body: { team_id, date, period_norm, drill_id }
 *
 * A coach ties a Catapult period to a drill by hand. Every player's row for that period gets the drill and
 * matched_by = 'manual', which the next Catapult sync keeps (writePlayerDrillLoad). drill_id null removes
 * the manual match (the next sync matches the period again by code / name / order).
 * Team-scoped: the drill must be the team's or the coach's own, and only this team's rows change.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const teamId = typeof body.team_id === "string" ? body.team_id : null;
    const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
    const periodNorm = typeof body.period_norm === "string" ? body.period_norm : null;
    const drillId = typeof body.drill_id === "string" && body.drill_id ? body.drill_id : null;
    if (!teamId || !date || !periodNorm) {
      return NextResponse.json({ ok: false, error: "team_id, date and period_norm are required" }, { status: 400 });
    }

    const sb = getSupabase();
    const { coachUserId } = await requireCoachAccessForTeam(sb, req, teamId);

    let drillCode: string | null = null;
    if (drillId) {
      const { data: d } = await sb
        .from("drill_library")
        .select("id, team_id, owner_type, owner_coach_id, drill_code")
        .eq("id", drillId)
        .is("deleted_at", null)
        .maybeSingle();
      const drill = d as { id: string; team_id: string | null; owner_type: string | null; owner_coach_id: string | null; drill_code: string | null } | null;
      const allowed = !!drill && (drill.team_id === teamId || (drill.owner_type === "coach" && drill.owner_coach_id === coachUserId));
      if (!allowed) return NextResponse.json({ ok: false, error: "Drill not found in this library" }, { status: 404 });
      drillCode = drill!.drill_code;
    }

    const { data, error } = await sb
      .from("player_drill_load")
      .update({ drill_id: drillId, drill_code: drillCode, matched_by: drillId ? "manual" : null })
      .eq("team_id", teamId)
      .eq("session_date", date)
      .eq("period_norm", periodNorm)
      .select("player_id");
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, rows: (data ?? []).length });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
