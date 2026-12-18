/**
 * GET  /api/coach/club-evidence — the club's own evidence (roadmap 2027 item 9): which goal worked for which kind of
 *      jumper in this squad, with counts and how sure. Rules, not AI; shown only.
 * POST /api/coach/club-evidence { findingKey, decision: "accepted" | "rejected", reason } — the coach accepts or rejects
 *      a finding the data shows now, always with a reason (logged; nothing in the plans reads it).
 *
 * Coach of the team only (requireCoachAccessForTeam); every read and write is filtered to that team.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadClubEvidence, saveEvidenceDecision } from "@/lib/micropulse/testProfile/clubEvidenceLoader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const today = () => new Date().toISOString().slice(0, 10);

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const evidence = await loadClubEvidence(sb, teamId, today());
    return NextResponse.json({ ok: true, evidence });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId, coachUserId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId || !coachUserId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const body = (await req.json().catch(() => null)) as { findingKey?: unknown; decision?: unknown; reason?: unknown } | null;
    const key = typeof body?.findingKey === "string" ? body.findingKey : "";
    const decision = body?.decision === "accepted" || body?.decision === "rejected" ? body.decision : null;
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    if (!key || !decision) return NextResponse.json({ error: "findingKey and decision are required" }, { status: 400 });
    if (reason.length < 3 || reason.length > 500) return NextResponse.json({ error: "A reason (3–500 characters) is required" }, { status: 400 });
    // Only a finding the data shows right now can be decided.
    const evidence = await loadClubEvidence(sb, teamId, today());
    const finding = evidence.findings.find((f) => f.key === key);
    if (!finding) return NextResponse.json({ error: "That finding is not shown by the data now" }, { status: 409 });
    await saveEvidenceDecision(sb, { teamId, coachUserId, finding, decision, reason });
    return NextResponse.json({ ok: true, evidence: await loadClubEvidence(sb, teamId, today()) });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
