/**
 * GET /api/coach/display/goals?md=today|MD-4|MD-3|MD-2|MD-1|MD+2&lang=EN|IS — the gym TV by goal (2026-12-08).
 *
 * The coach's current team in groups by 8-week goal (running plan, else the tests' suggestion, else the team session),
 * one shared session per group for the chosen MD day (`goalDisplay.ts`, read by `goalDisplayLoader.ts`). "today" reads
 * today's real MD day and team week; the other days show a typical week with the match on Saturday.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is scoped to that team. Read-only. Rules, not AI.
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { parseDisplayMd } from "@/lib/micropulse/strengthProgramming/goalDisplay";
import { loadGoalDisplay } from "@/lib/micropulse/strengthProgramming/goalDisplayLoader";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const url = new URL(req.url);
    const lang = url.searchParams.get("lang") === "IS" ? "IS" : "EN";
    const today = new Date().toISOString().slice(0, 10);
    const payload = await loadGoalDisplay(sb, teamId, parseDisplayMd(url.searchParams.get("md")), lang, today);
    return NextResponse.json({ ok: true, ...payload });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
