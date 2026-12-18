import "server-only";

/**
 * Test profile, server reads (brief 2026-12-18 §1): every test score of a team's players, the team's repeat-test pairs
 * (the typical error) and the squad's CMJ thirds (the jump strategy). Read only; the engine (index.ts) judges.
 *
 *  - CMJ: mean of the two best valid jumps per test (scores.ts), `vald_forcedecks_results`.
 *  - IMTP: peak force per kg = the accepted-pull mean, the same as My profile (forceTests.ts); RFD 0–100 ms = the mean
 *    of the two best accepted pulls, the same as the DSI page (loadDsiForTeam).
 *  - DSI: the jump's peak force (mean of the valid jumps) ÷ the pull's peak force (accepted-pull mean), as on the DSI
 *    page, for a jump and a pull at most 3 days apart.
 *  - Sprints: the best time of the day, `player_fitness_test`.
 * One read shared for 2 minutes per team (the goal page builds many cards from it).
 */

import { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { BATTERY_CODES, imtpAcceptedTrialRows } from "@/lib/integrations/vald/battery";
import { imtpTestsFromRows, type ImtpRow } from "@/lib/micropulse/playerProfile/forceTests";
import { cmjSquadCuts, cmjStrategy, type CmjStrategy, type GoalTestPoint, type MetricKey } from "./index";
import { cmjScoresFromTrials, onePerDay, repeatPairsOf, type CmjTestScore } from "./scores";

type Sb = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Row = Record<string, unknown>;

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Squad thirds use each player's latest jump from the last 12 months (as the goal suggestion's test age). */
export const STRATEGY_MAX_TEST_AGE_DAYS = 365;
/** A jump and a pull this many days apart or less make one DSI. MicroPulse's choice. */
export const DSI_PAIR_MAX_DAYS = 3;
/** Plausible sprint times (s). Typed values outside are left out. */
const SPRINT_RANGE: Record<"sprint_10m" | "sprint_30m", [number, number]> = { sprint_10m: [1.3, 3.5], sprint_30m: [3.0, 6.0] };

export type PlayerTests = { name: string; points: GoalTestPoint[]; cmj: CmjTestScore[]; goalStarts: string[] };
export type TeamTestProfile = {
  players: Map<string, PlayerTests>;
  /** Repeat-test pairs per metric (all players). The engine measures the typical error from them at ≥ 10. */
  pairs: Partial<Record<MetricKey, Array<[number, number]>>>;
  cuts: ReturnType<typeof cmjSquadCuts>;
  /** How many players' jumps set the thirds. */
  cutsFrom: number;
};

const DAY = 86_400_000;
const daysApart = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY;

export async function loadTeamTestProfile(sb: Sb, teamId: string, todayIso: string): Promise<TeamTestProfile> {
  const { data: roster } = await sb.from("players").select("id, full_name").eq("team_id", teamId).neq("is_active", false);
  const people = ((roster ?? []) as Array<{ id: string; full_name: string | null }>);
  const ids = people.map((p) => p.id);
  const empty: TeamTestProfile = { players: new Map(), pairs: {}, cuts: cmjSquadCuts([]), cutsFrom: 0 };
  if (!ids.length) return empty;

  const page = <T>(q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => fetchAllPages<T>(q).catch(() => [] as T[]);
  const [cmjRows, imtpRows, sprintRows, goalRows] = await Promise.all([
    page<Row>((a, b) => sb.from("vald_forcedecks_results")
      .select("id, microplayer_id, raw_test_id, test_timestamp, test_type, is_valid, jump_height_cm, rsi_mod, time_to_takeoff_ms, eccentric_duration_ms, concentric_duration_ms, concentric_impulse_n_s, concentric_peak_velocity_m_s, relative_peak_power_w_kg, peak_force_n")
      .in("microplayer_id", ids).order("id").range(a, b)),
    page<Row>((a, b) => sb.from("vald_test_metrics")
      .select("id, microplayer_id, raw_test_id, test_timestamp, trial_number, metric_code, limb, value")
      .in("microplayer_id", ids).eq("test_type", "IMTP")
      .in("metric_code", [...BATTERY_CODES.imtpPeakForce, ...BATTERY_CODES.imtpRelForcePeak, ...BATTERY_CODES.imtpRfd100])
      .order("id").range(a, b)),
    page<Row>((a, b) => sb.from("player_fitness_test")
      .select("id, player_id, test_date, test_type, result_value")
      .in("player_id", ids).in("test_type", ["sprint_10m", "sprint_30m"]).order("id").range(a, b)),
    page<Row>((a, b) => sb.from("player_goal_plans")
      .select("id, player_id, start_date").eq("team_id", teamId).not("start_date", "is", null).order("id").range(a, b)),
  ]);

  const group = (rows: Row[], key: string) => {
    const by = new Map<string, Row[]>();
    for (const r of rows) { const k = String(r[key] ?? ""); if (k) (by.get(k) ?? by.set(k, []).get(k)!).push(r); }
    return by;
  };
  const cmjBy = group(cmjRows, "microplayer_id"), imtpBy = group(imtpRows, "microplayer_id"), sprintBy = group(sprintRows, "player_id"), goalBy = group(goalRows, "player_id");

  const players = new Map<string, PlayerTests>();
  const series = new Map<MetricKey, Map<string, Array<{ date: string; value: number }>>>();
  const add = (pid: string, metric: MetricKey, pts: Array<{ date: string; value: number }>) => {
    const m = series.get(metric) ?? series.set(metric, new Map()).get(metric)!;
    m.set(pid, pts);
  };

  for (const p of people) {
    const pid = p.id;
    const points: GoalTestPoint[] = [];
    const push = (metric: MetricKey, pts: Array<{ date: string; value: number }>) => {
      if (!pts.length) return;
      add(pid, metric, pts);
      for (const x of pts) points.push({ metric, date: x.date, value: x.value });
    };
    // Jump: one score per test, then one per day (the newest test of a day).
    const cmj = cmjScoresFromTrials(cmjBy.get(pid) ?? []);
    const perDay = new Map<string, CmjTestScore>();
    for (const s of cmj) perDay.set(s.date, s);
    const jumps = [...perDay.values()];
    const of = (f: (s: CmjTestScore) => number | null) => jumps.flatMap((s) => { const v = f(s); return v != null && v > 0 ? [{ date: s.date, value: v }] : []; });
    push("cmj_jump_height", of((s) => s.jumpHeightCm));
    push("cmj_rsi_mod", of((s) => s.rsiMod));
    push("cmj_peak_power_rel", of((s) => s.relPowerWkg));
    push("cmj_time_to_takeoff", of((s) => s.timeToTakeoffMs));

    // Pull: per kg and peak force from the accepted pulls; RFD 0–100 ms = the two best accepted pulls.
    const imtp = (imtpBy.get(pid) ?? []) as unknown as ImtpRow[];
    const pulls = imtpTestsFromRows(imtp);
    push("imtp_peak_force_rel", onePerDay(pulls.flatMap((t) => (t.relPeakForceNkg != null ? [{ date: t.date, value: t.relPeakForceNkg }] : []))));
    const rfd: Array<{ date: string; value: number }> = [];
    const byTest = new Map<string, ImtpRow[]>();
    for (const r of imtp) (byTest.get(r.raw_test_id) ?? byTest.set(r.raw_test_id, []).get(r.raw_test_id)!).push(r);
    for (const rows of byTest.values()) {
      const ok = imtpAcceptedTrialRows(rows).filter((r) => BATTERY_CODES.imtpRfd100.includes(String(r.metric_code)));
      const trial = ok.some((r) => r.limb === "Trial");
      const v = ok.filter((r) => (trial ? r.limb === "Trial" : r.limb === "Both")).map((r) => num(r.value)).filter((x): x is number => x != null && x > 0).sort((a, b) => b - a);
      if (v.length && rows[0]?.test_timestamp) rfd.push({ date: String(rows[0].test_timestamp).slice(0, 10), value: v.length >= 2 ? (v[0] + v[1]) / 2 : v[0] });
    }
    push("imtp_rfd_100", onePerDay(rfd));

    // DSI: the jump's peak force (all valid jumps, as the DSI page) ÷ the pull's peak force, ≤ 3 days apart.
    const jumpForce = new Map<string, number[]>();
    for (const r of cmjBy.get(pid) ?? []) {
      if (r.is_valid === false || !(r.test_type == null || /cmj/i.test(String(r.test_type))) || !r.test_timestamp) continue;
      const f = num(r.peak_force_n);
      if (f != null && f > 0) { const d = String(r.test_timestamp).slice(0, 10); (jumpForce.get(d) ?? jumpForce.set(d, []).get(d)!).push(f); }
    }
    const jf = [...jumpForce.entries()].map(([date, v]) => ({ date, value: v.reduce((a, b) => a + b, 0) / v.length }));
    const dsi: Array<{ date: string; value: number }> = [];
    for (const t of pulls) {
      if (t.peakForceN == null || t.peakForceN <= 0) continue;
      const j = jf.filter((x) => daysApart(x.date, t.date) <= DSI_PAIR_MAX_DAYS).sort((a, b) => daysApart(a.date, t.date) - daysApart(b.date, t.date))[0];
      if (j) dsi.push({ date: t.date > j.date ? t.date : j.date, value: Math.round((j.value / t.peakForceN) * 1000) / 1000 });
    }
    push("dsi", onePerDay(dsi));

    for (const type of ["sprint_10m", "sprint_30m"] as const) {
      const [lo, hi] = SPRINT_RANGE[type];
      const rows = (sprintBy.get(pid) ?? []).filter((r) => r.test_type === type).flatMap((r) => {
        const v = num(r.result_value);
        return v != null && v >= lo && v <= hi && r.test_date ? [{ date: String(r.test_date).slice(0, 10), value: v }] : [];
      });
      push(type, onePerDay(rows, true));
    }

    const goalStarts = (goalBy.get(pid) ?? []).map((g) => String(g.start_date).slice(0, 10)).sort();
    players.set(pid, { name: p.full_name ?? "", points, cmj: jumps, goalStarts });
  }

  const pairs: TeamTestProfile["pairs"] = {};
  for (const [metric, byPlayer] of series) {
    pairs[metric] = [...byPlayer.entries()].flatMap(([pid, pts]) => repeatPairsOf(pts, players.get(pid)?.goalStarts ?? []));
  }

  // Squad thirds from each player's latest jump of the last 12 months.
  const since = new Date(Date.parse(`${todayIso}T00:00:00Z`) - STRATEGY_MAX_TEST_AGE_DAYS * DAY).toISOString().slice(0, 10);
  const latest = [...players.values()].map((p) => p.cmj.filter((s) => s.date >= since && s.date <= todayIso).pop()).filter((s): s is CmjTestScore => !!s);
  return { players, pairs, cuts: cmjSquadCuts(latest), cutsFrom: latest.length };
}

const TTL_MS = 2 * 60 * 1000;
type Memo = { at: number; p: Promise<TeamTestProfile> };
const shared = new Map<string, Memo>();
const perClient = new WeakMap<object, Map<string, Memo>>();

/** The same team read shared for 2 minutes. Real server clients share one memo; other clients (test mocks) their own. */
export function loadTeamTestProfileCached(sb: Sb, teamId: string, todayIso: string): Promise<TeamTestProfile> {
  const key = `${teamId}|${todayIso}`;
  let store: Map<string, Memo>;
  if (sb instanceof SupabaseClient) { if (shared.size > 200) shared.clear(); store = shared; }
  else { store = perClient.get(sb as object) ?? new Map(); perClient.set(sb as object, store); }
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.p;
  const p = loadTeamTestProfile(sb, teamId, todayIso);
  store.set(key, { at: Date.now(), p });
  p.catch(() => { if (store.get(key)?.p === p) store.delete(key); });
  return p;
}

/** A player's jump strategy from his latest jump of the last 12 months; null without one. */
export function strategyOf(tp: TeamTestProfile, playerId: string, todayIso: string): (CmjStrategy & { date: string }) | null {
  const since = new Date(Date.parse(`${todayIso}T00:00:00Z`) - STRATEGY_MAX_TEST_AGE_DAYS * DAY).toISOString().slice(0, 10);
  const s = tp.players.get(playerId)?.cmj.filter((x) => x.date >= since && x.date <= todayIso).pop();
  return s ? { ...cmjStrategy(s, tp.cuts), date: s.date } : null;
}

const PAIRS_TTL_MS = 30 * 60 * 1000;
const pairsMemo = new Map<string, { at: number; p: Promise<TeamTestProfile["pairs"]> }>();

/** Only the team's repeat-test pairs (the test noise), kept 30 minutes: My profile, Retests and the DSI page read the
 *  same noise as the goal card, and pairs only change when the team tests again. A failed read gives none (the engine
 *  then uses its provisional noise). */
export function loadTeamNoisePairs(sb: Sb, teamId: string | null | undefined, todayIso: string): Promise<TeamTestProfile["pairs"]> {
  if (!teamId) return Promise.resolve({});
  const real = sb instanceof SupabaseClient;
  const hit = real ? pairsMemo.get(teamId) : undefined;
  if (hit && Date.now() - hit.at < PAIRS_TTL_MS) return hit.p;
  const p = loadTeamTestProfileCached(sb, teamId, todayIso).then((tp) => tp.pairs).catch(() => ({}));
  if (real) { if (pairsMemo.size > 200) pairsMemo.clear(); pairsMemo.set(teamId, { at: Date.now(), p }); }
  return p;
}

/** Give each test that has a noise metric the team's pairs. */
export function withNoisePairs<M extends { noiseMetric?: MetricKey; pairs?: Array<[number, number]> }>(metrics: M[], pairs: TeamTestProfile["pairs"]): M[] {
  for (const m of metrics) if (m.noiseMetric && pairs[m.noiseMetric]) m.pairs = pairs[m.noiseMetric];
  return metrics;
}
