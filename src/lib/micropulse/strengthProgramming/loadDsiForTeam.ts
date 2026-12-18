import "server-only";

/**
 * Roster-wide DSI terms — the CMJ (ballistic) + IMTP (isometric) trial-mean peak forces for every
 * active player on a team, in the SAME way `buildRtpAssessment` extracts them per player, but in two
 * paginated queries instead of N heavy per-player assessments. Used to (a) classify each player's DSI
 * against the squad distribution and (b) feed the `?all=1` micro-dose cards.
 *
 * Server-only (service-role queries). Pure extraction — no readiness colour, no decision, no writes.
 */

import { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { BATTERY_CODES, imtpAcceptedTrialRows, imtpRejectedTrials } from "@/lib/integrations/vald/battery";
import { squadDsiThresholds, type DsiCoverageInput, type SquadDsiThresholds } from "./deriveDsi";
import { SUGGESTION_MAX_TEST_AGE_DAYS, suggestGoalFromDsi, teamProfileFrom, type GoalSuggestion } from "./goalSuggestion";
import { relForceTeamCutoff } from "./imtpTeamThirds";
import { dsiFreshRatios } from "./dsiRule";
import { IMTP_SHORT_CODES, imtpShortFromRows } from "./imtpShortTime";
import { powerRetestsFrom } from "./powerRetest";
import { cmjTestsFromRows, imtpTestsFromRows, type ImtpRow as ForceImtpRow } from "@/lib/micropulse/playerProfile/forceTests";
import { loadTeamNoisePairs } from "@/lib/micropulse/testProfile/loader";

type Sb = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** IMTP peak force per kg of body mass. Only this code: its sibling ISO_BW_REL_FORCE_PEAK is × body weight (about 2.6,
 *  not 26), so the two must never be averaged together. */
const IMTP_N_PER_KG = BATTERY_CODES.imtpRelForcePeak[0];
/** VALD's IMTP RFD at 50 and 250 ms (the 100 / 200 ms codes live in BATTERY_CODES). DSI page context only. */
const IMTP_RFD_50 = ["RFD_AT_50MS"] as const;
const IMTP_RFD_250 = ["RFD_AT_250MS"] as const;

/** Latest-test trial-mean of one numeric field, grouped by player (rows pre-sorted newest-first). */
function latestTrialMean<R extends { microplayer_id?: string | null; raw_test_id?: string | null; test_timestamp?: string | null }>(
  rows: R[],
  valueOf: (r: R) => number | null,
  countsRow: (r: R) => boolean,
): Map<string, { value: number; trialCount: number; date: string | null }> {
  // newest-first per player → first raw_test_id seen is the latest test
  const latestTestByPlayer = new Map<string, string>();
  const byPlayer = new Map<string, R[]>();
  for (const r of rows) {
    const pid = String(r.microplayer_id ?? "");
    if (!pid || !r.raw_test_id) continue;
    if (!latestTestByPlayer.has(pid)) latestTestByPlayer.set(pid, String(r.raw_test_id));
    (byPlayer.get(pid) ?? byPlayer.set(pid, []).get(pid)!).push(r);
  }
  const out = new Map<string, { value: number; trialCount: number; date: string | null }>();
  for (const [pid, list] of byPlayer) {
    const testId = latestTestByPlayer.get(pid);
    const trials = list.filter((r) => String(r.raw_test_id) === testId && countsRow(r));
    const vals = trials.map(valueOf).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const date = trials.find((r) => r.test_timestamp)?.test_timestamp ?? null;
    if (vals.length) {
      out.set(pid, { value: vals.reduce((a, b) => a + b, 0) / vals.length, trialCount: vals.length, date: date ? String(date).slice(0, 10) : null });
    }
  }
  return out;
}

/** CMJ + IMTP trial-mean peak forces for every active player on the team. `sinceIso` (YYYY-MM-DD): only tests from
 *  that day on are read, so a player whose latest test is older gets none (for readers that drop old tests anyway).
 *  `retests`: also each player's latest test against the one before (powerRetest), from the rows already read. */
export async function loadDsiForTeam(sb: Sb, teamId: string, opts: { sinceIso?: string; retests?: boolean } = {}): Promise<Map<string, DsiCoverageInput>> {
  const since = opts.sinceIso;
  // Only when asked: every other reader keeps the exact query it had.
  const fromSince = <Q extends { gte: (c: string, v: string) => Q }>(q: Q): Q => (since ? q.gte("test_timestamp", since) : q);
  const { data: roster } = await sb.from("players").select("id").eq("team_id", teamId).neq("is_active", false);
  const ids = ((roster ?? []) as Array<{ id: string }>).map((r) => r.id);
  if (!ids.length) return new Map();

  const [cmjRows, imtpRows, pairs] = await Promise.all([
    fetchAllPages<Record<string, unknown>>((from, to) =>
      fromSince(sb.from("vald_forcedecks_results")
        .select("microplayer_id, raw_test_id, test_timestamp, peak_force_n, jump_height_cm, rsi_mod, peak_power_w, relative_peak_power_w_kg, is_valid, test_type")
        .in("microplayer_id", ids))
        .order("test_timestamp", { ascending: false })
        .order("id", { ascending: true }) // a unique tie-break: every trial of a test shares one timestamp, so without it pages overlap and drop trials
        .range(from, to) as PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>,
    ).catch(() => [] as Record<string, unknown>[]),
    fetchAllPages<Record<string, unknown>>((from, to) =>
      fromSince(sb.from("vald_test_metrics")
        .select("microplayer_id, raw_test_id, test_timestamp, trial_number, metric_code, limb, value")
        .in("microplayer_id", ids)
        .eq("test_type", "IMTP")
        .in("metric_code", [...BATTERY_CODES.imtpPeakForce, IMTP_N_PER_KG, ...IMTP_RFD_50, ...BATTERY_CODES.imtpRfd100, ...BATTERY_CODES.imtpRfd200, ...IMTP_RFD_250, ...BATTERY_CODES.imtpForce100, ...BATTERY_CODES.imtpForce200, ...IMTP_SHORT_CODES]))
        .order("test_timestamp", { ascending: false })
        .order("id", { ascending: true }) // a unique tie-break: every trial of a test shares one timestamp, so without it pages overlap and drop trials
        .range(from, to) as PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>,
    ).catch(() => [] as Record<string, unknown>[]),
    // Only for the retests: the same test noise as My profile and the goal card.
    opts.retests ? loadTeamNoisePairs(sb, teamId, new Date().toISOString().slice(0, 10)) : Promise.resolve({}),
  ]);

  // CMJ: valid + CMJ family (test_type null or ~cmj), mirror buildRtpAssessment's filter.
  type CmjRow = { microplayer_id?: string | null; raw_test_id?: string | null; test_timestamp?: string | null; peak_force_n?: number | null; jump_height_cm?: number | null; rsi_mod?: number | null; peak_power_w?: number | null; relative_peak_power_w_kg?: number | null };
  const cmjValid = (cmjRows as Array<Record<string, unknown>>).filter((r) => r.is_valid !== false && (r.test_type == null || /cmj/i.test(String(r.test_type)))) as CmjRow[];
  const cmj = latestTrialMean(cmjValid, (r) => (typeof r.peak_force_n === "number" ? r.peak_force_n : null), () => true);
  // Jump height and RSI-mod of the same latest test (2026-12-07): the goal suggestion reads them for the jump gap.
  const cmjHeight = latestTrialMean(cmjValid, (r) => (typeof r.jump_height_cm === "number" ? r.jump_height_cm : null), () => true);
  const cmjRsi = latestTrialMean(cmjValid, (r) => (typeof r.rsi_mod === "number" ? r.rsi_mod : null), () => true);
  // Peak power, total and per kg, of the same latest test (relPower: the strength and power table). Shown only.
  const cmjPower = latestTrialMean(cmjValid, (r) => (typeof r.peak_power_w === "number" ? r.peak_power_w : null), () => true);
  const cmjRelPower = latestTrialMean(cmjValid, (r) => (typeof r.relative_peak_power_w_kg === "number" ? r.relative_peak_power_w_kg : null), () => true);
  // IMTP: prefer Trial limb (fall back to Both) — match the per-player extractor.
  // Peak force and the per-kg value come in one query (2026-11-23, brief §4a): each is read from its own metric codes.
  type ImtpRow = { microplayer_id?: string | null; raw_test_id?: string | null; test_timestamp?: string | null; trial_number?: number | null; metric_code?: string | null; limb?: string | null; value?: number | null };
  // Failed pulls (under 70 % of the test's best, battery IMTP_TRIAL_MIN_SHARE) are left out of every mean; counted per test for the page.
  const rejected = imtpRejectedTrials(imtpRows as ImtpRow[]);
  const imtpAll = imtpAcceptedTrialRows(imtpRows as ImtpRow[]);
  const latestImtpTest = new Map<string, string>();
  for (const r of imtpRows as ImtpRow[]) { const pid = String(r.microplayer_id ?? ""); if (pid && r.raw_test_id && !latestImtpTest.has(pid)) latestImtpTest.set(pid, String(r.raw_test_id)); }
  const byCodes = (codes: readonly string[]) => imtpAll.filter((r) => codes.includes(String(r.metric_code)));
  const trialMean = (rows: ImtpRow[]) => {
    const hasTrialByTest = new Set(rows.filter((r) => r.limb === "Trial").map((r) => String(r.raw_test_id)));
    return latestTrialMean(
      rows,
      (r) => (typeof r.value === "number" ? r.value : null),
      (r) => (hasTrialByTest.has(String(r.raw_test_id)) ? r.limb === "Trial" : r.limb === "Both"),
    );
  };
  const imtp = trialMean(byCodes(BATTERY_CODES.imtpPeakForce));
  const imtpRel = trialMean(byCodes([IMTP_N_PER_KG]));
  // RFD 0–50 / 0–100 / 0–200 / 0–250 ms (2026-12-04, the DSI page): context only, from the same test as the peak force.
  // Early RFD (0–50 / 0–100 ms) = the mean of the two best accepted tries, not of all (MicroPulse rule from our own data,
  // 2026-12-07 goal check). Jónatan, 4 Dec 2026, three accepted pulls (the failed fourth already left out):
  //   peak force   3,080 / 3,133 / 2,978 N    → within 5 % of each other
  //   RFD 0–100 ms 3,250 / 11,890 / 8,880 N/s → best is 3.7× the slowest
  //   RFD 0–50 ms  1,540 / 17,220 / 8,880 N/s → best is 11× the slowest
  // The pulls agree on how strong he is but not on how fast he starts: one slow start pulls the all-try mean down 23 %
  // (0–100 ms: 8,007 vs 10,385 N/s) and 29 % (0–50 ms: 9,213 vs 13,050) and could move him a third in the team.
  // Haff 2015 found time-band RFD reliable in a lab (CV < 4 %); our field pulls are not, hence the rule.
  const bestTwoMean = (rows: ImtpRow[]) => {
    const hasTrialByTest = new Set(rows.filter((r) => r.limb === "Trial").map((r) => String(r.raw_test_id)));
    const keep = rows.filter((r) => (hasTrialByTest.has(String(r.raw_test_id)) ? r.limb === "Trial" : r.limb === "Both"));
    const all = latestTrialMean(keep, (r) => (typeof r.value === "number" ? r.value : null), () => true);
    const latest = new Map<string, string>();
    for (const r of keep) { const pid = String(r.microplayer_id ?? ""); if (pid && r.raw_test_id && !latest.has(pid)) latest.set(pid, String(r.raw_test_id)); }
    const vals = new Map<string, number[]>();
    for (const r of keep) {
      const pid = String(r.microplayer_id ?? "");
      if (typeof r.value !== "number" || !Number.isFinite(r.value) || latest.get(pid) !== String(r.raw_test_id)) continue;
      (vals.get(pid) ?? vals.set(pid, []).get(pid)!).push(r.value);
    }
    for (const [pid, v] of vals) {
      const cur = all.get(pid);
      if (!cur || v.length < 2) continue;
      const top = [...v].sort((a, b) => b - a).slice(0, 2);
      all.set(pid, { ...cur, value: (top[0] + top[1]) / 2 });
    }
    return all;
  };
  const rfd50 = bestTwoMean(byCodes(IMTP_RFD_50));
  const rfd100 = bestTwoMean(byCodes(BATTERY_CODES.imtpRfd100));
  const rfd250 = trialMean(byCodes(IMTP_RFD_250));
  const f100 = trialMean(byCodes(BATTERY_CODES.imtpForce100));
  const f200 = trialMean(byCodes(BATTERY_CODES.imtpForce200));
  const rfd200 = trialMean(byCodes(BATTERY_CODES.imtpRfd200));
  // Share of the strength reached at 0.1 / 0.2 s (imtpShortTime): per pull of the latest test, then the mean. Shown only.
  const shortRows = new Map<string, ImtpRow[]>();
  for (const r of byCodes(IMTP_SHORT_CODES)) {
    const pid = String(r.microplayer_id ?? "");
    if (latestImtpTest.get(pid) === String(r.raw_test_id)) (shortRows.get(pid) ?? shortRows.set(pid, []).get(pid)!).push(r);
  }
  const sameTest = (m: Map<string, { value: number; date: string | null }>, id: string, date: string | null | undefined) => {
    const v = m.get(id);
    return v && date && v.date === date ? Math.round(v.value) : null;
  };

  const rowsOf = (rows: Record<string, unknown>[]) => {
    const by = new Map<string, Record<string, unknown>[]>();
    if (opts.retests) for (const r of rows) { const pid = String(r.microplayer_id ?? ""); (by.get(pid) ?? by.set(pid, []).get(pid)!).push(r); }
    return by;
  };
  const cmjOf = rowsOf(cmjRows), imtpOf = rowsOf(imtpRows);

  const out = new Map<string, DsiCoverageInput>();
  for (const id of ids) {
    const c = cmj.get(id);
    const i = imtp.get(id);
    out.set(id, {
      cmjPeakForceN: c?.value ?? null,
      cmjJumpHeightCm: c && cmjHeight.get(id)?.date === c.date ? Number(cmjHeight.get(id)!.value.toFixed(1)) : null,
      cmjRsiMod: c && cmjRsi.get(id)?.date === c.date ? Number(cmjRsi.get(id)!.value.toFixed(2)) : null,
      cmjPeakPowerW: c && cmjPower.get(id)?.date === c.date ? Math.round(cmjPower.get(id)!.value) : null,
      cmjRelPowerWkg: c && cmjRelPower.get(id)?.date === c.date ? Number(cmjRelPower.get(id)!.value.toFixed(1)) : null,
      imtpPeakForceN: i?.value ?? null,
      cmjTrialCount: c?.trialCount ?? null,
      imtpTrialCount: i?.trialCount ?? null,
      imtpTrialsLeftOut: i ? (rejected.get(latestImtpTest.get(id) ?? "")?.size ?? 0) : null,
      // Test dates (2026-11-17): only the goal suggestion reads them (12-month limit); the DSI read does not.
      cmjTestDate: c?.date ?? null,
      imtpTestDate: i?.date ?? null,
      // Same test as the peak force only (a per-kg value from another day is not mixed in).
      imtpRelNkg: i && imtpRel.get(id) && imtpRel.get(id)!.date === i.date ? Number(imtpRel.get(id)!.value.toFixed(1)) : null,
      imtpRfd50Ns: sameTest(rfd50, id, i?.date),
      imtpRfd100Ns: sameTest(rfd100, id, i?.date),
      imtpRfd200Ns: sameTest(rfd200, id, i?.date),
      imtpRfd250Ns: sameTest(rfd250, id, i?.date),
      imtpForce100N: sameTest(f100, id, i?.date),
      imtpForce200N: sameTest(f200, id, i?.date),
      imtpShort: i && shortRows.has(id) ? imtpShortFromRows(shortRows.get(id)!) : null,
      ...(opts.retests ? { retests: powerRetestsFrom(cmjTestsFromRows(cmjOf.get(id) ?? []), imtpTestsFromRows((imtpOf.get(id) ?? []) as ForceImtpRow[]), pairs) } : {}),
    });
  }
  return out;
}

/**
 * The same team read shared for 2 minutes (2026-12-04): the deficit ledger now needs the team's RFD thirds for every
 * player it reads, and a whole-team send reads the ledger once per player. Real server clients share one memo; any
 * other client (test mocks) gets its own. A failed read is not kept.
 */
const TEAM_MEMO_TTL_MS = 2 * 60 * 1000;
type TeamMemo = { at: number; p: Promise<Map<string, DsiCoverageInput>> };
const sharedTeamMemo = new Map<string, TeamMemo>();
const perClientTeamMemo = new WeakMap<object, Map<string, TeamMemo>>();
export async function loadDsiForTeamCached(sb: Sb, teamId: string, opts: { sinceIso?: string } = {}): Promise<Map<string, DsiCoverageInput>> {
  const key = opts.sinceIso ? `${teamId}|${opts.sinceIso}` : teamId;
  let store: Map<string, TeamMemo>;
  if (sb instanceof SupabaseClient) { if (sharedTeamMemo.size > 200) sharedTeamMemo.clear(); store = sharedTeamMemo; }
  else { store = perClientTeamMemo.get(sb as object) ?? new Map(); perClientTeamMemo.set(sb as object, store); }
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TEAM_MEMO_TTL_MS) return hit.p;
  const p = loadDsiForTeam(sb, teamId, opts);
  store.set(key, { at: Date.now(), p });
  p.catch(() => { if (store.get(key)?.p === p) store.delete(key); });
  return p;
}

/** The squad's valid DSI ratios (players with both terms) → tertile thresholds, or null if too few. With a date, only
 *  tests ≤ 12 months count — the daily session's own thirds (dsiRule), so every DSI badge matches the session. */
export function squadThresholdsFromMap(map: Map<string, DsiCoverageInput>, todayIso?: string): SquadDsiThresholds | null {
  if (todayIso) return squadDsiThresholds([...dsiFreshRatios(map, todayIso).values()].map((x) => x.ratio));
  const ratios: number[] = [];
  for (const v of map.values()) {
    if (typeof v.cmjPeakForceN === "number" && typeof v.imtpPeakForceN === "number" && v.imtpPeakForceN > 0) {
      ratios.push(v.cmjPeakForceN / v.imtpPeakForceN);
    }
  }
  return squadDsiThresholds(ratios);
}

/** The DSI goal suggestion for each player on the team (2026-11-17): the same squad read as the coach's DSI chip,
 *  tests within 12 months. Any failure → no suggestions (everything else works as before). */
export async function loadDsiGoalSuggestions(sb: Sb, teamId: string, todayIso: string): Promise<Map<string, GoalSuggestion>> {
  const out = new Map<string, GoalSuggestion>();
  try {
    // Speed (2026-12-06: this was the slow part of every goal-sheet open). Every reader below drops tests older than
    // 365 days, so only the last 366 days are read (the whole test history was paged in before); the same answer. And
    // the team read is shared for 2 minutes (loadDsiForTeamCached), so a squad opening the sheet reads it once.
    const since = new Date(Date.parse(`${todayIso}T00:00:00Z`) - (SUGGESTION_MAX_TEST_AGE_DAYS + 1) * 86_400_000).toISOString().slice(0, 10);
    const map = await loadDsiForTeamCached(sb, teamId, { sinceIso: since });
    const squad = squadThresholdsFromMap(map, todayIso);
    // The team's pull per kg (tests within 12 months), for the "strength test first" suggestion — the same cut-off the
    // session's max-strength emphasis uses (imtpTeamThirds), so the goal and the session agree.
    const imtpSquad = relForceTeamCutoff(map, todayIso);
    if (!squad && !imtpSquad) return out;
    // The team's strength × speed spread (2026-12-07): fast-early-force exception, middle-third profile, jump gap.
    const profile = teamProfileFrom(map.values(), todayIso);
    for (const [id, inp] of map) {
      const s = suggestGoalFromDsi(inp, squad, todayIso, imtpSquad, profile);
      if (s) out.set(id, s);
    }
  } catch {
    // no suggestions
  }
  return out;
}
