import "server-only";

/**
 * The Jump vs strength (DSI) page's server read, shared by GET /api/coach/dsi and POST /api/coach/dsi/explain so both
 * check the caller the same way and read the same numbers: coach / staff / admin only, the team from the caller's own
 * profile (never the request), then loadDsiForTeam + buildDsiOverview — the daily session's own read.
 */

import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserIdFromBearer } from "@/lib/notifications/auth";
import { loadDsiForTeam } from "./loadDsiForTeam";
import { buildDsiOverview, type DsiOverview } from "./dsiOverview";

export type DsiRead = { overview: DsiOverview; teamName: string | null };

/** The caller's team, or the error response to send. Bearer token verified locally (getUserIdFromBearer). */
export async function requireDsiCoachTeam(sb: SupabaseClient, req: NextRequest): Promise<{ teamId: string } | { res: NextResponse }> {
  const userId = await getUserIdFromBearer(sb, req);
  if (!userId) return { res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: prof } = await sb.from("profiles").select("team_id, role").eq("id", userId).maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return { res: NextResponse.json({ error: "Coach role required" }, { status: 403 }) };
  const teamId = prof?.team_id as string | null;
  if (!teamId) return { res: NextResponse.json({ error: "No team" }, { status: 400 }) };
  return { teamId };
}

/** Today's DSI overview for one team (every query scoped to it) and the team's name for the PDF. */
export async function readDsiForTeam(sb: SupabaseClient, teamId: string): Promise<DsiRead> {
  const today = new Date().toISOString().slice(0, 10);
  const [team, rosterRes, teamRes] = await Promise.all([
    loadDsiForTeam(sb, teamId, { retests: true }),
    sb.from("players").select("id, full_name, position").eq("team_id", teamId).neq("is_active", false),
    sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
  ]);
  if (rosterRes.error) throw new Error(rosterRes.error.message);
  const overview = buildDsiOverview(team, (rosterRes.data ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>, today);
  return { overview, teamName: (teamRes.data as { name?: string | null } | null)?.name ?? null };
}
