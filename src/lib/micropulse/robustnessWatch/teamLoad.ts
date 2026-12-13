/**
 * Team-wide Robustness-watch loader (server helper).
 *
 * The robustness page + `/api/coach/player/[id]/robustness-watch` load ONE player
 * at a time (`loadRobustnessWatch`). The Today background-signal needs the whole
 * squad. It used to run that per-player loader for every active player (~8 reads
 * each: ~400 database requests for a 50-player squad, twice a day, the largest
 * share of the 06:00 / 11:00 signal-job bursts, 2026-12). It now reads each table
 * ONCE for the squad, splits the rows per player and runs the same pure halves
 * (`assemblePack`, `cmjFatigueFromRows`, `robustnessFromRows`), so the watch is
 * the same as the per-player route's — only the number of requests changes.
 *
 * READ-ONLY / ADVISORY — the robustness engine never reads-as or writes the
 * readiness colour, load target, or daily decision. Feeds the exception-gated
 * coach_signals chip.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { robustnessFromRows, LOAD_DAYS, TREND_DAYS } from "./loader";
import type { RobustnessWatch } from "./index";
import {
  buildMaps, assemblePack,
  LOAD_DAYS as PACK_LOAD_DAYS, WELLNESS_DAYS as PACK_WELLNESS_DAYS, CMJ_DAYS as PACK_CMJ_DAYS, WEARABLE_DAYS,
} from "@/lib/micropulse/signalPack/loader";
import { cmjFatigueFromRows, CMJ_DAYS as FATIGUE_CMJ_DAYS, WELLNESS_DAYS as FATIGUE_WELLNESS_DAYS } from "@/lib/micropulse/cmjFatigue/loader";
import { loadMatchRecoveryInputs } from "@/lib/micropulse/cmjRecovery/loader";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";

/** RobustnessWatch carries no player identity — re-attach it for the signal rows. */
export type TeamRobustnessRead = RobustnessWatch & { playerId: string; playerName: string };

type Row = Record<string, unknown>;

/** Sources the robustness watch's own load read uses (the Signal Pack reads every source). */
const ROBUSTNESS_SOURCES = new Set(["catapult", "manual", "titan", "kinexon"]);
const PAGE = 1000;
const ID_CHUNK = 100;

function addISO(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00.000Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
}

/**
 * Every row for these players, past the 1000-row cap. The builder MUST order by a unique key so the
 * pages never skip or repeat a row. Player ids are sent in chunks so the URL stays short.
 */
async function fetchForPlayers(
  ids: string[],
  build: (chunk: string[], from: number, to: number) => PromiseLike<{ data: unknown[] | null; error?: { message: string } | null }>,
): Promise<Row[]> {
  const out: Row[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const chunk = ids.slice(i, i + ID_CHUNK);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await build(chunk, from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as Row[];
      out.push(...rows);
      if (rows.length < PAGE) break;
    }
  }
  return out;
}

function groupBy(rows: Row[], key: string): Map<string, Row[]> {
  const m = new Map<string, Row[]>();
  for (const r of rows) {
    const k = String(r[key] ?? "");
    if (!k) continue;
    const a = m.get(k);
    if (a) a.push(r); else m.set(k, [r]);
  }
  return m;
}

export async function loadTeamRobustnessWatch(
  sb: SupabaseClient,
  teamId: string,
  asOf: string,
): Promise<TeamRobustnessRead[]> {
  const { data: players } = await sb.from("players").select("id, full_name, dominant_foot").eq("team_id", teamId).eq("is_active", true);
  const roster = (players ?? []) as Array<{ id: string; full_name: string | null; dominant_foot: string | null }>;
  if (!roster.length) return [];
  const ids = roster.map((p) => p.id);

  // One window per table = the widest any of the three engines reads; each engine is handed its own slice.
  const loadSince = addISO(asOf, -Math.max(LOAD_DAYS, PACK_LOAD_DAYS));
  const wellSince = addISO(asOf, -Math.max(PACK_WELLNESS_DAYS, FATIGUE_WELLNESS_DAYS));
  const cmjSince = `${addISO(asOf, -Math.max(PACK_CMJ_DAYS, FATIGUE_CMJ_DAYS))}T00:00:00`;
  const asOfEnd = `${asOf}T23:59:59`;

  const [sport, rpe, gps, injuries, wellness, cmj, wearable, trend, match] = await Promise.all([
    resolveTeamSport(sb, teamId),
    fetchForPlayers(ids, (c, f, t) => sb.from("session_rpe_entries").select("id, player_id, session_date, session_load")
      .in("player_id", c).gte("session_date", loadSince).lte("session_date", asOf)
      .order("session_date").order("id").range(f, t)),
    fetchForPlayers(ids, (c, f, t) => sb.from("player_external_load_daily")
      .select("player_id, date, source, decelerations, high_speed_distance, running_symmetry, running_deviation, running_imbalance, footstrikes, rhie_bouts, ima_cod_left_high, ima_cod_right_high")
      .in("player_id", c).gte("date", loadSince).lte("date", asOf)
      .order("date").order("player_id").order("source").range(f, t)),
    fetchForPlayers(ids, (c, f, t) => sb.from("player_injuries").select("id, player_id, injury_date, actual_return_date, body_part")
      .in("player_id", c).order("injury_date", { ascending: false }).order("id").range(f, t)),
    fetchForPlayers(ids, (c, f, t) => sb.from("readiness_entries").select("id, player_id, entry_date, sleep_quality, muscle_soreness, stress_mood")
      .in("player_id", c).gte("entry_date", wellSince).lte("entry_date", asOf)
      .order("entry_date").order("id").range(f, t)),
    fetchForPlayers(ids, (c, f, t) => sb.from("vald_forcedecks_results").select("id, microplayer_id, jump_height_cm, asymmetry_percent, test_timestamp")
      .in("microplayer_id", c).gte("test_timestamp", cmjSince).lte("test_timestamp", asOfEnd).not("jump_height_cm", "is", null)
      .order("test_timestamp").order("trial_number").order("id").range(f, t)),
    fetchForPlayers(ids, (c, f, t) => sb.from("wearable_daily_data").select("id, player_id, measurement_date, hrv_rmssd_ms, resting_hr_bpm, provider_recovery_score, stress_avg, body_battery")
      .in("player_id", c).gte("measurement_date", addISO(asOf, -WEARABLE_DAYS)).lte("measurement_date", asOf)
      .order("measurement_date").order("id").range(f, t)),
    // There is no z_today column: the readiness z is stored in input_signals.readinessZ.
    fetchForPlayers(ids, (c, f, t) => sb.from("athlete_decision_history").select("id, player_id, decision_date, z_today:input_signals->readinessZ")
      .in("player_id", c).gte("decision_date", addISO(asOf, -(TREND_DAYS - 1))).lte("decision_date", asOf)
      .order("decision_date").order("id").range(f, t)),
    loadMatchRecoveryInputs(sb, teamId, asOf),
  ]);

  // The Signal Pack skips the GPS (decel/HSR) and VALD (CMJ) contributors for basketball, like loadPlayerSignalPack.
  const isBball = sport === "basketball";
  const packSince = addISO(asOf, -PACK_LOAD_DAYS);
  const packWellSince = addISO(asOf, -PACK_WELLNESS_DAYS);
  const packCmjSince = `${addISO(asOf, -PACK_CMJ_DAYS)}T00:00:00`;
  const packMaps = buildMaps(
    rpe.filter((r) => String(r.session_date ?? "") >= packSince),
    isBball ? [] : gps.filter((r) => String(r.date ?? "") >= packSince),
    injuries,
    wellness.filter((r) => String(r.entry_date ?? "") >= packWellSince),
    isBball ? [] : cmj.filter((r) => String(r.test_timestamp ?? "") >= packCmjSince),
    wearable,
  );

  const fatigueWellSince = addISO(asOf, -FATIGUE_WELLNESS_DAYS);
  const fatigueCmjSince = `${addISO(asOf, -FATIGUE_CMJ_DAYS)}T00:00:00`;
  const robLoadSince = addISO(asOf, -LOAD_DAYS);
  const rpeBy = groupBy(rpe, "player_id");
  const gpsBy = groupBy(gps, "player_id");
  const wellBy = groupBy(wellness, "player_id");
  const cmjBy = groupBy(cmj, "microplayer_id");
  const trendBy = groupBy(trend, "player_id");

  const out: TeamRobustnessRead[] = [];
  for (const p of roster) {
    const name = p.full_name ?? "Player";
    try {
      const pack = assemblePack(p.id, name, asOf, packMaps).pack;
      const cmjRead = cmjFatigueFromRows(
        p.id,
        asOf,
        (cmjBy.get(p.id) ?? []).filter((r) => String(r.test_timestamp ?? "") >= fatigueCmjSince),
        (wellBy.get(p.id) ?? []).filter((r) => String(r.entry_date ?? "") >= fatigueWellSince),
        match,
      );
      const w = robustnessFromRows({
        asOf,
        playerId: p.id,
        playerName: name,
        pack,
        cmj: cmjRead,
        trendRows: (trendBy.get(p.id) ?? []) as Array<{ decision_date: string; z_today: unknown }>,
        loadRows: (gpsBy.get(p.id) ?? []).filter((r) => ROBUSTNESS_SOURCES.has(String(r.source)) && String(r.date ?? "") >= robLoadSince),
        sRpeRows: (rpeBy.get(p.id) ?? []).filter((r) => String(r.session_date ?? "") >= robLoadSince),
        dominantFoot: p.dominant_foot,
      });
      out.push({ ...w, playerId: p.id, playerName: name });
    } catch {
      // One player's bad row never drops the squad (the per-player loader skipped a failed player too).
    }
  }
  return out;
}
