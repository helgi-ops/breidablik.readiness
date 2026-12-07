/**
 * GET /api/coach/dsi — the team's DSI page: every active player's jump ÷ strength-test ratio, their third and what the
 * daily session does with it. Same read as the session (loadDsiForTeam + dsiRule). Coach/staff only; every query
 * scoped to the caller's team (dsiServer). Rule-computed, no AI. Also returns the team's name for the PDF.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireDsiCoachTeam, readDsiForTeam } from "@/lib/micropulse/strengthProgramming/dsiServer";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const sb = getSupabase();
  const who = await requireDsiCoachTeam(sb, req);
  if ("res" in who) return who.res;
  try {
    const { overview, teamName } = await readDsiForTeam(sb, who.teamId);
    return NextResponse.json({ ok: true, overview, teamName });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
