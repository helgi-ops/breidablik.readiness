/**
 * GET /api/coach/test-vs-pitch — roadmap 2027 item 7: each player's jump and pull tests beside his GPS peaks (top
 * speed, hardest acceleration, hardest braking), both as a place in the squad. Rules, not AI; read only; never the
 * readiness colour. Coach of the team only (requireCoachAccessForTeam); every read is scoped to that team's roster.
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadTestVsPitch } from "@/lib/micropulse/testVsPitch/loader";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const today = new Date().toISOString().slice(0, 10);
    const [read, { data: team }] = await Promise.all([
      loadTestVsPitch(sb, teamId, today),
      sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
    ]);
    return NextResponse.json({ ...read, teamName: (team as { name?: string } | null)?.name ?? null });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
