"use client";

/**
 * Old WHOOP-only integrations page. It read `athlete_integrations` (via the old /api/integrations/whoop/status, removed), a table that
 * does not exist in the database, so it always said "Not connected" even when a player's WHOOP synced every morning.
 * Live connections are in `wearable_connections` (the /api/wearables/* stack).
 *
 * Now it only sends people to the right place (2026-12-07):
 * - a player → /player/settings/integrations (connect / sync / disconnect their own watch);
 * - a coach, staff or admin → /coach/integrations/wearables (who on the team is connected and delivering);
 * - not signed in → login, then back here.
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabaseClient";

const STAFF_ROLES = new Set(["COACH", "STAFF", "ADMIN"]);

export default function IntegrationsSettingsRedirect() {
  const router = useRouter();

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const sb = getSupabaseClient();
      const { data: { session } } = await sb.auth.getSession();
      if (!alive) return;
      if (!session?.user?.id) {
        router.replace("/login?next=/settings/integrations");
        return;
      }
      const { data } = await sb.from("profiles").select("role, player_id").eq("id", session.user.id).maybeSingle();
      if (!alive) return;
      const prof = data as { role?: string | null; player_id?: string | null } | null;
      const staff = STAFF_ROLES.has(String(prof?.role ?? "").toUpperCase());
      router.replace(!staff && prof?.player_id ? "/player/settings/integrations" : "/coach/integrations/wearables");
    })();
    return () => { alive = false; };
  }, [router]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500 shadow-sm">Opening integrations…</div>
    </main>
  );
}
