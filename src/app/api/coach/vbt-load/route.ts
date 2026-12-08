import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { getDateKeyInTimezone, getOperationalTimezone } from "@/lib/notifications/schedule";
import { loadGoalLiftZones, loadTeamSpeedSets, loadUnreadExerciseNames } from "@/lib/micropulse/vbtLoad/server";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";
import {
  buildLoadSpeedModel, dayZoneForLift, loadChangeFromNewestDay, squadSlope, suggestLoad, VBT_LOAD_LIFTS,
  type LoadChange, type LoadSpeedModel, type LoadSuggestion, type SpeedZone,
} from "@/lib/micropulse/vbtLoad/loadFromSpeed";

export const runtime = "nodejs";

export type CoachVbtLoadRow = {
  playerId: string;
  name: string;
  liftId: string;
  model: LoadSpeedModel | null;
  /** His running 8-week goal plan, when it has bar-speed zones. */
  goal: GoalQuality | null;
  /** Per day (MD-4 heavy, MD-3 fast): the goal's zone when his goal lift takes this lift that day (`goal` set), else
   *  the day rule's — the same zone his Today card uses. */
  byDay: { md: "MD-4" | "MD-3"; zone: SpeedZone; goal: GoalQuality | null; suggestion: LoadSuggestion | null; change: LoadChange | null }[];
};
export type CoachVbtLoadResponse = {
  date: string;
  lifts: { id: string; name: string; squadSlope: number | null; players: number }[];
  rows: CoachVbtLoadRow[];
  /** Measured exercise names no lift reads yet (name, sets, players) — nothing is suggested for them. */
  unread: { name: string; sets: number; players: number }[];
};

/**
 * GET /api/coach/vbt-load?teamId=
 *
 * The team's suggested weights from bar speed (loadFromSpeed.ts): per player and lift, how the weight is found (own
 * line / last set), the weight for the heavy (MD-4) and fast (MD-3) day zones, and what the newest measured day changed.
 * Read from the sets every time — nothing stored, so the coach sees what the player sees.
 */
export async function GET(req: Request) {
  try {
    const sb = getSupabaseAdmin();
    const url = new URL(req.url);
    const { teamId } = await requireCoachAccessForTeam(sb, req, (url.searchParams.get("teamId") || "").trim() || null);
    if (!teamId) return NextResponse.json({ error: "Team context is required" }, { status: 400 });
    const date = getDateKeyInTimezone(new Date(), getOperationalTimezone());
    const { data: roster, error } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true);
    if (error) throw new Error(error.message);
    const players = (roster ?? []) as { id: string; full_name: string | null }[];
    const ids = players.map((p) => p.id);
    const [sets, goals, unread] = await Promise.all([loadTeamSpeedSets(sb, ids), loadGoalLiftZones(sb, teamId, ids, date), loadUnreadExerciseNames(sb, ids)]);

    const lifts: CoachVbtLoadResponse["lifts"] = [];
    const rows: CoachVbtLoadRow[] = [];
    for (const [liftId, lift] of Object.entries(VBT_LOAD_LIFTS)) {
      const all = sets.get(liftId) ?? [];
      const k = squadSlope(all);
      lifts.push({ id: liftId, name: lift.name, squadSlope: k, players: new Set(all.map((s) => s.playerId)).size });
      for (const p of players) {
        const own = all.filter((s) => s.playerId === p.id);
        if (!own.length) continue;
        const model = buildLoadSpeedModel(own, k);
        const g = goals.get(p.id) ?? null;
        const byDay: CoachVbtLoadRow["byDay"] = [];
        for (const md of ["MD-4", "MD-3"] as const) {
          const goalZone = g?.zones[liftId]?.[md] ?? null;
          const zone = goalZone ?? dayZoneForLift(md, liftId);
          if (!zone) continue;
          const goal = goalZone ? g!.quality : null;
          byDay.push({ md, zone, goal, suggestion: suggestLoad(model, zone, date, goal), change: loadChangeFromNewestDay(own, k, zone, date) });
        }
        rows.push({ playerId: p.id, name: p.full_name ?? "—", liftId, model, goal: g && Object.keys(g.zones).length ? g.quality : null, byDay });
      }
    }
    rows.sort((a, b) => a.liftId.localeCompare(b.liftId) || a.name.localeCompare(b.name));
    return NextResponse.json({ date, lifts, rows, unread } satisfies CoachVbtLoadResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const status = message === "Unauthorized" ? 401 : message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
