import "server-only";

/**
 * VALD SmartSpeed sync (2026-12-06): timing-gate sprints → `player_fitness_test` (sprint_10m / sprint_30m,
 * source `vald_smartspeed`). Runs after the main VALD sync on the same "Sync VALD" button, with the team's own VALD
 * account (same client credentials, tenant and region) and the same player mapping (`integrations_vald_athlete_map`:
 * a SmartSpeed `profileId` is the VALD Hub profile the other devices use).
 *
 * External SmartSpeed API (its Swagger, read live 2026-12-06): host `prd-{region}-api-extsmartspeed.valdperformance.com`,
 * `GET /v1/test/tests-by-modified-date?TenantId=&ModifiedFromUtc=` → `{ summaries: [...] }`, oldest first; paged by
 * resending the last `modifiedDateUtc`. Each run re-reads the last LOOKBACK_DAYS and rewrites those days, so a trial
 * the coach marks invalid in VALD Hub drops out here too. What is kept and why: smartspeedPick.ts.
 */
import { getSupabaseServer } from "@/lib/supabaseServer";
import { resolveValdAccessToken } from "./auth";
import { getDefaultValdConnectionConfig, decryptValdSecret } from "./config";
import { valdRequestJson } from "./client";
import { pickSmartSpeedResults, type SmartSpeedSummary } from "./smartspeedPick";
import type { ValdConnectionConfig } from "./types";

const LOOKBACK_DAYS = 45;
const MAX_PAGES = 20;
export const SMARTSPEED_SOURCE = "vald_smartspeed";

export type SmartSpeedSyncResult = {
  status: "ok" | "skipped" | "failed";
  testsSeen: number;
  rowsWritten: number;
  rowsRemoved: number;
  impossibleDropped: number;
  unmappedProfiles: number;
  error?: string;
};

type AccountRow = {
  auth_mode: string | null;
  encrypted_client_id: string | null;
  encrypted_client_secret: string | null;
  encrypted_api_key: string | null;
  encrypted_access_token: string | null;
  token_expires_at: string | null;
  org_id: string | null;
  region: string | null;
  token_url: string | null;
  tenant_id: string | null;
  is_enabled: boolean;
};

function configFrom(row: AccountRow): ValdConnectionConfig {
  const fallback = getDefaultValdConnectionConfig();
  return {
    ...fallback,
    authMode: (row.auth_mode as ValdConnectionConfig["authMode"]) ?? fallback.authMode,
    clientId: decryptValdSecret(row.encrypted_client_id),
    clientSecret: decryptValdSecret(row.encrypted_client_secret),
    apiKey: decryptValdSecret(row.encrypted_api_key),
    accessToken: decryptValdSecret(row.encrypted_access_token),
    tokenExpiresAt: row.token_expires_at,
    orgId: row.org_id ?? fallback.orgId,
    region: (row.region as ValdConnectionConfig["region"]) ?? fallback.region,
    tokenUrl: row.token_url ?? fallback.tokenUrl,
    tenantId: row.tenant_id ?? fallback.tenantId,
  };
}

/** All SmartSpeed summaries modified since `fromIso` for the tenant. */
async function fetchSummaries(config: ValdConnectionConfig, fromIso: string): Promise<SmartSpeedSummary[]> {
  const tenantId = config.tenantId || config.orgId;
  if (!tenantId) throw new Error("VALD tenant id is missing.");
  const auth = await resolveValdAccessToken(config);
  const headers: Record<string, string> = auth.accessToken
    ? { Authorization: `Bearer ${auth.accessToken}` }
    : auth.apiKey ? { "x-api-key": auth.apiKey } : {};
  const base = `https://prd-${config.region ?? "euw"}-api-extsmartspeed.valdperformance.com`;
  const byId = new Map<string, SmartSpeedSummary & { modifiedDateUtc?: string }>();
  let cursor = fromIso;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const url = `${base}/v1/test/tests-by-modified-date?TenantId=${encodeURIComponent(tenantId)}&ModifiedFromUtc=${encodeURIComponent(cursor)}`;
    const payload = await valdRequestJson<{ summaries?: (SmartSpeedSummary & { modifiedDateUtc?: string })[] } | null>(url, { headers, timeoutMs: 30000 });
    const list = Array.isArray(payload?.summaries) ? payload.summaries : [];
    const before = byId.size;
    for (const s of list) if (s?.id) byId.set(s.id, s);
    const last = list.length ? list[list.length - 1]?.modifiedDateUtc : null;
    if (!list.length || !last || last === cursor || byId.size === before) break;
    cursor = last;
  }
  return [...byId.values()];
}

/** Sync this team's SmartSpeed sprints into the test table. Never throws (the main VALD sync must not fail on it). */
export async function syncValdSmartSpeed(teamId: string): Promise<SmartSpeedSyncResult> {
  const empty = { testsSeen: 0, rowsWritten: 0, rowsRemoved: 0, impossibleDropped: 0, unmappedProfiles: 0 };
  try {
    const sb = getSupabaseServer();
    const { data: account } = await sb
      .from("integrations_vald_accounts")
      .select("auth_mode, encrypted_client_id, encrypted_client_secret, encrypted_api_key, encrypted_access_token, token_expires_at, org_id, region, token_url, tenant_id, is_enabled")
      .eq("team_id", teamId)
      .eq("provider", "vald")
      .limit(1)
      .maybeSingle();
    if (!account || !(account as AccountRow).is_enabled) return { status: "skipped", ...empty };

    const fromIso = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();
    const summaries = await fetchSummaries(configFrom(account as AccountRow), fromIso);
    if (!summaries.length) return { status: "ok", ...empty };

    const { data: maps, error: mapErr } = await sb
      .from("integrations_vald_athlete_map")
      .select("vald_athlete_id, microplayer_id")
      .eq("team_id", teamId)
      .eq("is_active", true);
    if (mapErr) throw mapErr;
    const playerByProfile = new Map(((maps ?? []) as { vald_athlete_id: string; microplayer_id: string }[]).map((m) => [String(m.vald_athlete_id), String(m.microplayer_id)]));

    const mine = summaries.filter((s) => playerByProfile.has(s.profileId));
    const unmappedProfiles = new Set(summaries.filter((s) => !playerByProfile.has(s.profileId)).map((s) => s.profileId)).size;
    const { results, dropped, days } = pickSmartSpeedResults(mine);

    const rows = results.map((r) => ({
      player_id: playerByProfile.get(r.profileId)!,
      team_id: teamId,
      test_date: r.date,
      test_type: r.type,
      result_value: r.seconds,
      result_unit: "s",
      time_s: r.seconds,
      distance_m: r.distanceM,
      source: SMARTSPEED_SOURCE,
      split_10m_s: r.split10 ?? null,
      notes: r.note,
    }));
    if (rows.length) {
      const { error } = await sb.from("player_fitness_test").upsert(rows, { onConflict: "player_id,test_date,test_type,source" });
      if (error) throw error;
    }

    // A day that had SmartSpeed tests but no valid time of a type any more (marked invalid in VALD Hub) loses its row.
    let rowsRemoved = 0;
    for (const d of days) {
      const playerId = playerByProfile.get(d.profileId);
      if (!playerId) continue;
      for (const type of ["sprint_10m", "sprint_30m"] as const) {
        if (results.some((r) => r.profileId === d.profileId && r.date === d.date && r.type === type)) continue;
        const { count } = await sb
          .from("player_fitness_test")
          .delete({ count: "exact" })
          .eq("player_id", playerId).eq("team_id", teamId).eq("test_date", d.date).eq("test_type", type).eq("source", SMARTSPEED_SOURCE);
        rowsRemoved += count ?? 0;
      }
    }

    return { status: "ok", testsSeen: mine.length, rowsWritten: rows.length, rowsRemoved, impossibleDropped: dropped, unmappedProfiles };
  } catch (e) {
    return { status: "failed", ...empty, error: e instanceof Error ? e.message : String(e) };
  }
}
