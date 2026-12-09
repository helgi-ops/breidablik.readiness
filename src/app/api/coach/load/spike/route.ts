/**
 * GET /api/coach/load/spike?teamId=&date=YYYY-MM-DD
 *   → the ONE load-spike engine (lib/micropulse/spike) for a team: per player band / drivers / per-metric detail /
 *     confidence / headline / counterfactual, plus the team summary (one squad line when the squad is back after a
 *     break, then only the players beyond it).
 *
 * A labelled LOAD signal — never the readiness colour (CLAUDE.md: canonical verdict = readiness_entries.color).
 * Authorised via requireCoachAccessForTeam (a coach only their own teams; admin any).
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { loadTeamSpikes } from "@/lib/micropulse/spike/loader";
import { SPIKE_CITATIONS } from "@/lib/micropulse/spike";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sb = getSupabaseServer();
  let teamId: string | null;
  try {
    ({ teamId } = await requireCoachAccessForTeam(sb, req, url.searchParams.get("teamId")));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unauthorized";
    const st = /forbidden/i.test(msg) ? 403 : /unauth|token|auth/i.test(msg) ? 401 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status: st });
  }
  if (!teamId) return NextResponse.json({ ok: false, error: "Team context is required" }, { status: 400 });

  const d = url.searchParams.get("date");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik" }).format(new Date());
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today ? d : today;
  try {
    const r = await loadTeamSpikes(sb, teamId, date);
    return NextResponse.json({ ok: true, ...r, citations: SPIKE_CITATIONS });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Spike read failed" }, { status: 500 });
  }
}
