/**
 * GET /api/player/last-session — the date of the player's latest GPS day in the last 6 days (the Dashboard's GPS
 * pager reaches 6 days back), so the "My GPS & movement numbers" button on Today opens the pager on that day.
 * Self-scoped: the bearer's own player only. { show: false } when there is nothing recent.
 */
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireAuthedPlayerId } from "@/lib/session-rpe/server";
import { EXCLUDE_PREV_CLUB_OR } from "@/lib/micropulse/load/previousClub";

export const runtime = "nodejs";

/** Same reach as the Dashboard's GPS pager (today and 6 days back). */
const PAGER_DAYS = 6;

export async function GET(req: Request) {
  const sb = getSupabaseAdmin();
  let playerId: string;
  try {
    ({ playerId } = await requireAuthedPlayerId(sb, req));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Unauthorized" }, { status: 401 });
  }
  try {
    const today = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.parse(`${today}T00:00:00Z`) - PAGER_DAYS * 86_400_000).toISOString().slice(0, 10);
    const { data } = await sb.from("player_external_load_daily").select("date")
      .eq("player_id", playerId).in("source", ["catapult", "manual", "titan", "kinexon"]).or(EXCLUDE_PREV_CLUB_OR)
      .gte("date", from).lte("date", today).gt("total_distance", 0)
      .order("date", { ascending: false }).limit(1);
    const date = (data?.[0] as { date?: string } | undefined)?.date ?? null;
    return NextResponse.json(date ? { show: true, date } : { show: false });
  } catch {
    return NextResponse.json({ show: false });
  }
}
