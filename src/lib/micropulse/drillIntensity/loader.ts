/**
 * Reads every drill the team has run with GPS, for the drill-against-drill table: the per-player period rows tied to
 * a drill (player_drill_load, the team's own) and those drills' library rows. Drills come by id from the team's own
 * rows, as the Post-Training report reads them, so a coach-owned drill the team ran is included. Plus each player's
 * match peaks (Catapult's 1/3/5-min peak per minute on days he played 45+ min) to read the sets against.
 * Goalkeepers are left out (2026-12-18, the coach's call): a drill's intensity is what it gives the outfield players.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { buildDrillIntensity, PEAK_LOOKBACK_DAYS, PEAK_MIN_MATCH_MINUTES, PEAK_WINDOWS, type DrillIntensity, type IntensityLib, type IntensityRow, type MatchPeak } from "./index";
import { DAY_IMA_COLS, dayHardIma } from "./hardIma";
import { dayEfforts, periodShape, withPeriodMinutes, type PeriodShape } from "./movement";
import { RATE_LOOKBACK_DAYS, RATE_MIN_MATCH_MINUTES, type MatchRateRow } from "./stimulus";
import { positionGroup } from "@/lib/micropulse/periodization";

/** The load columns the engine reads (no heart rate: it is not compared here). */
export const ROW_COLS = "session_date, player_id, period_norm, period_name, period_order, drill_id, drill_code, bout_no, matched_by, duration_min, player_load, player_load_per_min, distance_m, vel_b5, vel_b6, max_velocity, ima_accel, ima_decel, ima_cod_total, ima_accel_low, ima_accel_med, ima_accel_high, ima_decel_low, ima_decel_med, ima_decel_high, ima_cod_low, ima_cod_med, high_ima, long_runs, explosive_efforts, explosive_efforts_b2, fmp_running_high_s, fmp_dynamic_high_s";
/** The library columns a drill row needs here. */
export const DRILL_COLS = "id, drill_name, drill_code, category, drill_format, diagram_url, stimulus_type, player_load, duration_min, rest_between_reps_s, field_length_m, field_width_m, outfield_players, neutrals, total_players, area_per_player_m2, transfer_areas";
const ID_CHUNK = 100;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** The team's goalkeepers (the periodization hub's GK/MARK/KEEP rule); players with no position are not. */
export async function loadGoalkeeperIds(sb: SupabaseClient, teamId: string): Promise<Set<string>> {
  const { data, error } = await sb.from("players").select("id, position").eq("team_id", teamId).not("position", "is", null);
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as Array<{ id: string; position: string | null }>).filter((p) => positionGroup(p.position).key === 0).map((p) => p.id));
}

export async function loadDrillIntensity(sb: SupabaseClient, teamId: string): Promise<DrillIntensity> {
  const [all, keepers] = await Promise.all([fetchAllPages<IntensityRow>((f, t) =>
    sb.from("player_drill_load").select(ROW_COLS)
      .eq("team_id", teamId).not("drill_id", "is", null)
      .order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
      .order("source").range(f, t) as unknown as Page<IntensityRow>,
  ), loadGoalkeeperIds(sb, teamId)]);
  // Core / Lite periods come without a duration: minutes from Player Load ÷ its per-minute rate (movement.ts).
  const rows = withPeriodMinutes(keepers.size ? all.filter((r) => !keepers.has(r.player_id)) : all);
  const ids = [...new Set(rows.map((r) => r.drill_id).filter((x): x is string => !!x))];
  const drills: IntensityLib[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data } = await sb.from("drill_library").select(DRILL_COLS).in("id", ids.slice(i, i + ID_CHUNK)).is("deleted_at", null);
    drills.push(...((data ?? []) as IntensityLib[]));
  }
  const first = rows.length ? rows[rows.length - 1].session_date : null;
  const [peaks, rates] = first ? await Promise.all([loadMatchPeaks(sb, teamId, first), loadMatchRates(sb, teamId, first)]) : [[], []];
  return buildDrillIntensity({ drills, rows, peaks, rates });
}

/** How the team's GPS sessions of the last half year are cut (movement.ts periodShape): only the day and the period. */
export async function loadPeriodShape(sb: SupabaseClient, teamId: string, today = new Date().toISOString().slice(0, 10)): Promise<PeriodShape> {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 183);
  type R = { session_date: string; period_norm: string };
  const rows = await fetchAllPages<R>((f, t) =>
    sb.from("player_drill_load").select("session_date, period_norm")
      .eq("team_id", teamId).gte("session_date", d.toISOString().slice(0, 10))
      .order("session_date", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true }).order("source")
      .range(f, t) as unknown as Page<R>,
  );
  return periodShape(rows);
}

const DATE_CHUNK = 40;

/** Each player's per-minute peak in each match of 45+ minutes, from a year before the first run on. */
export async function loadMatchPeaks(sb: SupabaseClient, teamId: string, firstRun: string): Promise<MatchPeak[]> {
  const d = new Date(`${firstRun}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - PEAK_LOOKBACK_DAYS);
  const from = d.toISOString().slice(0, 10);
  type M = { player_id: string; match_date: string };
  const played = await fetchAllPages<M>((f, t) =>
    sb.from("match_player_minutes").select("player_id, match_date")
      .eq("team_id", teamId).gte("minutes_played", PEAK_MIN_MATCH_MINUTES).gte("match_date", from)
      .order("match_date", { ascending: true }).order("player_id", { ascending: true })
      .range(f, t) as unknown as Page<M>,
  );
  if (!played.length) return [];
  const ok = new Set(played.map((m) => `${m.player_id}::${m.match_date}`));
  const dates = [...new Set(played.map((m) => m.match_date))];
  type P = { player_id: string; date: string; window_min: number | string; metric: string; value: number | string | null };
  const best = new Map<string, MatchPeak>();
  for (let i = 0; i < dates.length; i += DATE_CHUNK) {
    const part = await fetchAllPages<P>((f, t) =>
      sb.from("player_load_peak_period").select("player_id, date, window_min, metric, value")
        .eq("team_id", teamId).in("date", dates.slice(i, i + DATE_CHUNK)).in("metric", ["player_load", "distance"]).in("window_min", [...PEAK_WINDOWS])
        .order("date", { ascending: true }).order("player_id", { ascending: true }).order("window_min", { ascending: true }).order("metric", { ascending: true })
        .order("id").range(f, t) as unknown as Page<P>,
    );
    for (const r of part) {
      if (!ok.has(`${r.player_id}::${r.date}`)) continue;
      const w = Number(r.window_min), v = r.value == null ? null : Number(r.value);
      if (!Number.isFinite(w) || v == null || !Number.isFinite(v) || v <= 0) continue;
      const k = `${r.player_id}::${r.date}::${w}`;
      const p = best.get(k) ?? { player_id: r.player_id, date: r.date, window_min: w, pl: null, dist: null };
      // Two sources for the same window → the higher (a peak is the hardest window).
      if (r.metric === "player_load") p.pl = Math.max(p.pl ?? 0, v);
      else p.dist = Math.max(p.dist ?? 0, v);
      best.set(k, p);
    }
  }
  return [...best.values()];
}

/**
 * Each player's matches of 45+ minutes from a year before the first run on, with that day's high-speed running and
 * hard movements (IMA; player_external_load_daily), for the drill type (stimulus.ts). Only the columns needed —
 * never the raw payload.
 */
export async function loadMatchRates(sb: SupabaseClient, teamId: string, firstRun: string): Promise<MatchRateRow[]> {
  const d = new Date(`${firstRun}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - RATE_LOOKBACK_DAYS);
  const from = d.toISOString().slice(0, 10);
  type M = { player_id: string; match_date: string; minutes_played: number | string | null; is_dnp: boolean | null };
  const played = await fetchAllPages<M>((f, t) =>
    sb.from("match_player_minutes").select("player_id, match_date, minutes_played, is_dnp")
      .eq("team_id", teamId).gte("minutes_played", RATE_MIN_MATCH_MINUTES).gte("match_date", from)
      .order("match_date", { ascending: true }).order("player_id", { ascending: true })
      .range(f, t) as unknown as Page<M>,
  );
  const mins = new Map<string, number>();
  for (const m of played) if (!m.is_dnp && Number(m.minutes_played) >= RATE_MIN_MATCH_MINUTES) mins.set(`${m.player_id}::${m.match_date}`, Number(m.minutes_played));
  if (!mins.size) return [];
  const dates = [...new Set(played.map((m) => m.match_date))];
  type L = { player_id: string; date: string; velocity_band5_total_distance: number | string | null; velocity_band6_total_distance: number | string | null; total_distance: number | string | null;
    fmp_running_high_s: number | string | null; fmp_dynamic_high_s: number | string | null; fmp_total_duration_s: number | string | null } & Record<string, unknown>;
  // A day can have two rows (two sources): keep the one with the most high-speed running.
  const out = new Map<string, MatchRateRow>();
  const n = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  for (let i = 0; i < dates.length; i += DATE_CHUNK) {
    const part = await fetchAllPages<L>((f, t) =>
      sb.from("player_external_load_daily").select(`player_id, date, velocity_band5_total_distance, velocity_band6_total_distance, total_distance, accel_decel_efforts, fmp_running_high_s, fmp_dynamic_high_s, fmp_total_duration_s, ${DAY_IMA_COLS}`)
        .eq("team_id", teamId).in("date", dates.slice(i, i + DATE_CHUNK))
        .order("date", { ascending: true }).order("player_id", { ascending: true })
        .range(f, t) as unknown as Page<L>,
    );
    for (const r of part) {
      const minutes = mins.get(`${r.player_id}::${r.date}`);
      if (minutes == null) continue;
      const b5 = n(r.velocity_band5_total_distance), b6 = n(r.velocity_band6_total_distance);
      const row: MatchRateRow = {
        player_id: r.player_id, date: r.date, minutes,
        hsr: b5 == null && b6 == null ? null : (b5 ?? 0) + (b6 ?? 0),
        ima: dayHardIma(r),
        dist: n(r.total_distance),
        eff: dayEfforts(r),
        // No movement reading that day (total missing or 0) = null, not 0 seconds.
        fmpRun: (n(r.fmp_total_duration_s) ?? 0) > 0 ? n(r.fmp_running_high_s) : null,
        fmpDyn: (n(r.fmp_total_duration_s) ?? 0) > 0 ? n(r.fmp_dynamic_high_s) : null,
      };
      const k = `${r.player_id}::${r.date}`, had = out.get(k);
      const best = !had || (row.hsr ?? -1) > (had.hsr ?? -1) ? row : had;
      // Only one of the two sources may carry the IMA split (or the efforts).
      out.set(k, { ...best, ima: best.ima ?? row.ima ?? had?.ima ?? null, eff: best.eff ?? row.eff ?? had?.eff ?? null });
    }
  }
  return [...out.values()];
}
