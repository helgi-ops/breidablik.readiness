/**
 * GET /api/coach/dsi — the team's DSI page: every active player's jump ÷ strength-test ratio, their third and what the
 * daily session does with it. Same read as the session (loadDsiForTeam + dsiRule). Coach/staff only; every query
 * scoped to the caller's team. Rule-computed, no AI.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { verifiedUserForToken } from "@/lib/notifications/auth";
import { loadDsiForTeam } from "@/lib/micropulse/strengthProgramming/loadDsiForTeam";
import { buildDsiOverview } from "@/lib/micropulse/strengthProgramming/dsiOverview";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const sb = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Missing auth" }, { status: 401 });
  const user = await verifiedUserForToken(sb, token);
  if (!user) return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  const { data: prof } = await sb.from("profiles").select("team_id, role").eq("id", user.id).maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return NextResponse.json({ error: "Coach role required" }, { status: 403 });
  const teamId = prof?.team_id as string | null;
  if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });

  const today = new Date().toISOString().slice(0, 10);
  try {
    const [team, rosterRes] = await Promise.all([
      loadDsiForTeam(sb, teamId),
      sb.from("players").select("id, full_name, position").eq("team_id", teamId).neq("is_active", false),
    ]);
    if (rosterRes.error) throw new Error(rosterRes.error.message);
    const overview = buildDsiOverview(team, (rosterRes.data ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>, today);
    return NextResponse.json({ ok: true, overview });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
