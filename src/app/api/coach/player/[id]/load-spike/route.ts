/**
 * GET /api/coach/player/[id]/load-spike
 *   → the one load-spike engine (lib/micropulse/spike) for one player today: band, headline, counterfactual,
 *     confidence and the per-metric detail (ratio, own swing, match share) for the player drawer.
 *
 * A labelled LOAD signal beside the readiness colour — never the colour (CLAUDE.md canonical verdict).
 * Authorised via requireCoachAccessForTeam (a coach only their own teams; admin any).
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { loadTeamSpikes } from "@/lib/micropulse/spike/loader";
import { SPIKE_CITATIONS } from "@/lib/micropulse/spike";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: playerId } = await params;
  const sb = getSupabaseServer();

  const { data: pl } = await sb.from("players").select("id, team_id").eq("id", playerId).maybeSingle();
  const player = pl as { id: string; team_id: string | null } | null;
  if (!player?.team_id) return NextResponse.json({ ok: false, error: "Player not found" }, { status: 404 });
  try {
    const { teamId } = await requireCoachAccessForTeam(sb, req, player.team_id);
    if (teamId !== player.team_id) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unauthorized";
    const st = /forbidden/i.test(msg) ? 403 : /unauth|token|auth/i.test(msg) ? 401 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status: st });
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik" }).format(new Date());
  try {
    const r = await loadTeamSpikes(sb, player.team_id, today, { playerIds: [playerId] });
    return NextResponse.json({ ok: true, date: today, spike: r.players[0]?.spike ?? null, citations: SPIKE_CITATIONS });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Spike read failed" }, { status: 500 });
  }
}
