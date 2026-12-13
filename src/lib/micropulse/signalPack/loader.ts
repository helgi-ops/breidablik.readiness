/**
 * Async data layer for the Signal Pack — assembles each active player's inputs from the
 * tables and runs the pure combiner. Read-only; never touches the canonical verdict.
 * Paginates past Supabase's 1000-row cap (a squad's months of rows exceed it).
 */

import { oneRowPerDate } from "@/lib/micropulse/load/oneRowPerDate";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeSignalPack, weeklyMonotony, type SignalPack, type Voice } from "./index";
import { buildWearableRecoveryInput } from "./wearableRecovery";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";

export const LOAD_DAYS = 35;      // EWMA runway + a few weeks for the monotony norm
export const WELLNESS_DAYS = 42;
export const CMJ_DAYS = 42;
export const WEARABLE_DAYS = 42;  // own-norm baseline for HRV / resting HR / recovery score

function addISO(d: string, n: number): string { const x = new Date(`${d}T00:00:00.000Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
const num = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);
function stdev(xs: number[]): number | null { if (xs.length < 2) return null; const m = xs.reduce((s, v) => s + v, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length); }

const PAGE = 1000;
async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) { const { data } = await build(from, from + PAGE - 1); const rows = data ?? []; out.push(...rows); if (rows.length < PAGE) break; }
  return out;
}

/** Ordered daily series ending at `end` (0-filled) + how many days had real data. */
function series(byDate: Map<string, number>, end: string, days: number): { daily: number[]; coverageDays: number } {
  const daily: number[] = []; let coverageDays = 0;
  for (let i = days - 1; i >= 0; i--) { const d = addISO(end, -i); const v = byDate.get(d); daily.push(v ?? 0); if (v != null) coverageDays++; }
  return { daily, coverageDays };
}

/** Player's own average weekly monotony over the prior weeks (excludes the current week). */
function monotonyNorm(loadByDate: Map<string, number>, end: string): number | null {
  const weeks: number[] = [];
  for (let w = 1; w <= 4; w++) {
    const wk: number[] = [];
    for (let i = 0; i < 7; i++) wk.push(loadByDate.get(addISO(end, -(w * 7) - i + 6)) ?? 0);
    const m = weeklyMonotony(wk);
    if (m != null) weeks.push(m);
  }
  return mean(weeks);
}

export interface PlayerSignalPack { playerId: string; playerName: string; pack: SignalPack }

export async function loadTeamSignalPack(sb: SupabaseClient, teamId: string, asOf: string): Promise<PlayerSignalPack[]> {
  const loadSince = addISO(asOf, -LOAD_DAYS);

  const { data: playerRows } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true);
  const players = (playerRows ?? []) as Array<{ id: string; full_name: string | null }>;
  if (!players.length) return [];
  const ids = players.map((p) => p.id);

  const [rpe, gps, injuries, wellness, cmj, wearable] = await Promise.all([
    fetchAll<Record<string, unknown>>((f, t) => sb.from("session_rpe_entries").select("player_id, session_date, session_load").eq("team_id", teamId).gte("session_date", loadSince).lte("session_date", asOf).order("session_date").range(f, t)),
    fetchAll<Record<string, unknown>>((f, t) => sb.from("player_external_load_daily").select("player_id, date, source, decelerations, high_speed_distance").eq("team_id", teamId).gte("date", loadSince).lte("date", asOf).order("date").range(f, t)),
    fetchAll<Record<string, unknown>>((f, t) => sb.from("player_injuries").select("player_id, injury_date, actual_return_date, body_part").in("player_id", ids).order("injury_date", { ascending: false }).range(f, t)),
    fetchAll<Record<string, unknown>>((f, t) => sb.from("readiness_entries").select("player_id, entry_date, sleep_quality").in("player_id", ids).gte("entry_date", addISO(asOf, -WELLNESS_DAYS)).lte("entry_date", asOf).order("entry_date").range(f, t)),
    fetchAll<Record<string, unknown>>((f, t) => sb.from("vald_forcedecks_results").select("microplayer_id, jump_height_cm, asymmetry_percent, test_timestamp").in("microplayer_id", ids).gte("test_timestamp", `${addISO(asOf, -CMJ_DAYS)}T00:00:00`).lte("test_timestamp", `${asOf}T23:59:59`).not("jump_height_cm", "is", null).order("test_timestamp").order("trial_number").order("id").range(f, t)),
    fetchAll<Record<string, unknown>>((f, t) => sb.from("wearable_daily_data").select("player_id, measurement_date, hrv_rmssd_ms, resting_hr_bpm, provider_recovery_score, stress_avg, body_battery").in("player_id", ids).gte("measurement_date", addISO(asOf, -WEARABLE_DAYS)).lte("measurement_date", asOf).order("measurement_date").range(f, t)),
  ]);

  const maps = buildMaps(rpe, gps, injuries, wellness, cmj, wearable);
  return players.map((p) => assemblePack(p.id, p.full_name ?? "Player", asOf, maps));
}

/** One player's Signal Pack — focused fetches (no pagination needed for a single player). */
export async function loadPlayerSignalPack(sb: SupabaseClient, teamId: string, playerId: string, asOf: string, voice: Voice = "coach"): Promise<PlayerSignalPack | null> {
  const loadSince = addISO(asOf, -LOAD_DAYS);
  const { data: pRow } = await sb.from("players").select("id, full_name").eq("id", playerId).maybeSingle();
  if (!pRow) return null;
  const name = (pRow as { full_name: string | null }).full_name ?? "Player";

  // The GPS (decel/HSR) and VALD (CMJ) contributors are football/athlete signals — a basketball team has
  // none; skip them so the pack is built from the shared spine (sRPE / readiness / injury / wearable) only.
  const isBball = (await resolveTeamSport(sb, teamId)) === "basketball";
  const [rpeRes, gpsRes, injRes, wellRes, cmjRes, wearRes] = await Promise.all([
    sb.from("session_rpe_entries").select("player_id, session_date, session_load").eq("player_id", playerId).gte("session_date", loadSince).lte("session_date", asOf),
    isBball ? Promise.resolve({ data: [] }) : sb.from("player_external_load_daily").select("player_id, date, source, decelerations, high_speed_distance").eq("player_id", playerId).gte("date", loadSince).lte("date", asOf),
    sb.from("player_injuries").select("player_id, injury_date, actual_return_date, body_part").eq("player_id", playerId).order("injury_date", { ascending: false }).limit(1),
    sb.from("readiness_entries").select("player_id, entry_date, sleep_quality").eq("player_id", playerId).gte("entry_date", addISO(asOf, -WELLNESS_DAYS)).lte("entry_date", asOf),
    isBball ? Promise.resolve({ data: [] }) : sb.from("vald_forcedecks_results").select("microplayer_id, jump_height_cm, asymmetry_percent, test_timestamp").eq("microplayer_id", playerId).gte("test_timestamp", `${addISO(asOf, -CMJ_DAYS)}T00:00:00`).lte("test_timestamp", `${asOf}T23:59:59`).not("jump_height_cm", "is", null).order("test_timestamp").order("trial_number").order("id"),
    sb.from("wearable_daily_data").select("player_id, measurement_date, hrv_rmssd_ms, resting_hr_bpm, provider_recovery_score, stress_avg, body_battery").eq("player_id", playerId).gte("measurement_date", addISO(asOf, -WEARABLE_DAYS)).lte("measurement_date", asOf),
  ]);
  const maps = buildMaps(
    (rpeRes.data ?? []) as Record<string, unknown>[],
    (gpsRes.data ?? []) as Record<string, unknown>[],
    (injRes.data ?? []) as Record<string, unknown>[],
    (wellRes.data ?? []) as Record<string, unknown>[],
    (cmjRes.data ?? []) as Record<string, unknown>[],
    (wearRes.data ?? []) as Record<string, unknown>[],
  );
  return assemblePack(playerId, name, asOf, maps, voice);
}

// ── Shared pure assembly (used by both the team + single-player loaders, and the batched
// robustness team loader, which fetches the same rows once for the whole squad) ─────
export interface Maps {
  loadBy: Map<string, Map<string, number>>;
  decelBy: Map<string, Map<string, number>>;
  hsrBy: Map<string, Map<string, number>>;
  injuryBy: Map<string, { injury_date: string; actual_return_date: string | null; body_part: string | null }>;
  sleepBy: Map<string, Array<{ d: string; v: number }>>;
  cmjBy: Map<string, Array<{ ts: string; jump: number; asym: number | null }>>;
  wearableBy: Map<string, Array<{ d: string; hrv: number | null; rhr: number | null; rec: number | null; stress: number | null; body: number | null }>>;
}

export function buildMaps(rpe: Record<string, unknown>[], gps: Record<string, unknown>[], injuries: Record<string, unknown>[], wellness: Record<string, unknown>[], cmj: Record<string, unknown>[], wearable: Record<string, unknown>[] = []): Maps {
  const loadBy = new Map<string, Map<string, number>>();
  for (const r of rpe) { const pid = String(r.player_id ?? ""); const d = String(r.session_date ?? "").slice(0, 10); const v = num(r.session_load); if (!pid || !d || v == null) continue; let m = loadBy.get(pid); if (!m) { m = new Map(); loadBy.set(pid, m); } m.set(d, (m.get(d) ?? 0) + v); }
  const decelBy = new Map<string, Map<string, number>>(); const hsrBy = new Map<string, Map<string, number>>();
  // One row per player-date before the series: a coach's manual correction wins over the pod (the plain map.set
  // kept whichever source came last).
  const gpsBy = new Map<string, Array<Record<string, unknown> & { date: string; source: string | null }>>();
  for (const r of gps) { const pid = String(r.player_id ?? ""); if (!pid) continue; const a = gpsBy.get(pid) ?? []; a.push({ ...r, date: String(r.date ?? "").slice(0, 10), source: r.source == null ? null : String(r.source) }); gpsBy.set(pid, a); }
  gps = [...gpsBy.values()].flatMap((rows) => oneRowPerDate(rows));
  for (const r of gps) { const pid = String(r.player_id ?? ""); const d = String(r.date ?? "").slice(0, 10); if (!pid || !d) continue; const dc = num(r.decelerations); const hs = num(r.high_speed_distance); if (dc != null) { let m = decelBy.get(pid); if (!m) { m = new Map(); decelBy.set(pid, m); } m.set(d, dc); } if (hs != null) { let m = hsrBy.get(pid); if (!m) { m = new Map(); hsrBy.set(pid, m); } m.set(d, hs); } }
  const injuryBy = new Map<string, { injury_date: string; actual_return_date: string | null; body_part: string | null }>();
  for (const r of injuries) { const pid = String(r.player_id ?? ""); if (!pid || injuryBy.has(pid)) continue; injuryBy.set(pid, { injury_date: String(r.injury_date ?? "").slice(0, 10), actual_return_date: r.actual_return_date ? String(r.actual_return_date).slice(0, 10) : null, body_part: (r.body_part as string | null) ?? null }); }
  const sleepBy = new Map<string, Array<{ d: string; v: number }>>();
  for (const r of wellness) { const pid = String(r.player_id ?? ""); const v = num(r.sleep_quality); const d = String(r.entry_date ?? "").slice(0, 10); if (!pid || v == null) continue; let a = sleepBy.get(pid); if (!a) { a = []; sleepBy.set(pid, a); } a.push({ d, v }); }
  const cmjBy = new Map<string, Array<{ ts: string; jump: number; asym: number | null }>>();
  for (const r of cmj) { const pid = String(r.microplayer_id ?? ""); const j = num(r.jump_height_cm); if (!pid || j == null) continue; let a = cmjBy.get(pid); if (!a) { a = []; cmjBy.set(pid, a); } a.push({ ts: String(r.test_timestamp ?? ""), jump: j, asym: num(r.asymmetry_percent) }); }
  const wearableBy = new Map<string, Array<{ d: string; hrv: number | null; rhr: number | null; rec: number | null; stress: number | null; body: number | null }>>();
  for (const r of wearable) { const pid = String(r.player_id ?? ""); const d = String(r.measurement_date ?? "").slice(0, 10); if (!pid || !d) continue; let a = wearableBy.get(pid); if (!a) { a = []; wearableBy.set(pid, a); } a.push({ d, hrv: num(r.hrv_rmssd_ms), rhr: num(r.resting_hr_bpm), rec: num(r.provider_recovery_score), stress: num(r.stress_avg), body: num(r.body_battery) }); }
  return { loadBy, decelBy, hsrBy, injuryBy, sleepBy, cmjBy, wearableBy };
}

// CMJ rows: one test has several trials at the same timestamp, so every CMJ read orders by test time, then
// trial number (then id): the "latest" jump is the last trial of the last test, never the storage order.
export function assemblePack(playerId: string, playerName: string, asOf: string, m: Maps, voice: Voice = "coach"): PlayerSignalPack {
  const load = m.loadBy.get(playerId) ?? new Map<string, number>();
  const loadS = series(load, asOf, LOAD_DAYS);
  const weekLoads: number[] = []; for (let i = 6; i >= 0; i--) weekLoads.push(load.get(addISO(asOf, -i)) ?? 0);

  const inj = m.injuryBy.get(playerId);
  const sleepVals = (m.sleepBy.get(playerId) ?? []).sort((a, b) => a.d.localeCompare(b.d)).map((s) => s.v);
  const sleepRecent = sleepVals.length ? mean(sleepVals.slice(-5)) : null;

  const cmjRows = (m.cmjBy.get(playerId) ?? []).sort((a, b) => a.ts.localeCompare(b.ts));
  const latestCmj = cmjRows[cmjRows.length - 1] ?? null;
  const priorJumps = cmjRows.slice(0, -1).map((c) => c.jump);

  // Wearable recovery markers — built by the shared own-norm builder (single source,
  // same math the player's daily recovery card uses). voice is applied by computeSignalPack.
  const wearableRecovery = buildWearableRecoveryInput(m.wearableBy.get(playerId) ?? []) ?? undefined;

  const pack = computeSignalPack({
    today: asOf,
    load: { daily: loadS.daily, coverageDays: loadS.coverageDays },
    decel: series(m.decelBy.get(playerId) ?? new Map(), asOf, LOAD_DAYS),
    hsr: series(m.hsrBy.get(playerId) ?? new Map(), asOf, LOAD_DAYS),
    weekLoads,
    monotonyNorm: monotonyNorm(load, asOf),
    monotonyCoverageDays: loadS.coverageDays,
    injury: { lastInjuryDate: inj?.injury_date ?? null, lastReturnDate: inj?.actual_return_date ?? null, bodyPart: inj?.body_part ?? null },
    sleep: { recent: sleepRecent, baselineMean: mean(sleepVals), baselineSd: stdev(sleepVals), coverageDays: sleepVals.length },
    cmjJump: { latest: latestCmj?.jump ?? null, baselineMean: mean(priorJumps), baselineSd: stdev(priorJumps), testCount: cmjRows.length },
    cmjAsym: { asymPct: latestCmj?.asym ?? null, testCount: cmjRows.length },
    wearableRecovery,
    voice,
  });
  return { playerId, playerName, pack };
}
