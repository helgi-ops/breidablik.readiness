import type { SupabaseClient } from "@supabase/supabase-js";
import { runMemo } from "@/lib/micropulse/runCache";

/** The columns any signal loader needs from the active roster (a superset; each loader reads its own). */
export type ActiveRosterRow = {
  id: string;
  full_name: string | null;
  position: string | null;
  sport: string | null;
  dominant_foot: string | null;
  hr_max: number | null;
  date_of_birth: string | null;
};

/**
 * A team's active players. Inside the signals job (`withRunCache`) the roster is read once and shared by
 * every loader — before, each of ~18 loaders read it on its own. Outside a run it is a plain read.
 * Same shape as a Supabase response so callers keep `const { data } = await …`.
 */
export function activeRoster(sb: SupabaseClient, teamId: string): Promise<{ data: ActiveRosterRow[] | null; error: { message: string } | null }> {
  return runMemo(`activeRoster:${teamId}`, async () => {
    const { data, error } = await sb.from("players")
      .select("id, full_name, position, sport, dominant_foot, hr_max, date_of_birth")
      .eq("team_id", teamId).eq("is_active", true);
    return { data: (data ?? null) as ActiveRosterRow[] | null, error: error ? { message: error.message } : null };
  });
}
