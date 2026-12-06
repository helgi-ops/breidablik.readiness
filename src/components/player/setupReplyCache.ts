/**
 * One short-lived client cache for the two reads the "Set up your training" surfaces share (2026-12-06):
 * `GET /api/player/strength-picks` and `GET /api/player/goal-plan`.
 *
 * Before, the Today card read both, the guided flow read both again when it opened, the goal step read the goal a
 * third time and the leg step the picks a third time: four to six slow requests in a row before the player saw a
 * choice. Now the first read is kept (5 minutes) and every later surface uses it; a request already on its way is
 * shared, not sent twice. Every write updates or drops the entry, so what the player just changed is never stale.
 * In memory only (one page load), the player's own token, nothing stored on the device.
 */

import { getSupabaseClient } from "@/lib/supabaseClient";

export const PICKS_URL = "/api/player/strength-picks";
export const GOAL_URL = "/api/player/goal-plan";

export type CachedReply = { ok: boolean; status: number; j: Record<string, unknown> };

const TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; p: Promise<CachedReply> }>();

async function fetchReply(url: string): Promise<CachedReply> {
  const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
  const res = await fetch(url, { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } });
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, j };
}

/** The cached reply, or one read (shared with any read already on its way). A failed read is not kept. */
export function getSetupReply(url: string, { fresh = false }: { fresh?: boolean } = {}): Promise<CachedReply> {
  const hit = cache.get(url);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.p;
  const p = fetchReply(url).then((r) => {
    if (!r.ok) cache.delete(url);
    return r;
  }, (e) => {
    cache.delete(url);
    throw e;
  });
  cache.set(url, { at: Date.now(), p });
  return p;
}

/** The JSON of a good reply, or null (the old `getJson` shape the card and the flow use). */
export async function getSetupJson(url: string): Promise<Record<string, unknown> | null> {
  const r = await getSetupReply(url);
  return r.ok ? r.j : null;
}

/** A write's reply is the new state (the picks PUT returns it): keep it. */
export function primeSetupReply(url: string, j: Record<string, unknown>) {
  cache.set(url, { at: Date.now(), p: Promise.resolve({ ok: true, status: 200, j }) });
}

/** After a write whose reply is not the full state (goal start / withdraw): the next read goes to the server. */
export function dropSetupReply(url: string) {
  cache.delete(url);
}
