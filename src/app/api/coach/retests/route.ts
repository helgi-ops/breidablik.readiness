/**
 * GET /api/coach/retests?lang=EN|IS&days=30|90|365 — the coach's Retests page (2026-12-07).
 *
 * For the coach's current team: every active player's latest test against their previous one, per test (sprints, 505,
 * jump, pull, Nordic, groin, endurance), judged better / same / worse by the same rule as the player's My profile
 * (`compareWithLast`). One set of queries for the whole team (`loadTeamTestMetrics`). Read-only. Rules, not AI.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is scoped to that team's roster. Built on the server
 * because the metric inputs carry format functions.
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadTeamTestMetrics } from "@/lib/micropulse/playerProfile/loader";
import { buildTeamRetests, RETEST_WINDOWS } from "@/lib/micropulse/playerProfile/teamRetests";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const url = new URL(req.url);
    const lang = url.searchParams.get("lang") === "IS" ? "IS" : "EN";
    const asked = Number(url.searchParams.get("days"));
    const days = (RETEST_WINDOWS as readonly number[]).includes(asked) ? asked : RETEST_WINDOWS[0];
    const today = new Date().toISOString().slice(0, 10);

    const { players } = await loadTeamTestMetrics(sb, teamId);
    return NextResponse.json({ ok: true, today, ...buildTeamRetests(players, today, lang, days) });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
