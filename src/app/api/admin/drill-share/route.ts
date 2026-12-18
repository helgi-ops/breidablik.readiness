/**
 * GET  /api/admin/drill-share — every team with its drill-sharing state and the latest log rows (admin only).
 * POST /api/admin/drill-share { team_id, sharing, consent_date?, note? } — switch a club's sharing on or off. On needs
 *      the date of the club's written consent; the current terms version is stored with it. Every change is logged.
 *
 * Roadmap 2027 item 10. The user's choice (2026-12-18): only a MicroPulse admin switches sharing, after the club's
 * written consent. Admin only (requireAdminUser).
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { requireAdminUser } from "@/lib/auth/requireAdmin";
import { DRILL_SHARE_TERMS, DRILL_SHARE_TERMS_VERSION } from "@/lib/micropulse/drillPool";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A real calendar date, not after today. */
const validDate = (s: unknown): string | null => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s <= new Date().toISOString().slice(0, 10) ? s : null;
};

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    await requireAdminUser(sb, req);
    const [teams, consent, log] = await Promise.all([
      sb.from("teams").select("id, name").order("name"),
      sb.from("drill_share_consent").select("team_id, sharing, terms_version, consent_date, consent_note, set_at"),
      sb.from("drill_share_consent_log").select("team_id, sharing, terms_version, consent_date, consent_note, set_at").order("set_at", { ascending: false }).limit(50),
    ]);
    for (const r of [teams, consent, log]) if (r.error) throw new Error(r.error.message);
    return NextResponse.json({ ok: true, teams: teams.data ?? [], consent: consent.data ?? [], log: log.data ?? [], terms: DRILL_SHARE_TERMS, termsVersion: DRILL_SHARE_TERMS_VERSION });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sb = getSupabaseServer();
    const adminId = await requireAdminUser(sb, req);
    const body = (await req.json().catch(() => ({}))) as { team_id?: unknown; sharing?: unknown; consent_date?: unknown; note?: unknown };
    const teamId = typeof body.team_id === "string" ? body.team_id.trim() : "";
    if (!UUID.test(teamId) || typeof body.sharing !== "boolean") return NextResponse.json({ ok: false, error: "team_id and sharing are required" }, { status: 400 });
    const sharing = body.sharing;
    const consentDate = validDate(body.consent_date);
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) || null : null;
    if (sharing && !consentDate) return NextResponse.json({ ok: false, error: "The date of the club's written consent (a real date, not in the future) is required to switch sharing on" }, { status: 400 });
    const { data: team, error: tErr } = await sb.from("teams").select("id").eq("id", teamId).maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!team) return NextResponse.json({ ok: false, error: "Team not found" }, { status: 404 });

    const row = { team_id: teamId, sharing, terms_version: sharing ? DRILL_SHARE_TERMS_VERSION : null, consent_date: sharing ? consentDate : null, consent_note: note, set_by: adminId, set_at: new Date().toISOString() };
    // The log first: no change without its audit row (fail closed). A failed switch after it leaves a logged attempt.
    const { error: logErr } = await sb.from("drill_share_consent_log").insert({ team_id: teamId, sharing, terms_version: row.terms_version, consent_date: row.consent_date, consent_note: note, set_by: adminId });
    if (logErr) return NextResponse.json({ ok: false, error: "The change could not be logged, so nothing changed." }, { status: 500 });
    const { data: saved, error } = await sb.from("drill_share_consent").upsert(row, { onConflict: "team_id" }).select("team_id, sharing");
    if (error) throw new Error(error.message);
    if (!saved || saved.length !== 1 || (saved[0] as { sharing: boolean }).sharing !== sharing) {
      return NextResponse.json({ ok: false, error: "Not saved. Nothing changed." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, team_id: teamId, sharing, logged: true });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
