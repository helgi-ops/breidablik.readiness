import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { isCatapultCronAuthorized } from "@/lib/integrations/catapult/cronAuth";
import { syncUru, uruEnabledTeams, uruErrorText } from "@/lib/integrations/uru/sync";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * URU velocity sync.
 *   GET  (cron, CRON_SECRET) — every team with URU on, one after another.
 *   POST { teamId } (coach)  — "Sync URU" for one team.
 */
export async function GET(req: Request) {
  if (!isCatapultCronAuthorized(req, { CRON_SECRET: process.env.CRON_SECRET, NODE_ENV: process.env.NODE_ENV })) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sb = getSupabaseAdmin();
  const results: { teamId: string; ok: boolean; setsStored?: number; error?: string }[] = [];
  for (const teamId of await uruEnabledTeams(sb)) {
    try {
      const r = await syncUru(sb, teamId);
      results.push({ teamId, ok: true, setsStored: r.setsStored });
    } catch (err) {
      results.push({ teamId, ok: false, error: uruErrorText(err) });
    }
  }
  return NextResponse.json({ ok: true, results });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { teamId?: string };
    const sb = getSupabaseAdmin();
    const { teamId } = await requireCoachAccessForTeam(sb, req, body.teamId ?? null);
    if (!teamId) return NextResponse.json({ error: "Team context is required" }, { status: 400 });
    return NextResponse.json({ ok: true, result: await syncUru(sb, teamId) });
  } catch (err) {
    const auth = authErrorToResponse(err);
    if (auth) return auth;
    const message = uruErrorText(err);
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
