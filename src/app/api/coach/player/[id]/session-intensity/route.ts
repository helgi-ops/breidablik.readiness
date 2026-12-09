/**
 * GET /api/coach/player/[id]/session-intensity
 *   → the player's latest GPS session (today or before): load per minute, metres per minute, the sharpest
 *     acceleration and deceleration, and the other main variables per minute (high-speed, sprint, accels,
 *     braking, turns, explosive B2-3; `pm`) — beside his usual (median of his sessions in the 28 days before it).
 *
 * Shown, never judged: no verdict, no colour, no rule reads it. Same reading as the post-training report
 * (`intensityOf`), so the drawer and the report show the same numbers for the same day.
 * Authorised via requireCoachAccessForTeam (a coach only their own teams; admin any).
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { INTENSITY_COLS, PER_MIN_COLS, latestVsUsual } from "@/lib/micropulse/load/sessionIntensity";

export const runtime = "nodejs";

const USUAL_DAYS = 28;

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
  const since = new Date(`${today}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 60);
  const { data, error } = await sb
    .from("player_external_load_daily")
    .select(`date, is_previous_club, ${INTENSITY_COLS}, ${PER_MIN_COLS}`)
    .eq("player_id", playerId)
    .gte("date", since.toISOString().slice(0, 10))
    .lte("date", today)
    .order("date", { ascending: false })
    .limit(80);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  const lu = latestVsUsual((data ?? []) as unknown as Array<Record<string, unknown>>, USUAL_DAYS);
  if (!lu) return NextResponse.json({ ok: true, latest: null, usual: null, usualSessions: 0 });
  return NextResponse.json({ ok: true, ...lu });
}
