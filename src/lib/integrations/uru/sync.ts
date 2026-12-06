import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptValdSecret, encryptValdSecret, maskSecret } from "@/lib/integrations/vald/config";
import { getOperationalTimezone } from "@/lib/notifications/schedule";
import { fetchUruClient, fetchUruMe, fetchUruRoster, fetchUruSessionsSince, looksLikeUruKey, UruApiError, uruConn } from "./api";
import { matchPlayerByName, sessionToRows } from "./map";

/** First sync reaches back as far as the suggested weight's own load–speed line looks (OWN_LINE_WINDOW_DAYS). */
export const URU_FIRST_SYNC_DAYS = 90;
/** Later syncs re-read two days before the last sync, so a session finished late is not missed. */
const OVERLAP_DAYS = 2;

export type UruClientRow = { linkId: string; uruName: string | null; playerId: string | null; playerName: string | null; method: string; consent: boolean };
export type UruStatus = {
  connected: boolean;
  keyHint: string | null;
  coachName: string | null;
  syncEnabled: boolean;
  lastSyncAt: string | null;
  lastSyncSummary: UruSyncSummary | null;
  clients: UruClientRow[];
  /** The team's active players, for linking a URU client by hand. */
  players: { id: string; name: string }[];
};
export type UruSyncSummary = {
  at: string;
  clients: number;
  matched: number;
  unmatched: number;
  sessions: number;
  setsStored: number;
  withSpeed: number;
  consentWithdrawn: number;
  rowsRemoved: number;
  warnings: string[];
};

async function logEvent(sb: SupabaseClient, status: string, message: string, metadata: Record<string, unknown>) {
  try {
    await sb.from("integration_logs").insert({ provider: "uru", scope: "sync", status, message, metadata });
  } catch {
    // logging must never break a sync
  }
}

export function uruErrorText(err: unknown): string {
  if (err instanceof UruApiError) {
    const hint: Record<string, string> = {
      invalid_key: "the key is not valid", expired: "the key has expired", revoked: "the key was revoked",
      no_entitlement: "URU has not enabled API access for this coach account", terms: "the API terms have not been accepted on the URU coach site",
      consent: "the client has not shared with you", roster_too_large: "over 200 clients on the roster",
    };
    return `URU ${err.status}${err.code ? ` (${err.code})` : ""}: ${hint[err.code ?? ""] ?? err.message}${err.requestId ? ` · request ${err.requestId}` : ""}`;
  }
  return err instanceof Error ? err.message : String(err);
}

async function loadKey(sb: SupabaseClient, teamId: string): Promise<{ key: string; lastSyncAt: string | null; syncEnabled: boolean } | null> {
  const { data } = await sb.from("uru_settings").select("encrypted_api_key, last_sync_at, sync_enabled").eq("team_id", teamId).maybeSingle();
  if (!data) return null;
  const key = decryptValdSecret((data as { encrypted_api_key: string }).encrypted_api_key);
  return key ? { key, lastSyncAt: (data as { last_sync_at: string | null }).last_sync_at, syncEnabled: !!(data as { sync_enabled: boolean }).sync_enabled } : null;
}

/** Save a coach key after checking it against URU (/v1/me). The key is stored encrypted and never sent back. */
export async function connectUru(sb: SupabaseClient, teamId: string, apiKey: string): Promise<{ coachName: string | null; keyHint: string | null }> {
  const key = apiKey.trim();
  if (!looksLikeUruKey(key)) throw new Error("That is not a URU coach key (it starts with uru_ck_ followed by 43 characters).");
  const me = await fetchUruMe(uruConn(key));
  const now = new Date().toISOString();
  const keyHint = maskSecret(key);
  const { error } = await sb.from("uru_settings").upsert({
    team_id: teamId, encrypted_api_key: encryptValdSecret(key), key_hint: keyHint, coach_name: me.name ?? null,
    sync_enabled: true, last_test_at: now, updated_at: now,
  }, { onConflict: "team_id" });
  if (error) throw new Error(error.message);
  await logEvent(sb, "connected", "URU coach key saved", { teamId, coach: me.name ?? null });
  return { coachName: me.name ?? null, keyHint };
}

export async function disconnectUru(sb: SupabaseClient, teamId: string): Promise<void> {
  const { error } = await sb.from("uru_settings").delete().eq("team_id", teamId);
  if (error) throw new Error(error.message);
  await logEvent(sb, "disconnected", "URU key removed", { teamId });
}

export async function uruStatus(sb: SupabaseClient, teamId: string): Promise<UruStatus> {
  const [{ data: s }, { data: map }, { data: roster }] = await Promise.all([
    sb.from("uru_settings").select("key_hint, coach_name, sync_enabled, last_sync_at, last_sync_summary").eq("team_id", teamId).maybeSingle(),
    sb.from("uru_client_map").select("link_id, uru_name, micropulse_player_id, match_method, consent_active").eq("team_id", teamId).order("uru_name"),
    sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true).order("full_name"),
  ]);
  const rows = (map ?? []) as { link_id: string; uru_name: string | null; micropulse_player_id: string | null; match_method: string; consent_active: boolean }[];
  const players = ((roster ?? []) as { id: string; full_name: string | null }[]).map((p) => ({ id: p.id, name: p.full_name ?? "—" }));
  const names = new Map(players.map((p) => [p.id, p.name]));
  const st = s as { key_hint: string | null; coach_name: string | null; sync_enabled: boolean; last_sync_at: string | null; last_sync_summary: UruSyncSummary | null } | null;
  return {
    connected: !!st,
    keyHint: st?.key_hint ?? null,
    coachName: st?.coach_name ?? null,
    syncEnabled: !!st?.sync_enabled,
    lastSyncAt: st?.last_sync_at ?? null,
    lastSyncSummary: st?.last_sync_summary ?? null,
    players,
    clients: rows.map((r) => ({ linkId: r.link_id, uruName: r.uru_name, playerId: r.micropulse_player_id, playerName: r.micropulse_player_id ? names.get(r.micropulse_player_id) ?? null : null, method: r.match_method, consent: r.consent_active })),
  };
}

/** The coach links a URU client to a player (or clears the link). Only players of the same team. Sets already stored
 *  under the old link belonged to the wrong player, so they go; the next sync reads the client's 90 days again. */
export async function setUruClientPlayer(sb: SupabaseClient, teamId: string, linkId: string, playerId: string | null): Promise<void> {
  if (playerId) {
    const { data: p } = await sb.from("players").select("id").eq("id", playerId).eq("team_id", teamId).maybeSingle();
    if (!p) throw new Error("Player not found in this team");
  }
  const { data: prev } = await sb.from("uru_client_map").select("micropulse_player_id").eq("link_id", linkId).eq("team_id", teamId).maybeSingle();
  const oldPlayer = (prev as { micropulse_player_id: string | null } | null)?.micropulse_player_id ?? null;
  if (oldPlayer && oldPlayer !== playerId) {
    await sb.from("gymaware_vbt_sessions").delete().eq("player_id", oldPlayer).eq("source", "uru").eq("gymaware_athlete_id", linkId);
  }
  const { data, error } = await sb.from("uru_client_map")
    .update({ micropulse_player_id: playerId, match_method: playerId ? "manual" : "none", confidence: playerId ? 1 : 0, updated_at: new Date().toISOString() })
    .eq("link_id", linkId).eq("team_id", teamId).select("link_id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("URU client not found in this team");
}

/**
 * Sync: the complete roster first (URU's rule: a client missing from a successful roster has withdrawn sharing — stop
 * and remove their URU sets), then each matched client's finished sessions since the last sync (90 days the first
 * time), stored as one row per primary set in the shared velocity table with source "uru".
 */
export async function syncUru(sb: SupabaseClient, teamId: string): Promise<UruSyncSummary> {
  const cfg = await loadKey(sb, teamId);
  if (!cfg) throw new Error("URU is not connected for this team");
  const warnings: string[] = [];
  const nowIso = new Date().toISOString();
  const tz = getOperationalTimezone();

  const conn = uruConn(cfg.key);
  const roster = await fetchUruRoster(conn);
  if (!roster?.complete || !Array.isArray(roster.clients)) throw new Error("URU returned an incomplete roster; nothing changed");
  const onRoster = new Set(roster.clients.map((c) => c.link_id));

  const [{ data: mapRows }, { data: players }] = await Promise.all([
    sb.from("uru_client_map").select("link_id, team_id, micropulse_player_id, uru_name, consent_active").eq("team_id", teamId),
    sb.from("players").select("id, full_name").eq("team_id", teamId),
  ]);
  const known = new Map(((mapRows ?? []) as { link_id: string; micropulse_player_id: string | null; uru_name: string | null; consent_active: boolean }[]).map((r) => [r.link_id, r]));
  const team = (players ?? []) as { id: string; full_name: string | null }[];

  // Sharing withdrawn: stop and remove that client's URU sets.
  let consentWithdrawn = 0;
  let rowsRemoved = 0;
  for (const [link, r] of known) {
    if (onRoster.has(link) || !r.consent_active) continue;
    consentWithdrawn++;
    if (r.micropulse_player_id) {
      const { count } = await sb.from("gymaware_vbt_sessions").delete({ count: "exact" }).eq("player_id", r.micropulse_player_id).eq("source", "uru").eq("gymaware_athlete_id", link);
      rowsRemoved += count ?? 0;
    }
    await sb.from("uru_client_map").update({ consent_active: false, updated_at: nowIso }).eq("link_id", link).eq("team_id", teamId);
  }

  // New or unnamed clients: read the profile name once, then match by name.
  for (const c of roster.clients) {
    const prev = known.get(c.link_id);
    let uruName = prev?.uru_name ?? null;
    if (!uruName) {
      try { uruName = (await fetchUruClient(conn, c.link_id)).name ?? c.user_name ?? null; }
      catch (e) { warnings.push(`Profile ${c.user_name ?? c.link_id}: ${uruErrorText(e)}`); uruName = c.user_name ?? null; }
    }
    const playerId = prev?.micropulse_player_id ?? null;
    const m = playerId ? null : matchPlayerByName(uruName, team) ?? matchPlayerByName(c.user_name, team);
    const row = {
      link_id: c.link_id, team_id: teamId, uru_name: uruName, consent_active: true, last_seen_at: nowIso, updated_at: nowIso,
      ...(m ? { micropulse_player_id: m.playerId, match_method: m.method, confidence: m.confidence } : {}),
    };
    const { error } = await sb.from("uru_client_map").upsert(row, { onConflict: "link_id" });
    if (error) warnings.push(`Client ${uruName ?? c.link_id}: ${error.message}`);
    known.set(c.link_id, { link_id: c.link_id, micropulse_player_id: m?.playerId ?? playerId, uru_name: uruName, consent_active: true });
  }

  const first = new Date(Date.now() - URU_FIRST_SYNC_DAYS * 86400000);
  const since = cfg.lastSyncAt ? new Date(new Date(cfg.lastSyncAt).getTime() - OVERLAP_DAYS * 86400000) : first;
  let sessions = 0;
  let setsStored = 0;
  let withSpeed = 0;
  let matched = 0;
  for (const c of roster.clients) {
    const playerId = known.get(c.link_id)?.micropulse_player_id;
    if (!playerId) continue;
    matched++;
    // A client with nothing stored yet (just matched, or sharing again) gets the full first-sync window.
    const { count: stored } = await sb.from("gymaware_vbt_sessions").select("id", { count: "exact", head: true }).eq("player_id", playerId).eq("source", "uru").eq("gymaware_athlete_id", c.link_id);
    let list;
    try { list = await fetchUruSessionsSince(conn, c.link_id, stored ? since : first); }
    catch (e) { warnings.push(`Sessions ${known.get(c.link_id)?.uru_name ?? c.link_id}: ${uruErrorText(e)}`); continue; }
    const rows = list.filter((s) => s.finished !== false).flatMap((s) => sessionToRows(s, playerId, c.link_id, tz));
    sessions += list.length;
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200).map((r) => ({ ...r, synced_at: nowIso }));
      const { error } = await sb.from("gymaware_vbt_sessions").upsert(chunk, { onConflict: "player_id,session_date,gymaware_set_id" });
      if (error) warnings.push(`Store: ${error.message}`);
      else { setsStored += chunk.length; withSpeed += chunk.filter((r) => r.mean_velocity != null).length; }
    }
  }

  const summary: UruSyncSummary = {
    at: nowIso, clients: roster.clients.length, matched, unmatched: roster.clients.length - matched, sessions, setsStored, withSpeed,
    consentWithdrawn, rowsRemoved, warnings: warnings.slice(0, 20),
  };
  await sb.from("uru_settings").update({ last_sync_at: nowIso, last_sync_summary: summary, updated_at: nowIso }).eq("team_id", teamId);
  await logEvent(sb, warnings.length ? "partial" : "success", `URU sync: ${setsStored} sets from ${sessions} sessions, ${matched}/${roster.clients.length} clients matched`, { teamId, ...summary });
  return summary;
}

export async function uruEnabledTeams(sb: SupabaseClient): Promise<string[]> {
  const { data } = await sb.from("uru_settings").select("team_id").eq("sync_enabled", true);
  return ((data ?? []) as { team_id: string }[]).map((r) => r.team_id);
}
