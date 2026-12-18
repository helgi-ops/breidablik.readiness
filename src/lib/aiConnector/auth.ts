/**
 * Who is calling the connector: a read key → its one team. Refused when the key is unknown, revoked or expired, when
 * the coach who made it no longer coaches that team (or is no longer a coach), or when the team is FREE-locked.
 * Every refusal looks the same to the caller (no hint which check failed). Server only.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hashKey, keyFromHeader } from "./keys";

export type ConnectorCaller = { teamId: string; tokenId: string; createdBy: string };

type TokenRow = { id: string; team_id: string; created_by: string; expires_at: string; revoked_at: string | null; last_used_at: string | null };

/** last_used_at is written at most this often per key. */
const TOUCH_MS = 5 * 60_000;

export async function verifyConnectorKey(sb: SupabaseClient, req: Request): Promise<ConnectorCaller | null> {
  const key = keyFromHeader(req.headers.get("authorization"));
  if (!key) return null;
  const { data, error } = await sb.from("team_ai_tokens")
    .select("id, team_id, created_by, expires_at, revoked_at, last_used_at")
    .eq("token_hash", hashKey(key)).maybeSingle();
  if (error || !data) return null;
  const t = data as TokenRow;
  if (t.revoked_at || Date.parse(t.expires_at) <= Date.now()) return null;

  // The creator must still coach this team, the same rule as the coach screens (requireCoachAccessForTeam).
  const { data: prof } = await sb.from("profiles").select("role, team_id").eq("id", t.created_by).maybeSingle();
  const p = prof as { role?: string | null; team_id?: string | null } | null;
  const role = String(p?.role ?? "").toUpperCase();
  if (role !== "COACH" && role !== "ADMIN" && role !== "STAFF") return null;
  if (role !== "ADMIN" && p?.team_id !== t.team_id) {
    const { data: ct } = await sb.from("coach_teams").select("team_id").eq("coach_id", t.created_by).eq("team_id", t.team_id).maybeSingle();
    if (!ct) return null;
  }

  // A FREE club team has no paid reads (src/lib/security/freeLockApi.ts); a failed check does not lock a paying team.
  const { data: locked } = await sb.rpc("is_free_locked_team", { p_team_id: t.team_id });
  if (locked === true) return null;

  if (!t.last_used_at || Date.now() - Date.parse(t.last_used_at) > TOUCH_MS) {
    await sb.from("team_ai_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", t.id);
  }
  return { teamId: t.team_id, tokenId: t.id, createdBy: t.created_by };
}
