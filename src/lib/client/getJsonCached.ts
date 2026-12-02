/**
 * In-flight GET de-duplication for coach cards.
 *
 * Several per-player cards on the Power Curve page fetch the SAME endpoint on mount — e.g.
 * PhysicalStoryCard re-requests role-demand-fit / peak-period / season-trends / movement-style that
 * its sibling cards already fetch (season-trends was hit 3×). They all mount in the same tick, so a
 * shared in-flight promise keyed by URL collapses those concurrent duplicates into ONE request.
 *
 * By default in-flight ONLY — the entry is dropped as soon as the request settles, so a later (re)load
 * always re-fetches fresh. Session-stable auth token, so the URL alone is the key.
 *
 * `ttlMs` (opt-in) also keeps a SUCCESSFUL response for that long, for endpoints that several parts of
 * one page load ask at slightly different moments (coach Today, 2 Dec 2026: /api/coach/adoption 6×,
 * team/breaks 2×, unfamiliar-load 12×). Errors are never kept. A team switch reloads the page, which
 * empties this; a write calls invalidateJsonCached(prefix) so the next read is fresh.
 */

// fetch().json() is inherently `any` and every caller treats the body loosely (and casts to its own
// Resp type). Keep a single intentional `any` at this boundary so call sites don't each need a cast.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonResult = { ok: boolean; status: number; json: any };

const inflight = new Map<string, Promise<JsonResult>>();
const recent = new Map<string, { at: number; res: JsonResult }>();

export function getJsonCached(
  url: string,
  token: string | null | undefined,
  opts?: { ttlMs?: number },
): Promise<JsonResult> {
  const ttl = opts?.ttlMs ?? 0;
  if (ttl > 0) {
    const hit = recent.get(url);
    if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.res);
  }
  const existing = inflight.get(url);
  if (existing) return existing;

  // Bookkeeping happens inside the promise, so it is done before any caller's `await` resumes.
  const self: { p?: Promise<JsonResult> } = {};
  const p: Promise<JsonResult> = (async () => {
    try {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token ?? ""}` }, cache: "no-store" });
      let json: unknown = null;
      try { json = r.ok ? await r.json() : null; } catch { json = null; }
      const res = { ok: r.ok, status: r.status, json };
      if (ttl > 0 && res.ok && inflight.get(url) === self.p) recent.set(url, { at: Date.now(), res });
      return res;
    } finally {
      if (inflight.get(url) === self.p) inflight.delete(url);
    }
  })();

  self.p = p;
  inflight.set(url, p);
  return p;
}

/** Drop kept and in-flight responses whose URL starts with `prefix` (call after a write to that endpoint). */
export function invalidateJsonCached(prefix: string): void {
  for (const k of [...recent.keys()]) if (k.startsWith(prefix)) recent.delete(k);
  for (const k of [...inflight.keys()]) if (k.startsWith(prefix)) inflight.delete(k);
}
