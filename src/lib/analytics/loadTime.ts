/** Pure helpers for the `load_time` usage event (see src/lib/client/reportLoadTime.ts). */

export const LOAD_TIME_SURFACES = ["coach_today", "player_today"] as const;
export type LoadTimeSurface = (typeof LOAD_TIME_SURFACES)[number];

/** ms since navigation start, or null when this was not a full load of `pathname` or the value is unusable. */
export function loadTimeMs(pathname: string, navigationPath: string | null, nowMs: number): number | null {
  if (!navigationPath || navigationPath !== pathname) return null;
  if (!Number.isFinite(nowMs) || nowMs < 0 || nowMs > 600_000) return null;
  return Math.round(nowMs);
}

/** Server side: keep only the known fields, so the event can't be used to store arbitrary data. */
export function sanitizeLoadTimeMeta(meta: unknown): { surface: LoadTimeSurface; ms: number; ok: boolean; pwa: boolean } | null {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  const surface = LOAD_TIME_SURFACES.find((s) => s === m.surface);
  const ms = typeof m.ms === "number" && Number.isFinite(m.ms) ? Math.round(m.ms) : NaN;
  if (!surface || !(ms >= 0 && ms <= 600_000)) return null;
  return { surface, ms, ok: m.ok !== false, pwa: m.pwa === true };
}
