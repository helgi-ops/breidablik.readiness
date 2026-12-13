/**
 * Loader for the spike engine: a team's last SERIES_DAYS (63) of external load → one SpikeDay series per player →
 * computePlayerSpike, plus the team summary.
 *
 * - All load sources (catapult / manual / titan / kinexon / wimu), deduped to one row per player-date with
 *   oneRowPerDate (a coach's manual correction wins over the pod).
 * - Paged past PostgREST's 1000-row cap.
 * - Match days: findTeamMatchDates (schedule events → week plan GAME → squad threshold) ∪ match_schedule fixtures.
 * - Estimated / away days from raw_payload_json (the flag only, never the blob).
 * - Metrics: PlayerLoad; high-speed = speed bands 5 + 6 (Lite: high_speed_distance); sprint = band 6 (Lite:
 *   sprint_distance); decelerations = hard decels B2-3 (Gen2), else the provider's deceleration count; explosive =
 *   explosiveFromRow (B2 + B3).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { oneRowPerDate } from "@/lib/micropulse/load/oneRowPerDate";
import { findTeamMatchDates } from "@/lib/micropulse/externalLoad/loadTargets";
import { EXPLOSIVE_DAY_COLS, explosiveFromRow } from "@/lib/micropulse/explosiveEfforts/acwr";
import { SERIES_DAYS, computePlayerSpike, type PlayerSpike, type SpikeDay } from "./index";
import { summarizeTeamSpikes, type SpikePlayer, type SpikeTeamSummary } from "./team";
import { activeRoster } from "@/lib/micropulse/coachSignals/activeRoster";

export const SPIKE_LOAD_COLS =
  "player_id, date, source, total_player_load, velocity_band5_total_distance, velocity_band6_total_distance, high_speed_distance, sprint_distance, decel_b2_3_tot_effs_gen2, decelerations, " +
  EXPLOSIVE_DAY_COLS + ", estimated:raw_payload_json->>estimated, away:raw_payload_json->>away";

const SOURCES = ["catapult", "manual", "titan", "kinexon", "wimu"];

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** One deduped DB row → the engine's day. Exported for tests. */
export function spikeDayFromRow(r: Record<string, unknown>, matchDates: Set<string>): SpikeDay {
  const date = String(r.date).slice(0, 10);
  const b5 = num(r.velocity_band5_total_distance), b6 = num(r.velocity_band6_total_distance);
  const hsr = b5 != null || b6 != null ? (b5 ?? 0) + (b6 ?? 0) : num(r.high_speed_distance);
  const sprint = b6 ?? num(r.sprint_distance);
  const decel = num(r.decel_b2_3_tot_effs_gen2) ?? num(r.decelerations);
  const ex = explosiveFromRow(r as Parameters<typeof explosiveFromRow>[0]);
  return {
    date,
    isMatch: matchDates.has(date),
    estimated: String(r.estimated) === "true" || String(r.away) === "true",
    values: { player_load: num(r.total_player_load), hsr, sprint, decel, explosive: ex?.value ?? null },
  };
}

async function loadRows(sb: SupabaseClient, playerIds: string[], from: string, to: string) {
  const out: Array<Record<string, unknown>> = [];
  for (let off = 0; off < 50_000; off += 1000) {
    const { data, error } = await sb
      .from("player_external_load_daily")
      .select(SPIKE_LOAD_COLS)
      .in("player_id", playerIds)
      .in("source", SOURCES)
      .gte("date", from)
      .lte("date", to)
      .order("player_id")
      .order("date")
      .range(off, off + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as unknown as Array<Record<string, unknown>>));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

export type TeamSpikeResult = { date: string; players: SpikePlayer[]; summary: SpikeTeamSummary };

/** Spike verdicts for a team's active players on `date` (optionally only `playerIds`, e.g. the player drawer). */
export async function loadTeamSpikes(sb: SupabaseClient, teamId: string, date: string, opts: { playerIds?: string[] } = {}): Promise<TeamSpikeResult> {
  const from = addDays(date, -(SERIES_DAYS - 1));
  // The whole team's roster is shared within the signals job (activeRoster); a drawer asking for a few players reads just those.
  const { data: roster, error } = opts.playerIds?.length
    ? await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true).in("id", opts.playerIds)
    : await activeRoster(sb, teamId);
  if (error) throw new Error(error.message);
  const players = (roster ?? []) as Array<{ id: string; full_name: string | null }>;
  if (!players.length) return { date, players: [], summary: summarizeTeamSpikes([]) };

  const [rows, detected, fixtures] = await Promise.all([
    loadRows(sb, players.map((p) => p.id), from, date),
    findTeamMatchDates({ teamId, fromDate: from, toDate: date }).catch(() => [] as string[]),
    sb.from("match_schedule").select("match_date").eq("team_id", teamId).gte("match_date", from).lte("match_date", date),
  ]);
  const matchDates = new Set<string>([
    ...detected,
    ...((fixtures.data ?? []) as Array<{ match_date: string | null }>).map((f) => String(f.match_date ?? "").slice(0, 10)).filter(Boolean),
  ]);

  const byPlayer = new Map<string, Array<Record<string, unknown> & { date: string; source: string | null }>>();
  for (const r of rows) {
    const id = String(r.player_id);
    if (!byPlayer.has(id)) byPlayer.set(id, []);
    byPlayer.get(id)!.push({ ...r, date: String(r.date).slice(0, 10), source: r.source == null ? null : String(r.source) });
  }

  const out: SpikePlayer[] = [];
  for (const p of players) {
    const days = oneRowPerDate(byPlayer.get(p.id) ?? []).map((r) => spikeDayFromRow(r, matchDates));
    if (!days.length) continue;
    const spike: PlayerSpike = computePlayerSpike(days, date);
    out.push({ playerId: p.id, name: (p.full_name ?? "—").trim(), spike });
  }
  return { date, players: out, summary: summarizeTeamSpikes(out) };
}
