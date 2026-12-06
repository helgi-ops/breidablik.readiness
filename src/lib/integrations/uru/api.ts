import "server-only";

import type { UruSession } from "./map";

/**
 * URU's private, read-only coach API (https://coach.uru.zone/api). Auth: `Authorization: Bearer uru_ck_…` (a coach
 * key made on the coach site under Settings → API, after URU enables API access). Limits: 60 requests/min per key,
 * 120/min per coach, two reads at a time — so calls go one at a time with a ~1 s gap. 429: wait Retry-After; 503:
 * retry at most three times after 2, 4 and 8 s.
 */
export const URU_API_BASE = process.env.URU_API_BASE || "https://cbszqnywtnaeiphmnbyp.supabase.co/functions/v1/coach-api";
const GAP_MS = 1050;

export class UruApiError extends Error {
  constructor(public status: number, public code: string | null, message: string, public requestId: string | null = null) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One team's connection for one sync: its key and the time of its last call (for the ~1 s gap). Made per request,
 *  so nothing is shared between teams. */
export type UruConn = { key: string; lastCall: number };
export const uruConn = (key: string): UruConn => ({ key: key.trim(), lastCall: 0 });

export function looksLikeUruKey(key: string): boolean {
  return /^uru_ck_[A-Za-z0-9_-]{43}$/.test(key.trim());
}

export async function uruGet<T>(conn: UruConn, path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(`${URU_API_BASE}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  let unavailable = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const wait = conn.lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    conn.lastCall = Date.now();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${conn.key}`, Accept: "application/json" }, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    const requestId = res.headers.get("x-request-id");
    if (res.status === 429) {
      const ra = Number(res.headers.get("retry-after"));
      await sleep((Number.isFinite(ra) && ra > 0 ? ra : 2) * 1000);
      continue;
    }
    if (res.status === 503 && unavailable < 3) {
      await sleep(2000 * 2 ** unavailable);
      unavailable++;
      continue;
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new UruApiError(res.status, body?.error?.code ?? null, body?.error?.message ?? `URU ${res.status}`, requestId);
  }
  throw new UruApiError(429, "rate_limit", "URU kept answering 429");
}

export type UruCoach = { id: string; name: string | null; key_prefix: string };
export type UruRosterClient = { link_id: string; user_name: string | null; accepted_at: string | null; last_session_at: string | null };
export type UruRoster = { clients: UruRosterClient[]; complete: boolean; as_of: string };
export type UruClient = { name: string | null; status: string; requested_at: string; accepted_at: string | null; active_program_name: string | null };

export const fetchUruMe = (c: UruConn) => uruGet<UruCoach>(c, "/v1/me");
export const fetchUruRoster = (c: UruConn) => uruGet<UruRoster>(c, "/v1/clients");
export const fetchUruClient = (c: UruConn, link: string) => uruGet<UruClient>(c, `/v1/clients/${encodeURIComponent(link)}`);

/** Sessions newest first, page by page (cursor = the last row's created_at + id), until a session is older than
 *  `since` or a page is empty. */
export async function fetchUruSessionsSince(conn: UruConn, link: string, since: Date): Promise<UruSession[]> {
  const out: UruSession[] = [];
  let before: string | undefined;
  let beforeId: number | undefined;
  for (let page = 0; page < 50; page++) {
    const rows = await uruGet<UruSession[]>(conn, `/v1/clients/${encodeURIComponent(link)}/sessions`, { limit: 100, before, before_id: beforeId });
    if (!Array.isArray(rows) || rows.length === 0) break;
    let older = false;
    for (const s of rows) {
      const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(s.created_at) ? s.created_at : `${s.created_at}Z`;
      if (new Date(iso) < since) { older = true; break; }
      out.push(s);
    }
    if (older || rows.length < 100) break;
    const last = rows[rows.length - 1];
    before = /[zZ]|[+-]\d\d:?\d\d$/.test(last.created_at) ? last.created_at : `${last.created_at}Z`;
    beforeId = last.id;
  }
  return out;
}
