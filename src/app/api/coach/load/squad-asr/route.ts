/**
 * GET /api/coach/load/squad-asr
 *
 * The coach's selected team's Anaerobic Speed Reserve (top speed − MAS) for every active player in one table —
 * the same numbers each player's Conditioning profile shows (shared read in squadAsrData.ts, pure build in
 * squadAsr.ts). Players without a number are listed with the reason. Descriptive — never the readiness colour.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadSquadMasMss } from "@/lib/micropulse/load/squadAsrData";
import { buildSquadAsr } from "@/lib/micropulse/load/squadAsr";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const sb = getSupabase();
  let teamId: string | null;
  try {
    ({ teamId } = await requireCoachAccessForTeam(sb, req));
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
  if (!teamId) return NextResponse.json({ error: "Coach not linked to a team" }, { status: 400 });

  const { data: playerRows, error } = await sb
    .from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true).order("full_name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const players = ((playerRows ?? []) as Array<{ id: string; full_name: string | null }>)
    .map((p) => ({ id: String(p.id), name: String(p.full_name ?? "") }));

  const [data, { data: team }] = await Promise.all([
    loadSquadMasMss(sb, teamId),
    sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
  ]);
  const teamName = (team as { name?: string | null } | null)?.name ?? null; // for the PDF header
  return NextResponse.json({ ok: true, teamName, ...buildSquadAsr(players, data) });
}
