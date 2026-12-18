/**
 * Reads one session's drills for the Post-Training report: the team's per-player Catapult period rows
 * (player_drill_load), the drills they are tied to, the built session's plan (same pick as the actuals sync:
 * published first, else the most recently updated) and the players. Every query is scoped to the coach's team.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import type { SessionEnough } from "@/lib/micropulse/sessionEnough";
import { estimateHrMax } from "@/lib/micropulse/hrLoad";
import { ageFromDob, resolveHrMax, HRMAX_PEAK_WINDOW_DAYS } from "@/lib/micropulse/hrLoad/loadForTeam";
import type { PlayerHrMax } from "./hr";
import { loadMatchRates } from "@/lib/micropulse/drillIntensity/loader";
import { indexMatchRates } from "@/lib/micropulse/drillIntensity/stimulus";
import { loadRunsOf, loadSpaceGames } from "@/lib/micropulse/drillIntensity/whyLoader";
import { attachStimulus } from "./stimulus";
import { attachWhy, whyDrillOfLib, type WhyHistory } from "./why";
import { buildDrillReport, type DrillLoadRow, type DrillReport, type LibDrill, type PlanItem, type ReportPlayer } from "./index";
import { withPeriodMinutes } from "@/lib/micropulse/drillIntensity/movement";

export const ROW_COLS = "player_id, period_norm, period_name, period_order, drill_id, drill_code, bout_no, matched_by, duration_min, player_load, player_load_per_min, distance_m, vel_b5, vel_b6, max_velocity, ima_accel, ima_decel, ima_cod_total, ima_accel_low, ima_accel_med, ima_accel_high, ima_decel_low, ima_decel_med, ima_decel_high, ima_cod_low, ima_cod_med, high_ima, long_runs, explosive_efforts, explosive_efforts_b2, fmp_running_high_s, fmp_dynamic_high_s, avg_heart_rate, max_heart_rate, pct_avg_heart_rate, hr_zone_1_time_s, hr_zone_2_time_s, hr_zone_3_time_s, hr_zone_4_time_s, hr_zone_5_time_s, hr_zone_6_time_s, hr_zone_7_time_s, hr_zone_8_time_s";
const DAY_HR_COLS = "player_id, date, avg_heart_rate, max_heart_rate, pct_avg_heart_rate, hr_zone_1_time_s, hr_zone_2_time_s, hr_zone_3_time_s, hr_zone_4_time_s, hr_zone_5_time_s, hr_zone_6_time_s, hr_zone_7_time_s, hr_zone_8_time_s";
const DRILL_COLS = "id, drill_name, drill_code, category, stimulus_type, drill_format, player_load, duration_min, rest_between_reps_s, field_length_m, field_width_m, outfield_players, neutrals, total_players, area_per_player_m2, transfer_areas";

/** How far back the drills' earlier runs and the games on the same space are read. */
const HISTORY_DAYS = 365;

/** The session's drills before this day, and the team's games on about the same space up to it. */
async function loadHistory(sb: SupabaseClient, teamId: string, date: string, ran: LibDrill[]): Promise<WhyHistory> {
  if (!ran.length) return { games: [], rows: [] };
  const games = await loadSpaceGames(sb, teamId, ran.map(whyDrillOfLib));
  const from = new Date(`${date}T00:00:00Z`); from.setUTCDate(from.getUTCDate() - HISTORY_DAYS);
  const ids = [...new Set([...ran.map((d) => d.id), ...games.map((d) => d.id)])];
  return { games, rows: await loadRunsOf(sb, teamId, ids, { from: from.toISOString().slice(0, 10), to: date }) };
}

export async function loadDrillReport(sb: SupabaseClient, teamId: string, date: string, enough?: SessionEnough | null): Promise<DrillReport> {
  // Core / Lite periods come without a duration: minutes from Player Load ÷ its per-minute rate (movement.ts).
  const rows = withPeriodMinutes(await fetchAllPages<DrillLoadRow>((from, to) =>
    sb.from("player_drill_load").select(ROW_COLS)
      .eq("team_id", teamId).eq("session_date", date)
      .order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
      .order("session_date").order("source").range(from, to) as unknown as PromiseLike<{ data: DrillLoadRow[] | null; error: { message: string } | null }>,
  ));

  const { data: sessions } = await sb
    .from("saved_sessions")
    .select("id, items")
    .eq("team_id", teamId)
    .eq("session_date", date)
    .is("deleted_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(1);
  const items = ((sessions?.[0] as { items?: unknown } | undefined)?.items ?? null) as Array<Record<string, unknown>> | null;
  const plan: PlanItem[] | null = items
    ? items.filter((it) => typeof it.drill_id === "string" && it.drill_id).map((it) => ({
        drill_id: String(it.drill_id), drill_name: String(it.drill_name ?? ""), sets: Number(it.sets) > 0 ? Number(it.sets) : 1,
        actual_spec: (it.actual_spec ?? null) as PlanItem["actual_spec"],
      }))
    : null;

  const drillIds = [...new Set([...rows.map((r) => r.drill_id), ...(plan ?? []).map((p) => p.drill_id)].filter((x): x is string => !!x))];
  let drills: LibDrill[] = [];
  if (drillIds.length) {
    const { data } = await sb.from("drill_library").select(DRILL_COLS).in("id", drillIds);
    drills = (data ?? []) as LibDrill[];
  }

  const playerIds = [...new Set(rows.map((r) => r.player_id))];
  let players: ReportPlayer[] = [];
  const hrMax = new Map<string, PlayerHrMax>();
  let dayRows: Array<Record<string, unknown> & { player_id: string }> = [];
  const { data: team } = await sb.from("teams").select("sport, gender").eq("id", teamId).maybeSingle();
  if (playerIds.length) {
    // The session's own day rows (heart rate) + each player's highest beat over the year up to the session, for the
    // HRmax ladder (coach-set > highest seen > age estimate) — the same ladder and window as Heart Rate Intelligence.
    const from = new Date(`${date}T00:00:00Z`); from.setUTCDate(from.getUTCDate() - HRMAX_PEAK_WINDOW_DAYS);
    const [{ data: pl }, peakRows, dayHr] = await Promise.all([
      // Ids come from the team's own rows; a player who has since moved team still has a name here.
      sb.from("players").select("id, full_name, position, hr_max, date_of_birth").in("id", playerIds),
      fetchAllPages<{ player_id: string; max_heart_rate: number | null }>((f, t) =>
        sb.from("player_external_load_daily").select("player_id, date, max_heart_rate")
          .eq("team_id", teamId).in("player_id", playerIds)
          .gte("date", from.toISOString().slice(0, 10)).lte("date", date)
          .not("max_heart_rate", "is", null)
          .order("date", { ascending: true }).order("player_id", { ascending: true })
          .order("source").range(f, t) as unknown as PromiseLike<{ data: Array<{ player_id: string; max_heart_rate: number | null }> | null; error: { message: string } | null }>,
      ).catch(() => [] as Array<{ player_id: string; max_heart_rate: number | null }>),
      sb.from("player_external_load_daily").select(DAY_HR_COLS).eq("team_id", teamId).in("player_id", playerIds).eq("date", date),
    ]);
    const plRows = (pl ?? []) as Array<{ id: string; full_name: string | null; position: string | null; hr_max: number | null; date_of_birth: string | null }>;
    players = plRows.map((p) => ({ id: p.id, name: p.full_name ?? "", position: p.position }));
    const peak = new Map<string, number>();
    for (const r of peakRows) { const m = Number(r.max_heart_rate); if (r.max_heart_rate != null && Number.isFinite(m)) peak.set(r.player_id, Math.max(peak.get(r.player_id) ?? 0, m)); }
    const sex = ((team as { gender?: string | null } | null)?.gender ?? null) as "M" | "F" | null;
    for (const p of plRows) {
      const set = p.hr_max != null && Number.isFinite(Number(p.hr_max)) ? Number(p.hr_max) : null;
      hrMax.set(p.id, resolveHrMax(set, peak.get(p.id) ?? null, estimateHrMax(ageFromDob(p.date_of_birth), sex)));
    }
    dayRows = ((dayHr.data ?? []) as Array<Record<string, unknown> & { player_id: string }>);
  }

  const judged = enough && enough.state === "ok" ? enough.team.filter((t) => t.focus).map((t) => t.key) : [];
  const report = buildDrillReport({ sessionDate: date, rows, drills, plan, players, judged, sport: (team as { sport?: string | null } | null)?.sport ?? null, hrMax, dayRows });
  // Drill type per drill and set, against the players' own match level (best-effort: the report stands without it).
  if (report.state === "ok" && rows.length) {
    try {
      const tied = new Set(rows.map((r) => r.drill_id));
      const ran = drills.filter((d) => tied.has(d.id) && d.category !== "warmup");
      const history = await loadHistory(sb, teamId, date, ran).catch((): WhyHistory => ({ games: [], rows: [] }));
      const first = history.rows.reduce((a, r) => (r.session_date < a ? r.session_date : a), date);
      const rates = await loadMatchRates(sb, teamId, first);
      const idx = indexMatchRates(rates);
      attachStimulus(report, rows, drills, idx);
      // Why each one played as it did — beside the type, never needed for it.
      try { attachWhy(report, rows, drills, idx, rates, history); } catch { /* shown without the explanation */ }
    } catch { /* shown without the type */ }
  }
  return report;
}
