import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Does this team run velocity-based training? Team-level flag from `gymaware_settings` (sync_enabled) or, since
 * 2026-12-06, `uru_settings` (URU sets land in the same `gymaware_vbt_sessions` table, source "uru").
 *
 * Used to gate the non-VBT strength loop (log sets → e1RM → working kg + RPE autoregulation): that
 * loop is the objective-load path for teams WITHOUT VBT; where VBT is enabled the velocity read is the
 * objective source, so the log/e1RM surfaces hide. Adds NO new tier source.
 */
export async function teamHasVbt(sb: SupabaseClient, teamId: string | null | undefined): Promise<boolean> {
  return (await teamVbtReference(sb, teamId)) != null;
}

/** The team's VBT reference exercise when it measures bar speed (GymAware's setting, else the trap bar for a URU-only
 *  team), or null when it does not. */
export async function teamVbtReference(sb: SupabaseClient, teamId: string | null | undefined): Promise<string | null> {
  if (!teamId) return null;
  const [{ data: ga }, { data: uru }] = await Promise.all([
    sb.from("gymaware_settings").select("reference_exercise").eq("team_id", teamId).eq("sync_enabled", true).maybeSingle(),
    sb.from("uru_settings").select("team_id").eq("team_id", teamId).eq("sync_enabled", true).maybeSingle(),
  ]);
  if (ga) return (ga as { reference_exercise?: string | null }).reference_exercise || "Trap Bar Deadlift";
  return uru ? "Trap Bar Deadlift" : null;
}
