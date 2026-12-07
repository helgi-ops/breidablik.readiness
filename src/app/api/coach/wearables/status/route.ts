/**
 * GET /api/coach/wearables/status?lang=EN|IS — the coach's current team: who has a wearable connected and whether
 * each connection is still delivering (src/lib/wearables/teamStatus.ts builds the read).
 *
 * Coach of the team only (requireCoachAccessForTeam; the team comes from the coach's profile, never the query).
 * Reads only this team's active players, their own wearable_connections rows (by players.user_id or
 * profiles.player_id) and the DATES of their newest sleep/daily rows. Never tokens, never sleep/HRV/recovery values.
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { buildTeamWearableStatus, type TeamWearableInput } from "@/lib/wearables/teamStatus";

export const runtime = "nodejs";

const LOOKBACK_DAYS = 14;

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const lang = new URL(req.url).searchParams.get("lang") === "IS" ? "IS" : "EN";

    const { data: players, error: pErr } = await sb
      .from("players").select("id, full_name, user_id").eq("team_id", teamId).eq("is_active", true);
    if (pErr) throw new Error(pErr.message);
    const roster = (players ?? []) as Array<{ id: string; full_name: string | null; user_id: string | null }>;
    const playerIds = roster.map((p) => p.id);
    const nameOf = new Map(roster.map((p) => [p.id, (p.full_name ?? "").trim() || "—"]));

    // A player's login can be linked either way; map every profile id back to its player on this team.
    const playerOfProfile = new Map<string, string>();
    for (const p of roster) if (p.user_id) playerOfProfile.set(p.user_id, p.id);
    if (playerIds.length) {
      const { data: profs, error: prErr } = await sb.from("profiles").select("id, player_id").in("player_id", playerIds);
      if (prErr) throw new Error(prErr.message);
      for (const r of (profs ?? []) as Array<{ id: string; player_id: string | null }>) {
        if (r.player_id && !playerOfProfile.has(r.id)) playerOfProfile.set(r.id, r.player_id);
      }
    }
    const profileIds = [...playerOfProfile.keys()];

    const { data: conns, error: cErr } = profileIds.length
      ? await sb
          .from("wearable_connections")
          .select("id, profile_id, provider, connected_at, last_synced_at, last_sync_error")
          .in("profile_id", profileIds).eq("is_active", true)
      : { data: [], error: null };
    if (cErr) throw new Error(cErr.message);
    const connections = (conns ?? []) as Array<{
      id: string; profile_id: string; provider: string; connected_at: string | null; last_synced_at: string | null; last_sync_error: string | null;
    }>;

    // Newest day of data per connection (dates only).
    const lastData = new Map<string, string>();
    if (connections.length) {
      const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
      const ids = connections.map((c) => c.id);
      const [daily, sleep] = await Promise.all([
        sb.from("wearable_daily_data").select("connection_id, measurement_date").in("player_id", playerIds).in("connection_id", ids).gte("measurement_date", since),
        sb.from("wearable_sleep_data").select("connection_id, sleep_date").in("player_id", playerIds).in("connection_id", ids).gte("sleep_date", since),
      ]);
      if (daily.error) throw new Error(daily.error.message);
      if (sleep.error) throw new Error(sleep.error.message);
      const note = (id: string | null, d: string | null) => {
        if (!id || !d) return;
        const day = d.slice(0, 10);
        if (!lastData.has(id) || lastData.get(id)! < day) lastData.set(id, day);
      };
      for (const r of (daily.data ?? []) as Array<{ connection_id: string | null; measurement_date: string | null }>) note(r.connection_id, r.measurement_date);
      for (const r of (sleep.data ?? []) as Array<{ connection_id: string | null; sleep_date: string | null }>) note(r.connection_id, r.sleep_date);
    }

    const inputs: TeamWearableInput[] = connections.flatMap((c) => {
      const playerId = playerOfProfile.get(c.profile_id);
      if (!playerId) return [];
      return [{
        playerId,
        name: nameOf.get(playerId) ?? "—",
        provider: c.provider,
        connectedAt: c.connected_at,
        lastSyncedAt: c.last_synced_at,
        lastSyncError: c.last_sync_error,
        lastDataDate: lastData.get(c.id) ?? null,
      }];
    });

    return NextResponse.json({ ok: true, status: buildTeamWearableStatus(inputs, roster.length, Date.now(), lang) });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
