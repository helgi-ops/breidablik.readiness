export const runtime = "nodejs";

/**
 * POST /api/coach/drill-periods/assign
 * body: { team_id, date, period_norm | period_norms[], drill_id }
 *
 * A coach ties a Catapult period to a drill by hand. Every player's row for that period gets the drill and
 * matched_by = 'manual', which the next Catapult sync keeps (writePlayerDrillLoad). drill_id null removes
 * the manual match (the next sync matches the period again by code / name / order).
 * `period_norms` ties several periods of the day at once — the sets of one drill ("SSG 10v10 1" … "5", from the
 * SSG page). Each row also gets its set number from the period name, as the sync writes it.
 * Team-scoped: the drill must be the team's or the coach's own, and only this team's rows change.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { parsePeriodCode } from "@/lib/micropulse/drillCatalogue";
import { setNumbers } from "@/lib/micropulse/drillSpec";
import { tiePeriods } from "@/lib/micropulse/drillSpecServer";

/** Periods tied in one call (a day never has more sets of one drill). */
const MAX_PERIODS = 40;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const teamId = typeof body.team_id === "string" ? body.team_id : null;
    const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
    const many = Array.isArray(body.period_norms) ? body.period_norms.filter((x): x is string => typeof x === "string" && !!x) : [];
    const periodNorms = [...new Set(many.length ? many : typeof body.period_norm === "string" && body.period_norm ? [body.period_norm] : [])];
    const drillId = typeof body.drill_id === "string" && body.drill_id ? body.drill_id : null;
    if (!teamId || !date || !periodNorms.length) {
      return NextResponse.json({ ok: false, error: "team_id, date and period_norm are required" }, { status: 400 });
    }
    if (periodNorms.length > MAX_PERIODS) return NextResponse.json({ ok: false, error: "Too many periods" }, { status: 400 });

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

    // Each row gets its set number from the period name; untied, only a code's own set number stays.
    const { rows, error } = await tiePeriods(sb, {
      teamId, date, periodNorms, drill: drillId ? { id: drillId, code: drillCode } : null,
      boutOf: drillId ? setNumbers : (names) => names.map((n) => parsePeriodCode(n)?.bout ?? null),
    });
    if (error) return NextResponse.json({ ok: false, error, rows }, { status: 500 });
    return NextResponse.json({ ok: true, rows });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
