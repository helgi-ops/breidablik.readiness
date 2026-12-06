import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { connectUru, disconnectUru, uruErrorText, uruStatus } from "@/lib/integrations/uru/sync";

export const runtime = "nodejs";

/**
 * URU (coach.uru.zone) connection for a team.
 *   GET    ?teamId=          status: connected, key hint (never the key), last sync, URU clients and their players
 *   POST   { teamId, apiKey } check the coach key against URU, then store it encrypted
 *   DELETE ?teamId=          remove the key (stored sets stay)
 */
async function team(req: Request, requested: string | null) {
  const sb = getSupabaseAdmin();
  const { teamId } = await requireCoachAccessForTeam(sb, req, requested);
  if (!teamId) throw new Error("Team context is required");
  return { sb, teamId };
}

function fail(err: unknown) {
  const auth = authErrorToResponse(err);
  if (auth) return auth;
  const message = uruErrorText(err);
  const status = message === "Unauthorized" ? 401 : message === "Forbidden" ? 403 : /^URU 40[13]/.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(req: Request) {
  try {
    const { sb, teamId } = await team(req, new URL(req.url).searchParams.get("teamId"));
    return NextResponse.json(await uruStatus(sb, teamId));
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { teamId?: string; apiKey?: string };
    const { sb, teamId } = await team(req, body.teamId ?? null);
    if (!body.apiKey || typeof body.apiKey !== "string") return NextResponse.json({ error: "apiKey is required" }, { status: 400 });
    const r = await connectUru(sb, teamId, body.apiKey);
    return NextResponse.json({ ok: true, ...r });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { sb, teamId } = await team(req, new URL(req.url).searchParams.get("teamId"));
    await disconnectUru(sb, teamId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
