/**
 * Reads what the explanation of a drill (why.ts) needs beside the drill itself: the team's other games on about the
 * same space and, for a session, the same drills' earlier runs. The team's own library and its own rows only. Shared by
 * the Drill intensity page (one drill) and the Post-Training report (every drill of a session).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import type { IntensityLib, IntensityRow } from "./index";
import { DRILL_COLS, ROW_COLS } from "./loader";
import { withPeriodMinutes } from "./movement";
import { transferAreasOf } from "@/lib/micropulse/pitchSession/ssgPitch";
import { inSpace, type WhyDrill } from "./why";

const ID_CHUNK = 50;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** The team's other games within SAME_SPACE_PCT of any of these drills' m² per player (runs or not). */
export async function loadSpaceGames(sb: SupabaseClient, teamId: string, drills: ReadonlyArray<WhyDrill>): Promise<IntensityLib[]> {
  if (!drills.some((d) => d.areaPerPlayer && ["ssg", "possession"].includes(d.category ?? ""))) return [];
  const games = await fetchAllPages<IntensityLib>((f, t) =>
    sb.from("drill_library").select(DRILL_COLS)
      .eq("team_id", teamId).in("category", ["ssg", "possession"]).gt("area_per_player_m2", 0)
      .is("deleted_at", null).order("id", { ascending: true }).range(f, t) as unknown as Page<IntensityLib>,
  );
  return games.filter((g) => drills.some((d) => inSpace(d, { id: g.id, category: g.category ?? null, areaPerPlayer: Number(g.area_per_player_m2), transferAreas: transferAreasOf(g.transfer_areas) })));
}

/** The team's period rows tied to these drills, newest first; `from` / `to` bound the days (both included). */
export async function loadRunsOf(sb: SupabaseClient, teamId: string, drillIds: ReadonlyArray<string>, days: { from?: string; to?: string } = {}): Promise<IntensityRow[]> {
  const out: IntensityRow[] = [];
  for (let i = 0; i < drillIds.length; i += ID_CHUNK) {
    out.push(...withPeriodMinutes(await fetchAllPages<IntensityRow>((f, t) => {
      let q = sb.from("player_drill_load").select(ROW_COLS).eq("team_id", teamId).in("drill_id", drillIds.slice(i, i + ID_CHUNK));
      if (days.from) q = q.gte("session_date", days.from);
      if (days.to) q = q.lte("session_date", days.to);
      return q.order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
        .order("source").range(f, t) as unknown as Page<IntensityRow>;
    })));
  }
  return out;
}
