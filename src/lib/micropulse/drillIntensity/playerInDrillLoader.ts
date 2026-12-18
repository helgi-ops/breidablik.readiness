import "server-only";

/**
 * The player in the drill (roadmap 2027 item 8), server read: the same team rows and drills the drill-against-drill
 * table reads (player_drill_load, the team's own; goalkeepers out), plus each player's match level and position.
 * Read only; the engine (playerInDrill.ts) judges.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { positionGroup } from "@/lib/micropulse/periodization";
import { DRILL_COLS, ROW_COLS, loadMatchRates } from "./loader";
import { withPeriodMinutes } from "./movement";
import { buildPlayerInDrill, type Bi, type PidRead } from "./playerInDrill";
import type { IntensityLib, IntensityRow } from "./index";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
const ID_CHUNK = 100;

export async function loadPlayerInDrill(sb: SupabaseClient, teamId: string): Promise<PidRead> {
  const [all, roster] = await Promise.all([
    fetchAllPages<IntensityRow>((f, t) =>
      sb.from("player_drill_load").select(ROW_COLS)
        .eq("team_id", teamId).not("drill_id", "is", null)
        .order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
        .order("source").range(f, t) as unknown as Page<IntensityRow>),
    sb.from("players").select("id, full_name, position, is_active").eq("team_id", teamId),
  ]);
  if (roster.error) throw new Error(roster.error.message);
  const names: Record<string, string> = {};
  const positions: Record<string, Bi | null> = {};
  const keepers = new Set<string>();
  for (const p of (roster.data ?? []) as Array<{ id: string; full_name: string | null; position: string | null; is_active: boolean | null }>) {
    const g = positionGroup(p.position);
    if (g.key === 0) keepers.add(p.id);
    // Only the active squad is read (a player who has left is not in the advice); his runs still count for the others.
    if (p.is_active === false) continue;
    names[p.id] = p.full_name ?? "—";
    positions[p.id] = g.key >= 1 && g.key <= 3 ? g.label : null;
  }
  const rows = withPeriodMinutes(all.filter((r) => !keepers.has(r.player_id)));
  const ids = [...new Set(rows.map((r) => r.drill_id).filter((x): x is string => !!x))];
  const drills: IntensityLib[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data } = await sb.from("drill_library").select(DRILL_COLS).in("id", ids.slice(i, i + ID_CHUNK)).is("deleted_at", null);
    drills.push(...((data ?? []) as IntensityLib[]));
  }
  const first = rows.length ? rows[rows.length - 1].session_date : null;
  const rates = first ? await loadMatchRates(sb, teamId, first) : [];
  return buildPlayerInDrill({ drills, rows, rates, names, positions });
}
