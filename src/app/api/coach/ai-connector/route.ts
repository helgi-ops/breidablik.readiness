/**
 * GET / POST /api/coach/ai-connector — the coach's side of the team AI connector (roadmap 2027 item 6, 2026-12-18).
 *
 * GET: the team's read keys (never the key itself: label, last 4 characters, dates), whether player names are shared,
 * the player code list (so the coach can read the AI's coded answers), and the latest use and changes.
 * POST { action: "create", label, days } → a new key, shown ONCE (only its hash is kept).
 * POST { action: "revoke", id } → the key stops at once.
 * POST { action: "share_names", value } → names on / off for every key of the team.
 * Every change is logged in team_ai_audit with who made it.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read and write is filtered to that team.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { KEY_DAYS, MAX_ACTIVE_KEYS, newKey, playerCodes, type KeyDays } from "@/lib/aiConnector/keys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const [keys, setting, audit, players, team] = await Promise.all([
      sb.from("team_ai_tokens").select("id, label, token_hint, created_at, expires_at, last_used_at, revoked_at").eq("team_id", teamId).order("created_at", { ascending: false }).limit(50),
      sb.from("team_ai_connector").select("share_names, updated_at").eq("team_id", teamId).maybeSingle(),
      sb.from("team_ai_audit").select("action, ok, at, token_id").eq("team_id", teamId).order("at", { ascending: false }).limit(40),
      sb.from("players").select("id, full_name").eq("team_id", teamId).order("full_name", { ascending: true }),
      sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
    ]);
    for (const r of [keys, setting, audit, players]) if (r.error) throw new Error(r.error.message);
    const list = (players.data ?? []) as Array<{ id: string; full_name: string | null }>;
    const codes = playerCodes(teamId, list.map((p) => p.id));
    return NextResponse.json({
      ok: true, teamId, teamName: (team.data as { name?: string } | null)?.name ?? null,
      shareNames: (setting.data as { share_names?: boolean } | null)?.share_names === true,
      keys: keys.data ?? [], audit: audit.data ?? [],
      codes: list.map((p) => ({ name: p.full_name ?? "", code: codes[p.id] })),
    });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId, coachUserId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const body = (await req.json().catch(() => ({}))) as { action?: string; label?: unknown; days?: unknown; id?: unknown; value?: unknown };
    const log = (action: string, tokenId: string | null = null) => sb.from("team_ai_audit").insert({ team_id: teamId, token_id: tokenId, actor: coachUserId, action, ok: true });

    if (body.action === "create") {
      const label = String(body.label ?? "").trim().slice(0, 60);
      if (!label) return NextResponse.json({ error: "Give the key a name (e.g. the AI it is for)." }, { status: 400 });
      const days = (KEY_DAYS as readonly number[]).includes(Number(body.days)) ? (Number(body.days) as KeyDays) : 90;
      const { count, error: cErr } = await sb.from("team_ai_tokens").select("id", { count: "exact", head: true })
        .eq("team_id", teamId).is("revoked_at", null).gt("expires_at", new Date().toISOString());
      if (cErr) throw new Error(cErr.message);
      if ((count ?? 0) >= MAX_ACTIVE_KEYS) return NextResponse.json({ error: `The team already has ${MAX_ACTIVE_KEYS} active keys. Revoke one first.` }, { status: 400 });
      const k = newKey();
      const expires = new Date(Date.now() + days * 86_400_000).toISOString();
      const { data, error } = await sb.from("team_ai_tokens")
        .insert({ team_id: teamId, created_by: coachUserId, label, token_hash: k.hash, token_hint: k.hint, expires_at: expires })
        .select("id, label, token_hint, created_at, expires_at, last_used_at, revoked_at").single();
      if (error) throw new Error(error.message);
      await log("key.create", (data as { id: string }).id);
      return NextResponse.json({ ok: true, key: k.key, created: data });
    }

    if (body.action === "revoke") {
      const id = String(body.id ?? "");
      if (!UUID.test(id)) return NextResponse.json({ error: "Unknown key" }, { status: 400 });
      const { data, error } = await sb.from("team_ai_tokens").update({ revoked_at: new Date().toISOString(), revoked_by: coachUserId })
        .eq("id", id).eq("team_id", teamId).is("revoked_at", null).select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) return NextResponse.json({ error: "Key not found for this team" }, { status: 404 });
      await log("key.revoke", id);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "share_names") {
      const value = body.value === true;
      const { error } = await sb.from("team_ai_connector").upsert({ team_id: teamId, share_names: value, updated_by: coachUserId, updated_at: new Date().toISOString() }, { onConflict: "team_id" });
      if (error) throw new Error(error.message);
      await log(value ? "names.on" : "names.off");
      return NextResponse.json({ ok: true, shareNames: value });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
