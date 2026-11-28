import "server-only";

/**
 * Loader for the Load Intelligence "Movement profile" page (sb + teamId + date).
 *  - Gate: football + Vector Pro (Catapult tier "full") — only they carry the Football Movement Profile.
 *  - Match reference: the SAME near-full match pools and per-band fallback as the "Did we do enough?" card
 *    (loadMatchPools / fmpRefFor in sessionEnough/loader), as of the chosen day.
 *  - Rows: the chosen week up to the day + the PRIOR_WEEKS before it (the team's own comparison), and the last
 *    MD_LOOKBACK_DAYS for the per-MD table.
 * READ-ONLY / descriptive — never the readiness colour, never judged.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getCatapultDataTier } from "@/lib/micropulse/catapultTier";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";
import { fetchRows, fmpMedOf, fmpRefFor, loadMatchPools } from "@/lib/micropulse/sessionEnough/loader";
import { durationMin, fmpOf } from "@/lib/micropulse/sessionEnough/dayRows";
import { addDays, buildMovementPage, emptyMovementPage, MD_LOOKBACK_DAYS, mondayOf, PRIOR_WEEKS, type MovementPage, type MpPlayerRef, type MpRow } from "./index";

const today = () => new Date().toISOString().slice(0, 10);

async function edgeDate(sb: SupabaseClient, teamId: string, op: "lt" | "gt" | "lte", date: string): Promise<string | null> {
  let q = sb.from("player_external_load_daily").select("date").eq("team_id", teamId).gt("fmp_total_duration_s", 0);
  q = op === "lt" ? q.lt("date", date) : op === "gt" ? q.gt("date", date).lte("date", today()) : q.lte("date", date);
  const { data } = await q.order("date", { ascending: op === "gt" }).limit(1);
  return ((data ?? []) as Array<{ date: string }>)[0]?.date ?? null;
}

export async function loadMovementProfile(sb: SupabaseClient, teamId: string, requested: string | null): Promise<MovementPage> {
  const [sport, tier] = await Promise.all([resolveTeamSport(sb, teamId), getCatapultDataTier(sb, teamId)]);
  if (sport !== "football" || tier !== "full") return emptyMovementPage("not_available");

  const latest = await edgeDate(sb, teamId, "lte", today());
  const date = requested ?? latest;
  if (!date) return emptyMovementPage("no_data", { nav: { prev: null, next: null, latest } });

  const { data: roster } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true);
  const players = (roster ?? []) as Array<{ id: string; full_name: string | null }>;
  const playerIds = players.map((p) => p.id);
  const [prev, next] = await Promise.all([edgeDate(sb, teamId, "lt", date), edgeDate(sb, teamId, "gt", date)]);
  const nav = { prev, next, latest };
  if (!playerIds.length) return emptyMovementPage("no_data", { date, nav });

  const weekStart = mondayOf(date);
  const [pools, rows] = await Promise.all([
    loadMatchPools(sb, teamId, playerIds, date),
    // The prior weeks for the week comparison, and the MD table's window (the longer of the two).
    fetchRows(sb, playerIds, { from: [addDays(weekStart, -7 * PRIOR_WEEKS), addDays(date, -MD_LOOKBACK_DAYS)].sort()[0], to: date }),
  ]);
  const teamFmpRef = fmpMedOf(pools.teamPool);
  const refs: MpPlayerRef[] = players.map((p) => {
    const r = fmpRefFor(pools.ownSel.get(p.id), teamFmpRef);
    return { playerId: p.id, name: (p.full_name ?? "—").trim(), matchRef: r.ref, refSource: r.source };
  });
  const mpRows: MpRow[] = rows.map((r) => ({ playerId: r.player_id, date: r.date, fmp: fmpOf(r), durationMin: durationMin(r) }));

  return buildMovementPage({ date, players: refs, rows: mpRows, matchDates: pools.allMatches }, nav);
}
