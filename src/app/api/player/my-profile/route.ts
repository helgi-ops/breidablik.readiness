/**
 * GET /api/player/my-profile — the AUTHENTICATED player's own test results, each explained in plain English
 * (My profile page in the player app). Read-only and self-scoped: the player id comes from the login token, never
 * from the query. Only the player's own rows; compared with their own history and published research groups, never
 * with teammates. No injury or medical field, no readiness colour. Rules only, no AI.
 */
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireAuthedPlayerId } from "@/lib/session-rpe/server";
import { loadPlayerProfile } from "@/lib/micropulse/playerProfile/loader";
import { assertNoMedicalLeak } from "@/lib/micropulse/playerContext/wall";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sb = getSupabaseAdmin();
  let playerId: string;
  try {
    ({ playerId } = await requireAuthedPlayerId(sb, req));
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Unauthorized" }, { status: 401 });
  }
  try {
    const today = new Date().toISOString().slice(0, 10);
    const profile = assertNoMedicalLeak(await loadPlayerProfile(sb, playerId, today), "playerProfile");
    return NextResponse.json({ ok: true, profile });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Could not load your profile" }, { status: 500 });
  }
}
