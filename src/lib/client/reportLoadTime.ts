"use client";

import { getSupabaseClient } from "@/lib/supabaseClient";
import { loadTimeMs, type LoadTimeSurface } from "@/lib/analytics/loadTime";

/**
 * Page-load timing (2 Dec 2026, speed pass): how long from opening the app until the main view has its data,
 * measured on the coach's / player's own device. Sent once per document as a `load_time` usage event
 * ({ surface, ms, ok, pwa } in usage_events.meta). Usage and adoption numbers read only `page_view`, so these
 * rows don't count as visits.
 *
 * Only a FULL page load is measured (performance.now() counts from navigation start): when the surface is
 * reached by an in-app link, the navigation entry's path differs and nothing is sent.
 */
const sent = new Set<string>();

export function reportLoadTime(surface: LoadTimeSurface, ok: boolean): void {
  if (typeof window === "undefined" || sent.has(surface)) return;
  sent.add(surface);
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const navPath = nav?.name ? new URL(nav.name).pathname : null;
    const ms = loadTimeMs(window.location.pathname, navPath, performance.now());
    if (ms == null) return;
    const pwa = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
    void (async () => {
      const { data } = await getSupabaseClient().auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ path: window.location.pathname, event_type: "load_time", meta: { surface, ms, ok, pwa } }),
        keepalive: true,
      });
    })().catch(() => {});
  } catch {
    /* measurement must never affect the page */
  }
}
