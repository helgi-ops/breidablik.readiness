/**
 * GET /api/coach/drill-pool — the shared drill library between clubs (roadmap 2027 item 10): the form and measured
 * dose of other sharing clubs' drills, never a name, picture, club or player. Closed unless the coach's own club shares
 * and at least 3 clubs share. Rules, not AI; shown only.
 *
 * Coach of the team only (requireCoachAccessForTeam). The cross-club read lives in loadDrillPool and returns only
 * anonymous entries.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadDrillPool } from "@/lib/micropulse/drillPool/loader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    return NextResponse.json({ ok: true, pool: await loadDrillPool(sb, teamId) });
  } catch (e) {
    // A plain message: nothing from another club's read reaches the coach.
    if (!authErrorToResponse(e)) console.error("[coach/drill-pool]", e instanceof Error ? e.message : e);
    return authErrorToResponse(e) ?? NextResponse.json({ error: "Could not read the shared drills." }, { status: 500 });
  }
}
