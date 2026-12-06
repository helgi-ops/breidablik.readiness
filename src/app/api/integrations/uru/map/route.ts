import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { setUruClientPlayer } from "@/lib/integrations/uru/sync";

export const runtime = "nodejs";

/** POST { teamId, linkId, playerId | null } — the coach links a URU client to one of the team's players. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { teamId?: string; linkId?: string; playerId?: string | null };
    const sb = getSupabaseAdmin();
    const { teamId } = await requireCoachAccessForTeam(sb, req, body.teamId ?? null);
    if (!teamId || !body.linkId) return NextResponse.json({ error: "teamId and linkId are required" }, { status: 400 });
    await setUruClientPlayer(sb, teamId, body.linkId, body.playerId || null);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const auth = authErrorToResponse(err);
    if (auth) return auth;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 400 });
  }
}
