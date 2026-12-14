import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireAuthedPlayerId } from "@/lib/session-rpe/server";
import { ownTeamIdForPlayer } from "@/lib/notifications/auth";
import { getDateKeyInTimezone, getOperationalTimezone } from "@/lib/notifications/schedule";
import { loadOwnLoggedSets, loadTeamSpeedSets } from "@/lib/micropulse/vbtLoad/server";
import { buildLoadSpeedModel, dayZoneForLift, lastLifted, squadSlope, suggestLoad, VBT_LOAD_LIFTS, type LoadSpeedModel, type LoadSuggestion } from "@/lib/micropulse/vbtLoad/loadFromSpeed";

export const runtime = "nodejs";

export type PlayerVbtLoadLift = {
  model: LoadSpeedModel | null;
  dayZoneSuggestion: LoadSuggestion | null;
  /** Heaviest weight on his newest day before today (GymAware or his own log, speed or not). */
  lastLifted: { date: string; kg: number } | null;
};
export type PlayerVbtLoadResponse = { date: string; md: string | null; lifts: Record<string, PlayerVbtLoadLift> };

/**
 * GET /api/player/vbt-load?date=YYYY-MM-DD
 *
 * The signed-in player's load–speed model per lift (trap-bar deadlift, Bulgarian split squat) and the suggested weight
 * for today's day-rule zone (loadFromSpeed.ts). The Today card applies a session item's own zone with the same model.
 * The squad's slope is the only thing read from team-mates' sets (one number per lift, no names).
 */
export async function GET(req: Request) {
  try {
    const sb = getSupabaseAdmin();
    const { playerId } = await requireAuthedPlayerId(sb, req);
    const q = new URL(req.url).searchParams.get("date");
    const date = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : getDateKeyInTimezone(new Date(), getOperationalTimezone());
    const teamId = await ownTeamIdForPlayer(sb, playerId);
    // His own sets, plus his team-mates' for the squad slope (no team → his own only).
    let ids = [playerId];
    if (teamId) {
      const { data: mates } = await sb.from("players").select("id").eq("team_id", teamId);
      ids = [...new Set([playerId, ...((mates ?? []) as { id: string }[]).map((r) => r.id)])];
    }
    // The MD day the shown session was built for: a coach-sent session's own day wins (session-delivery-model.md),
    // else the periodised microdose's day.
    const [sets, logged, ovRes, finRes] = await Promise.all([
      loadTeamSpeedSets(sb, ids),
      loadOwnLoggedSets(sb, playerId),
      sb.from("player_today_strength_override").select("md_context").eq("player_id", playerId).eq("entry_date", date).maybeSingle(),
      sb.from("v_player_today_microdose_final").select("md_day").eq("player_id", playerId).eq("entry_date", date).maybeSingle(),
    ]);
    const md = ((ovRes.data as { md_context?: string | null } | null)?.md_context ?? (finRes.data as { md_day?: string | null } | null)?.md_day ?? null) || null;
    const lifts: Record<string, PlayerVbtLoadLift> = {};
    for (const id of Object.keys(VBT_LOAD_LIFTS)) {
      const all = sets.get(id) ?? [];
      const own = all.filter((s) => s.playerId === playerId);
      const model = buildLoadSpeedModel(own, squadSlope(all));
      lifts[id] = {
        model,
        dayZoneSuggestion: suggestLoad(model, dayZoneForLift(md, id), date),
        lastLifted: lastLifted([...own, ...(logged.get(id) ?? [])], date),
      };
    }
    return NextResponse.json({ date, md, lifts } satisfies PlayerVbtLoadResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: message === "Unauthorized" ? 401 : 500 });
  }
}
