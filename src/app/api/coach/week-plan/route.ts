/**
 * /api/coach/week-plan — the rest of this week before the match, and a drill when it falls short (2026-12-18,
 * roadmap items 2 + 3; weekPlan.ts).
 *
 * GET: the week so far + the sessions planned in Build Session for the days ahead, in matches of running, and — when
 *   players would still be under half a match — the rules' drill suggestion (MD-3, else MD-2). Null when the week has
 *   no so-far read. With the names of the players still under (coach surface) and this week's yes / no log.
 * POST: the coach's yes / no on a suggestion, logged with its reason (a no needs one). Nothing is added to a session
 *   here: a yes opens the drill in Build Session, where the coach saves it.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read and write is filtered to that team. Rules, not AI;
 * never the readiness colour.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadWeekPlan } from "@/lib/micropulse/drillIntensity/weekPlanLoader";
import { WEEK_PLAN_METHOD } from "@/lib/micropulse/drillIntensity/weekPlan";
import { FORECAST_CITATIONS } from "@/lib/micropulse/drillIntensity/sessionForecast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const plan = await loadWeekPlan(sb, teamId);
    return NextResponse.json({ ok: true, plan, method: WEEK_PLAN_METHOD, citations: FORECAST_CITATIONS });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId, coachUserId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const decision = b.decision === "accepted" || b.decision === "declined" ? b.decision : null;
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 500) : "";
    const day = typeof b.day === "string" && DATE.test(b.day) ? b.day : null;
    const weekStart = typeof b.weekStart === "string" && DATE.test(b.weekStart) ? b.weekStart : null;
    const drillId = typeof b.drillId === "string" && UUID.test(b.drillId) ? b.drillId : null;
    if (!decision || !day || !weekStart || !drillId) return NextResponse.json({ error: "decision, day, weekStart and drillId are required" }, { status: 400 });
    if (decision === "declined" && !reason) return NextResponse.json({ error: "A reason is needed to decline" }, { status: 400 });

    // The drill must be the team's: in its library, or run by the team with GPS.
    const [{ data: own }, { data: ran }] = await Promise.all([
      sb.from("drill_library").select("id, drill_name").eq("id", drillId).eq("team_id", teamId).maybeSingle(),
      sb.from("player_drill_load").select("drill_id").eq("team_id", teamId).eq("drill_id", drillId).limit(1),
    ]);
    if (!own && !(ran ?? []).length) return NextResponse.json({ error: "Drill not found for this team" }, { status: 404 });
    const name = (own as { drill_name?: string } | null)?.drill_name ?? (typeof b.drillName === "string" ? b.drillName.slice(0, 200) : null);

    const { error } = await sb.from("drill_suggestion_decisions").insert({
      team_id: teamId, week_start: weekStart, day, drill_id: drillId, drill_name: name, decision, reason: reason || null,
      sets: num(b.sets), minutes: num(b.minutes), gap: num(b.gap), players_under: num(b.playersUnder), created_by: coachUserId ?? null,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
