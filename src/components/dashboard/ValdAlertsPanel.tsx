"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { aggregateTrialsByTest, metricSeries, type TrialMetricRow } from "@/lib/micropulse/vald/trialAggregate";
import { CMJ_BASELINE_RULE, selectCmjBaseline, strengthRetestList, VALD_FLAG_WINDOW_DAYS } from "@/lib/micropulse/vald/flagFreshness";
import { isHipForceFrameTest } from "@/lib/micropulse/vald/groinStrength";
import { HIP_ABDUCTION, HIP_ADDUCTION, isAbductionOnlyRow } from "@/lib/micropulse/vald/hipPaddles";
import { useLang } from "@/lib/lang";
import { buildSquadCmjRead, type SquadCmjRead } from "@/lib/micropulse/vald/squadCmjRead";

type Props = {
  teamId: string | null;
  date: string;
};

type ValdSnapshotRow = {
  playerId: string;
  playerName: string;
  neuromuscularFlag: string | null;
  hamstringFlag: string | null;
  groinFlag: string | null;
  cmjFreshnessStatus: string | null;
  latestCmjAt: string | null;
  cmjScore: number | null;
  cmjBaseline: number | null;  // median jump height of the recent tests it may flag against
  returnMessage: { en: string; is: string } | null; // first test after a gap: plain comparison, no flag
  phase: PhaseSummary | null;  // CV-gated force-time phase read
  cmj: Record<string, unknown> | null; // explanation.cmj — worded by squadCmjRead / cmjFatigueRead
};

/** Clock time (HH:MM:SS) of a jump from its ISO timestamp; "–" if unparseable. */
function fmtClock(ts: string): string {
  if (!ts) return "–";
  const d = new Date(ts);
  return Number.isNaN(d.getTime())
    ? "–"
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** One individual jump (a single trial), shown when a player row is expanded. */
type CmjTrial = {
  jh: number | null;
  rsi: number | null;
  ttt: number | null;
  pf: number | null;
  asym: number | null;
  ts: string;
};

type CmjResult = {
  playerId: string;
  jumpHeightCm: number;
  rsiMod: number | null;
  relativePeakPowerWkg: number | null;
  timeToTakeoffMs: number | null;
  peakForceN: number | null;
  asymmetryPct: number | null;
  asymmetrySide: string | null;
  testTimestamp: string;
  /** Every jump behind the mean above (Claudino 2017 — the row value is the mean). */
  trials: CmjTrial[];
};

/**
 * Per-player CMJ force-time baseline (median of the tests selectCmjBaseline
 * allows, before the selected date). Force-time metrics (RSI-mod, contraction
 * time, peak force) are 2-4x more sensitive to residual neuromuscular fatigue
 * than jump height — Marques & Buchheit 2026, "Jump Height Lies".
 */
type CmjBaseline = {
  jumpHeightCm: number | null;
  rsiMod: number | null;
  contractionMs: number | null; // time-to-takeoff
  peakForceN: number | null;
  days: number;
};

function median(values: number[]): number | null {
  const xs = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

function num(value: unknown): number | null {
  return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
}

/** Latest NordBord (hamstring) or ForceFrame (groin/…) test for one player. */
type DeviceStrengthRow = {
  playerId: string;
  playerName: string;
  testType: string;
  movement: string | null;
  /** ForceFrame: "Adduction" / "Abduction" on the server-split hip rows, a CSV direction, or null. */
  direction: string | null;
  testTimestamp: string;
  leftN: number | null;
  rightN: number | null;
  asymPct: number | null;
  weakerSide: string | null;
};

/** Asymmetry from raw L/R peaks (ground truth) — legacy rows can store a
 *  spurious asymmetry_percent=0 even when L≠R; recompute when both peaks exist. */
function deriveDeviceAsym(left: number | null, right: number | null, storedPct: unknown): { pct: number | null; side: string | null } {
  if (left != null && right != null && Math.max(left, right) > 0) {
    return { pct: (Math.abs(left - right) / Math.max(left, right)) * 100, side: left <= right ? "left" : "right" };
  }
  return { pct: num(storedPct), side: null };
}

function asymTone(pct: number | null): string {
  if (pct == null) return "text-slate-400";
  if (pct >= 15) return "text-rose-600 font-semibold";
  if (pct >= 10) return "text-amber-600 font-semibold";
  return "text-emerald-600";
}

// ── CV-gated CMJ phase read (from the snapshot's explanation.cmj.phase) ────────
// Computed server-side in snapshot.ts with the Gathercole-2015 CV gate; the panel
// only renders it. Never re-classify here — the gate lives in one place.
type PhaseMetricRead = {
  metric: string;
  status: string; // insufficient | noise | worth-watching | real
  deltaPct: number | null;
  cvPct: number | null;
  thresholdPct: number | null;
  labelEn: string;
  labelIs: string;
};
type PhaseSummary = {
  available: boolean;
  worstRealMetric: string | null;
  messageEn: string;
  messageIs: string;
  metrics: PhaseMetricRead[];
};

function parsePhaseSummary(cmjExpl: Record<string, unknown> | null): PhaseSummary | null {
  const phase = (cmjExpl?.phase as Record<string, unknown> | null) ?? null;
  if (!phase) return null;
  const worst = (phase.worst_real as Record<string, unknown> | null) ?? null;
  const metricsRaw = Array.isArray(phase.metrics) ? (phase.metrics as Array<Record<string, unknown>>) : [];
  return {
    available: phase.available === true,
    worstRealMetric: worst ? String(worst.metric ?? "") || null : null,
    messageEn: String(phase.message_en ?? ""),
    messageIs: String(phase.message_is ?? ""),
    metrics: metricsRaw.map((m) => {
      const label = (m.label as Record<string, unknown> | null) ?? null;
      return {
        metric: String(m.metric ?? ""),
        status: String(m.status ?? ""),
        deltaPct: num(m.delta_percent),
        cvPct: num(m.effective_cv_percent),
        thresholdPct: num(m.threshold_percent),
        labelEn: String(label?.en ?? ""),
        labelIs: String(label?.is ?? ""),
      };
    }),
  };
}

type MetricDelta = { pct: number; tone: "good" | "bad" | "flat" };

/** Percentage change of a recent value vs a baseline, classified against the
 *  metric's direction-of-better. A change under 3% is treated as flat. */
function metricDelta(
  recent: number | null,
  base: number | null,
  higherIsBetter: boolean,
): MetricDelta | null {
  if (recent == null || base == null || base === 0) return null;
  const pct = ((recent - base) / Math.abs(base)) * 100;
  const worse = higherIsBetter ? pct < 0 : pct > 0;
  const tone: MetricDelta["tone"] = Math.abs(pct) < 3 ? "flat" : worse ? "bad" : "good";
  return { pct, tone };
}

const DELTA_TONE_CLASS: Record<MetricDelta["tone"], string> = {
  good: "text-emerald-600",
  bad: "text-rose-600",
  flat: "text-slate-400",
};


type ActivePlayer = {
  id: string;
  name: string;
};

/** A recent personal best (any discipline) for the coach summary strip. */
type PbRow = { playerId: string; metric: string; value: number; unit: string; improvement: number | null; achievedAt: string };

/** Short discipline label for a PB metric. */
const PB_METRIC_LABEL: Record<string, string> = {
  cmj_jump_height: "CMJ jump",
  nordic_peak_force: "Nordic",
  imtp_peak_force: "IMTP",
  sprint_10m: "10 m sprint",
  sprint_30m: "30 m sprint",
};

type CmjRequiredEntry = {
  playerId: string;
  playerName: string;
  reason: "protocol" | "neuromuscular" | "stale" | "missing";
};

function urgencyOrder(reason: CmjRequiredEntry["reason"]): number {
  return { neuromuscular: 0, protocol: 1, stale: 2, missing: 3 }[reason];
}

const REASON_META: Record<
  CmjRequiredEntry["reason"],
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  neuromuscular: { label: "Neuromuscular flag", bg: "bg-red-50",    text: "text-red-700",    dot: "bg-red-500",    border: "border-red-200" },
  protocol:      { label: "Protocol day",       bg: "bg-blue-50",   text: "text-blue-700",   dot: "bg-blue-500",   border: "border-blue-200" },
  stale:         { label: "CMJ stale (>7d)",    bg: "bg-amber-50",  text: "text-amber-700",  dot: "bg-amber-400",  border: "border-amber-200" },
  missing:       { label: "No CMJ baseline",    bg: "bg-slate-50",  text: "text-slate-500",  dot: "bg-slate-300",  border: "border-slate-200" },
};

// Groups in display order (excluding "missing" — handled separately)
const PRIORITY_GROUPS: CmjRequiredEntry["reason"][] = ["neuromuscular", "protocol", "stale"];

export default function ValdAlertsPanel({ teamId, date }: Props) {
  const [lang] = useLang();
  const [snapshots, setSnapshots]       = useState<ValdSnapshotRow[]>([]);
  const [cmjResults, setCmjResults]     = useState<CmjResult[]>([]);
  const [cmjBaselines, setCmjBaselines] = useState<Map<string, CmjBaseline>>(new Map());
  // player_id → most recent CMJ personal best (last 21d), for the coach 🏆 badge.
  const [cmjPbs, setCmjPbs] = useState<Map<string, { value: number; improvement: number | null; achievedAt: string }>>(new Map());
  // Every recent PB (all disciplines) for the summary strip (covers Nordic + IMTP).
  const [recentPbs, setRecentPbs] = useState<PbRow[]>([]);
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([]);
  const [nordbordRows, setNordbordRows] = useState<DeviceStrengthRow[]>([]);
  const [forceframeRows, setForceframeRows] = useState<DeviceStrengthRow[]>([]);
  const [mdDay, setMdDay]               = useState<string | null>(null);
  const [loading, setLoading]           = useState(true);
  const [syncing, setSyncing]           = useState(false);
  const [syncMsg, setSyncMsg]           = useState<string | null>(null);
  const [expandedCmj, setExpandedCmj]   = useState<string | null>(null);
  const [lastSquadJump, setLastSquadJump] = useState<string | null>(null);

  async function fetchData() {
    if (!teamId) { setLoading(false); return; }
    const supabase = getSupabaseClient();
    setLoading(true);
    // Start of the baseline window, running back from the selected date.
    const baselineWindowStart = (() => {
      const d = new Date(`${date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - CMJ_BASELINE_RULE.windowDays);
      return d.toISOString().slice(0, 10);
    })();
    // Recent CMJ personal bests (last 21 days) — badge the player's row when
    // they've just beaten their own jump-height record. Same table the player's
    // celebratory card + push read from.
    const pbWindowStart = (() => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 21); return d.toISOString(); })();
    const [snapshotRes, mdRes, playersRes, cmjRes, baselineRes, nordbordRes, forceframeRes, pbRes, lastJumpRes] = await Promise.all([
      supabase
        .from("vald_daily_player_snapshot")
        .select("microplayer_id, neuromuscular_flag, hamstring_flag, groin_flag, cmj_freshness_status, latest_cmj_at, cmj_score, explanation, players!inner(full_name)")
        .eq("team_id", teamId)
        .eq("snapshot_date", date),
      supabase
        .from("v_training_day_context_team")
        .select("md_day")
        .eq("team_id", teamId)
        .eq("date", date)
        .maybeSingle(),
      supabase
        .from("players")
        .select("id, full_name")
        .eq("team_id", teamId)
        .eq("is_active", true)
        .order("full_name"),
      // Today's CMJ trials per player — averaged per test below (Claudino 2017).
      supabase
        .from("vald_forcedecks_results")
        .select("microplayer_id, raw_test_id, jump_height_cm, rsi_mod, relative_peak_power_w_kg, time_to_takeoff_ms, peak_force_n, asymmetry_percent, asymmetry_side, test_timestamp")
        .eq("team_id", teamId)
        .eq("test_type", "CMJ")
        .gte("test_timestamp", `${date}T00:00:00`)
        .lte("test_timestamp", `${date}T23:59:59`)
        .not("microplayer_id", "is", null)
        .order("test_timestamp", { ascending: false }),
      // Baseline window — CMJ trials before the selected date, newest first so a
      // row cap can only cut tests too old to be used.
      supabase
        .from("vald_forcedecks_results")
        .select("microplayer_id, raw_test_id, jump_height_cm, rsi_mod, time_to_takeoff_ms, peak_force_n, test_timestamp")
        .eq("team_id", teamId)
        .eq("test_type", "CMJ")
        .gte("test_timestamp", `${baselineWindowStart}T00:00:00`)
        .lt("test_timestamp", `${date}T00:00:00`)
        .not("microplayer_id", "is", null)
        .not("jump_height_cm", "is", null)
        .order("test_timestamp", { ascending: false }),
      // NordBord (hamstring) — most recent tests per player, team-wide.
      supabase
        .from("vald_nordbord_results")
        .select("microplayer_id, test_type, test_timestamp, left_peak_force_n, right_peak_force_n, asymmetry_percent, players!inner(full_name)")
        .eq("team_id", teamId).eq("is_valid", true)
        .not("microplayer_id", "is", null)
        .lte("test_timestamp", `${date}T23:59:59`)
        .order("test_timestamp", { ascending: false }).limit(200),
      // ForceFrame — via a server route: a hip AD/AB test is stored as its STRONGER pad set only,
      // and the raw test that holds adduction (groin) and abduction apart is server-only.
      (async (): Promise<{ data: Array<Record<string, unknown>> }> => {
        try {
          const { data: sess } = await supabase.auth.getSession();
          const token = sess?.session?.access_token;
          const r = await fetch(
            `/api/coach/vald/forceframe-rows?teamId=${encodeURIComponent(teamId)}&date=${encodeURIComponent(date)}`,
            { headers: token ? { Authorization: `Bearer ${token}` } : {} },
          );
          const j = (await r.json()) as { ok?: boolean; rows?: Array<Record<string, unknown>> };
          return { data: j.ok && Array.isArray(j.rows) ? j.rows : [] };
        } catch {
          return { data: [] };
        }
      })(),
      supabase
        .from("player_test_personal_bests")
        .select("player_id, metric, value, unit, improvement, achieved_at")
        .eq("team_id", teamId)
        .gte("achieved_at", pbWindowStart)
        .order("achieved_at", { ascending: false }),
      // The squad's newest CMJ on or before the date — said when nobody jumped inside the window.
      supabase
        .from("vald_forcedecks_results")
        .select("test_timestamp")
        .eq("team_id", teamId)
        .eq("test_type", "CMJ")
        .lte("test_timestamp", `${date}T23:59:59`)
        .not("microplayer_id", "is", null)
        .order("test_timestamp", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    setLastSquadJump(((lastJumpRes.data as { test_timestamp?: string } | null)?.test_timestamp ?? "").slice(0, 10) || null);

    // Personal bests (all disciplines) in the window. `cmjPbs` (most-recent CMJ
    // PB per player) drives the inline 🏆 badge on the CMJ table; `recentPbs`
    // (every PB, all metrics) drives the summary strip that also surfaces Nordic
    // + IMTP, which have no per-player table in this panel.
    const pbMap = new Map<string, { value: number; improvement: number | null; achievedAt: string }>();
    const allPbs: PbRow[] = [];
    for (const row of ((pbRes.data ?? []) as Array<Record<string, unknown>>)) {
      const pid = String(row.player_id ?? ""); if (!pid) continue;
      const metric = String(row.metric ?? "");
      const rec: PbRow = { playerId: pid, metric, value: Number(row.value), unit: (row.unit as string | null) ?? "", improvement: row.improvement != null ? Number(row.improvement) : null, achievedAt: String(row.achieved_at ?? "") };
      allPbs.push(rec);
      if (metric === "cmj_jump_height" && !pbMap.has(pid)) pbMap.set(pid, { value: rec.value, improvement: rec.improvement, achievedAt: rec.achievedAt });
    }
    setCmjPbs(pbMap);
    setRecentPbs(allPbs);

    const mapped = ((snapshotRes.data ?? []) as Array<Record<string, unknown>>).map((row) => {
      const player = (row.players as Record<string, unknown> | null) ?? null;
      const expl = (row.explanation as Record<string, unknown> | null) ?? null;
      const cmjExpl = (expl?.cmj as Record<string, unknown> | null) ?? null;
      const baselineRaw = cmjExpl?.baseline;
      const cmjBaseline = typeof baselineRaw === "number" && Number.isFinite(baselineRaw) ? baselineRaw : null;
      const returnRead = (cmjExpl?.return_read as { message?: { en?: string; is?: string } } | null) ?? null;
      return {
        playerId: String(row.microplayer_id ?? ""),
        playerName: String(player?.full_name ?? "Player"),
        neuromuscularFlag: row.neuromuscular_flag ? String(row.neuromuscular_flag) : null,
        hamstringFlag: row.hamstring_flag ? String(row.hamstring_flag) : null,
        groinFlag: row.groin_flag ? String(row.groin_flag) : null,
        cmjFreshnessStatus: row.cmj_freshness_status ? String(row.cmj_freshness_status) : null,
        latestCmjAt: row.latest_cmj_at ? String(row.latest_cmj_at) : null,
        cmjScore: row.cmj_score != null ? Number(row.cmj_score) : null,
        cmjBaseline,
        returnMessage: returnRead?.message?.en && returnRead.message.is ? { en: returnRead.message.en, is: returnRead.message.is } : null,
        phase: parsePhaseSummary(cmjExpl),
        cmj: cmjExpl,
      };
    });

    // ── Today: the MEAN of each player's trials, not the best jump ────────
    // Claudino 2017 (151 studies): the trial mean is more fatigue-sensitive than
    // the best trial (the ~10:1 figure is not in the abstract; averaging shrinking noise is our reading).
    const todayRowsByPlayer = new Map<string, TrialMetricRow[]>();
    const sideByPlayer = new Map<string, { side: string | null; mag: number }>();
    for (const row of ((cmjRes.data ?? []) as Array<Record<string, unknown>>)) {
      const pid = String(row.microplayer_id ?? "");
      if (!pid) continue;
      const list = todayRowsByPlayer.get(pid) ?? [];
      list.push({
        rawTestId: (row.raw_test_id as string | null) ?? null,
        testTimestamp: String(row.test_timestamp ?? ""),
        metrics: {
          jh: num(row.jump_height_cm), rsi: num(row.rsi_mod), rpp: num(row.relative_peak_power_w_kg),
          ttt: num(row.time_to_takeoff_ms), pf: num(row.peak_force_n), asym: num(row.asymmetry_percent),
        },
      });
      todayRowsByPlayer.set(pid, list);
      const asym = num(row.asymmetry_percent);
      if (asym != null) {
        const prev = sideByPlayer.get(pid);
        if (!prev || Math.abs(asym) > prev.mag) {
          sideByPlayer.set(pid, { side: row.asymmetry_side ? String(row.asymmetry_side) : null, mag: Math.abs(asym) });
        }
      }
    }
    const todayResults: CmjResult[] = [];
    for (const [pid, rows] of todayRowsByPlayer) {
      const agg = aggregateTrialsByTest(rows, ["jh", "rsi", "rpp", "ttt", "pf", "asym"])[0];
      if (!agg || agg.metrics.jh == null) continue;
      // Every individual jump behind the mean, newest first — surfaced when the
      // coach expands the row so they can see all trials, not just the average.
      const trials: CmjTrial[] = rows
        .map((t) => ({
          jh: t.metrics.jh, rsi: t.metrics.rsi, ttt: t.metrics.ttt,
          pf: t.metrics.pf, asym: t.metrics.asym, ts: t.testTimestamp,
        }))
        .filter((t) => t.jh != null)
        .sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
      todayResults.push({
        playerId: pid,
        jumpHeightCm: agg.metrics.jh,
        rsiMod: agg.metrics.rsi,
        relativePeakPowerWkg: agg.metrics.rpp,
        timeToTakeoffMs: agg.metrics.ttt,
        peakForceN: agg.metrics.pf,
        asymmetryPct: agg.metrics.asym,
        asymmetrySide: sideByPlayer.get(pid)?.side ?? null,
        testTimestamp: agg.testTimestamp,
        trials,
      });
    }
    setCmjResults(todayResults.sort((a, b) => b.jumpHeightCm - a.jumpHeightCm));

    // ── Force-time baselines ─────────────────────────────────────────────
    // Per player: the MEAN of each test's valid trials (Claudino 2017), then the
    // median across the tests selectCmjBaseline allows, the same ones the flag
    // uses. No baseline after a gap. `days` now counts TESTS.
    const baselineRowsByPlayer = new Map<string, TrialMetricRow[]>();
    for (const row of ((baselineRes.data ?? []) as Array<Record<string, unknown>>)) {
      const pid = String(row.microplayer_id ?? "");
      const jh = num(row.jump_height_cm);
      if (!pid || jh == null) continue;
      const list = baselineRowsByPlayer.get(pid) ?? [];
      list.push({
        rawTestId: (row.raw_test_id as string | null) ?? null,
        testTimestamp: String(row.test_timestamp ?? ""),
        metrics: { jh, rsi: num(row.rsi_mod), ttt: num(row.time_to_takeoff_ms), pf: num(row.peak_force_n) },
      });
      baselineRowsByPlayer.set(pid, list);
    }
    const baselines = new Map<string, CmjBaseline>();
    for (const [pid, rows] of baselineRowsByPlayer) {
      const selection = selectCmjBaseline(`${date}T00:00:00Z`, aggregateTrialsByTest(rows, ["jh", "rsi", "ttt", "pf"]));
      if (selection.status !== "ready") continue;
      const aggs = selection.tests;
      baselines.set(pid, {
        jumpHeightCm: median(metricSeries(aggs, "jh")),
        rsiMod: median(metricSeries(aggs, "rsi")),
        contractionMs: median(metricSeries(aggs, "ttt")),
        peakForceN: median(metricSeries(aggs, "pf")),
        days: aggs.length,
      });
    }
    setCmjBaselines(baselines);

    // ── NordBord + ForceFrame: keep ALL rows (newest-first) so the grouped view
    //    can show latest-per-player AND expand a player's full history. ──────────
    const mapDeviceRows = (rows: Array<Record<string, unknown>>, withMovement: boolean): DeviceStrengthRow[] =>
      rows.map((row) => {
        const player = (row.players as Record<string, unknown> | null) ?? null;
        const leftN = num(row.left_peak_force_n);
        const rightN = num(row.right_peak_force_n);
        const a = deriveDeviceAsym(leftN, rightN, row.asymmetry_percent);
        return {
          playerId: String(row.microplayer_id ?? ""),
          playerName: String(player?.full_name ?? "Player"),
          testType: String(row.test_type ?? "Test"),
          movement: withMovement ? ((row.movement_pattern as string | null) ?? null) : null,
          direction: withMovement ? ((row.direction as string | null) ?? null) : null,
          testTimestamp: String(row.test_timestamp ?? ""),
          leftN, rightN,
          asymPct: a.pct == null ? null : Number(a.pct.toFixed(1)),
          weakerSide: a.side,
        };
      }).filter((r) => r.playerId);
    setNordbordRows(mapDeviceRows((nordbordRes.data ?? []) as Array<Record<string, unknown>>, false));
    setForceframeRows(mapDeviceRows((forceframeRes.data ?? []) as Array<Record<string, unknown>>, true));

    setSnapshots(mapped);
    setMdDay((mdRes.data as { md_day?: string | null } | null)?.md_day ?? null);
    setActivePlayers(
      ((playersRes.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
        id: String(p.id ?? ""),
        name: String(p.full_name ?? ""),
      }))
    );
    setLoading(false);
  }

  useEffect(() => { void fetchData(); }, [date, teamId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setSyncMsg("Ekki innskráður."); setSyncing(false); return; }
      const res = await fetch("/api/integrations/vald/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ dateFrom: date, dateTo: date, triggerSource: "MANUAL" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Sync mistókst");
      setSyncMsg("✓ Sync tókst — gögnin eru uppfærð");
      await fetchData();
    } catch (e: unknown) {
      setSyncMsg(`Villa: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSyncing(false);
    }
  }

  // ── Build CMJ Required list ─────────────────────────────────────────────
  const isProtocolDay = mdDay === "MD-2" || mdDay === "MD+1";
  const snapshotMap   = new Map(snapshots.map((s) => [s.playerId, s]));
  const cmjRequired: CmjRequiredEntry[] = [];
  const seen = new Set<string>();

  for (const s of snapshots) {
    if (s.neuromuscularFlag === "red" || s.neuromuscularFlag === "yellow") {
      cmjRequired.push({ playerId: s.playerId, playerName: s.playerName, reason: "neuromuscular" });
      seen.add(s.playerId);
    }
  }
  if (isProtocolDay) {
    for (const p of activePlayers) {
      if (!seen.has(p.id)) {
        cmjRequired.push({ playerId: p.id, playerName: p.name, reason: "protocol" });
        seen.add(p.id);
      }
    }
  }
  for (const s of snapshots) {
    if (!seen.has(s.playerId) && s.cmjFreshnessStatus === "stale") {
      cmjRequired.push({ playerId: s.playerId, playerName: s.playerName, reason: "stale" });
      seen.add(s.playerId);
    }
  }
  for (const p of activePlayers) {
    if (!seen.has(p.id) && !snapshotMap.has(p.id)) {
      cmjRequired.push({ playerId: p.id, playerName: p.name, reason: "missing" });
      seen.add(p.id);
    }
  }
  cmjRequired.sort((a, b) => urgencyOrder(a.reason) - urgencyOrder(b.reason) || a.playerName.localeCompare(b.playerName));

  // ── Group entries ──────────────────────────────────────────────────────
  const grouped = new Map<CmjRequiredEntry["reason"], CmjRequiredEntry[]>();
  for (const e of cmjRequired) {
    if (!grouped.has(e.reason)) grouped.set(e.reason, []);
    grouped.get(e.reason)!.push(e);
  }

  const urgentCount = (grouped.get("neuromuscular")?.length ?? 0)
    + (grouped.get("protocol")?.length ?? 0)
    + (grouped.get("stale")?.length ?? 0);
  const missingCount = grouped.get("missing")?.length ?? 0;

  // ── Injury alerts ──────────────────────────────────────────────────────
  const redNeuromuscular = snapshots.filter((s) => s.neuromuscularFlag === "red");
  const hamstringConcern = snapshots.filter((s) => s.hamstringFlag === "red" || s.hamstringFlag === "yellow");
  const groinConcern     = snapshots.filter((s) => s.groinFlag === "red" || s.groinFlag === "yellow");
  const hasInjuryAlerts  = hamstringConcern.length > 0 || groinConcern.length > 0;
  void redNeuromuscular; // shown in the squad verdict above, not repeated in the strength alerts

  const noValdData = !loading && snapshots.length === 0 && missingCount === activePlayers.length && urgentCount === 0;
  const nameByPlayerId = new Map(activePlayers.map((p) => [p.id, p.name]));

  // ── Old strength results ───────────────────────────────────────────────
  // A left/right gap on a test too old to call today's state: not an alert, a job to do.
  const retestNames = (rows: DeviceStrengthRow[], windowDays: number) =>
    strengthRetestList(rows, date, windowDays)
      .filter((e) => nameByPlayerId.has(e.playerId))
      .map((e) => `${nameByPlayerId.get(e.playerId)} (${lang === "IS" ? `${e.ageDays} d` : `${e.ageDays}d`})`);
  const hamstringRetest = retestNames(nordbordRows, VALD_FLAG_WINDOW_DAYS.nordbordDays);
  // Groin = the hip adduction/abduction test only; ankle/knee ForceFrame tests are not a groin retest.
  const groinRetest = retestNames(
    forceframeRows.filter((r) => isHipForceFrameTest({ test_type: r.testType, movement_pattern: r.movement }) && !isAbductionOnlyRow({ direction: r.direction, movement_pattern: r.movement })),
    VALD_FLAG_WINDOW_DAYS.forceframeDays,
  );
  const hasRetest = hamstringRetest.length > 0 || groinRetest.length > 0;

  // ── Squad fatigue read (verdict → facts → one row per recent jump) ──────
  const squadRead: SquadCmjRead = buildSquadCmjRead(
    activePlayers.map((p) => {
      const sn = snapshotMap.get(p.id);
      return { id: p.id, name: p.name, snap: sn ? { neuromuscularFlag: sn.neuromuscularFlag, latestCmjAt: sn.latestCmjAt, cmj: sn.cmj } : null };
    }),
    date,
    lastSquadJump,
  );

  return (
    <div className="space-y-4">

      {/* ── Neuromuscular fatigue (CMJ) — squad verdict → facts → each recent jump; today's trials; who to test ── */}
      <div className="rounded-xl border border-slate-100 bg-white shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Neuromuscular fatigue (CMJ)</h3>
            {isProtocolDay && mdDay && (
              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">{mdDay}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!loading && urgentCount > 0 && (
              <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                {urgentCount} required
              </span>
            )}
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              title="Sync VALD gögn núna"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors"
            >
              {syncing ? (
                <><span className="inline-block w-3 h-3 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" /> Syncing…</>
              ) : (
                <>↻ Sync VALD</>
              )}
            </button>
            <Link
              href="/settings/integrations/vald"
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
              title="VALD stillingar"
            >
              Stillingar →
            </Link>
          </div>
        </div>

        <div className="px-4 py-3 space-y-3">
          {loading && (
            <div className="flex items-center gap-2 py-3">
              <div className="w-4 h-4 rounded-full border-2 border-slate-200 border-t-indigo-600 animate-spin" />
              <span className="text-xs text-slate-400">Loading…</span>
            </div>
          )}

          {!loading && !teamId && (
            <p className="text-sm text-slate-400">No team context.</p>
          )}

          {/* Sync message */}
          {syncMsg && (
            <div className={`rounded-lg px-3 py-2 text-xs font-medium ${syncMsg.startsWith("Villa") ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>
              {syncMsg}
            </div>
          )}

          {!loading && teamId && !noValdData && <SquadFatigueRead read={squadRead} />}

          {/* CMJ Results — today's best jump per player from ForceDecks.
              Each metric is shown vs the player's own 42-day baseline.
              Force-time metrics (RSI-mod, contraction time, peak force) are
              far more sensitive to fatigue than jump height. */}
          {!loading && cmjResults.length > 0 && (() => {
            const snapshotMap = new Map(snapshots.map((s) => [s.playerId, s]));
            // Name resolution: the snapshot table is the primary source, but it
            // can be empty (not computed for this team/date) while CMJ results
            // still exist — then every row fell back to the raw microplayer_id
            // (a players.id UUID). Resolve via the loaded players list first so
            // names always show. (Fixes the "UUIDs instead of names" bug.)
            const nameById = new Map(activePlayers.map((p) => [p.id, p.name]));
            // Honesty: RSI-modified is the most fatigue-sensitive CMJ metric, but
            // VALD isn't sending it yet (0/731 rows). Say so plainly instead of
            // rows of silent "–". Confidence stays low until a squad's own RSI
            // baseline matures (< ~14 tests). null RSI ≠ athlete fine.
            const RSI_MATURE_TESTS = 14;
            const anyRsi = cmjResults.some((r) => r.rsiMod != null);
            const rsiBaselineTests = Array.from(cmjBaselines.values())
              .filter((b) => b.rsiMod != null)
              .reduce((max, b) => Math.max(max, b.days), 0);
            const rsiLowConfidence = anyRsi && rsiBaselineTests < RSI_MATURE_TESTS;
            return (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="w-2 h-2 rounded-full flex-shrink-0 bg-emerald-500" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Today&apos;s jumps · mean of trials, click for every trial</span>
                  <span className="ml-1 rounded-full bg-emerald-50 text-emerald-700 px-1.5 py-px text-[10px] font-bold">{cmjResults.length}</span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-100">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50">
                        <th className="px-3 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-400">Player</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">Jump</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">RSI-mod ⭐</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">Contraction ⭐</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">Peak force ⭐</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">Asym</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {cmjResults.map((r) => {
                        const snap = snapshotMap.get(r.playerId);
                        const name = snap?.playerName ?? nameById.get(r.playerId) ?? r.playerId;
                        const asymAbs = r.asymmetryPct != null ? Math.abs(r.asymmetryPct) : null;
                        const asymColor = asymAbs != null && asymAbs > 10 ? "text-amber-600 font-semibold" : "text-slate-500";

                        const base = cmjBaselines.get(r.playerId) ?? null;
                        const hasBaseline = base != null && base.days >= 3;
                        const jumpD   = hasBaseline ? metricDelta(r.jumpHeightCm, base!.jumpHeightCm, true)  : null;
                        const rsiD    = hasBaseline ? metricDelta(r.rsiMod, base!.rsiMod, true)              : null;
                        const contrD  = hasBaseline ? metricDelta(r.timeToTakeoffMs, base!.contractionMs, false) : null;
                        const forceD  = hasBaseline ? metricDelta(r.peakForceN, base!.peakForceN, true)      : null;

                        // "Jump Height Lies": jump height looks fine but a
                        // force-time metric has clearly regressed = hidden
                        // residual neuromuscular fatigue.
                        const jumpLooksFine = jumpD == null || jumpD.pct >= -5;
                        const forceTimeDegraded =
                          (rsiD?.tone === "bad" && Math.abs(rsiD.pct) >= 10) ||
                          (contrD?.tone === "bad" && Math.abs(contrD.pct) >= 10) ||
                          (forceD?.tone === "bad" && Math.abs(forceD.pct) >= 8);
                        const hiddenFatigue = hasBaseline && jumpLooksFine && forceTimeDegraded;

                        const open = expandedCmj === r.playerId;
                        // Plain read of today vs the player's own recent norm.
                        const badList: string[] = [];
                        if (hasBaseline) {
                          if (jumpD?.tone === "bad" && Math.abs(jumpD.pct) >= 5) badList.push("jump height");
                          if (rsiD?.tone === "bad" && Math.abs(rsiD.pct) >= 5) badList.push("RSI-mod");
                          if (contrD?.tone === "bad" && Math.abs(contrD.pct) >= 5) badList.push("contraction time");
                          if (forceD?.tone === "bad" && Math.abs(forceD.pct) >= 5) badList.push("peak force");
                        }
                        const readText = !hasBaseline
                          ? (snap?.returnMessage ? snap.returnMessage[lang === "IS" ? "is" : "en"] : "Not enough recent tests yet to compare today with the player's own level (needs 3 in the past 90 days, the last within 21 days).")
                          : hiddenFatigue
                            ? "Jump height looks normal, but a force-time metric has dropped vs the player's recent norm — possible hidden neuromuscular fatigue. Confirm before loading hard."
                            : badList.length
                              ? `Down vs the player's recent norm: ${badList.join(", ")}. Worth a look before a heavy session.`
                              : "In line with — or above — the player's recent norm. Looks fresh.";
                        const cmpRows: Array<{ label: string; today: string; norm: string; d: ReturnType<typeof metricDelta> }> = [
                          { label: "Jump height", today: `${r.jumpHeightCm.toFixed(1)} cm`, norm: base?.jumpHeightCm != null ? `${base.jumpHeightCm.toFixed(1)} cm` : "–", d: jumpD },
                          { label: "RSI-mod", today: r.rsiMod != null ? r.rsiMod.toFixed(2) : "–", norm: base?.rsiMod != null ? base.rsiMod.toFixed(2) : "–", d: rsiD },
                          { label: "Contraction time", today: r.timeToTakeoffMs != null ? `${r.timeToTakeoffMs.toFixed(0)} ms` : "–", norm: base?.contractionMs != null ? `${base.contractionMs.toFixed(0)} ms` : "–", d: contrD },
                          { label: "Peak force", today: r.peakForceN != null ? `${r.peakForceN.toFixed(0)} N` : "–", norm: base?.peakForceN != null ? `${base.peakForceN.toFixed(0)} N` : "–", d: forceD },
                        ];

                        return (
                          <Fragment key={r.playerId}>
                          <tr className="cursor-pointer hover:bg-slate-50/60" onClick={() => setExpandedCmj(open ? null : r.playerId)}>
                            <td className="px-3 py-2 font-medium text-slate-700">
                              <span className="inline-flex items-center gap-1.5">
                                {name}
                                <span className="text-[9px] text-indigo-500">{open ? "▴" : "▾"}</span>
                                {hiddenFatigue && (
                                  <span
                                    className="rounded bg-rose-100 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-rose-700"
                                    title="Jump height looks normal but force-time metrics have regressed vs the player's recent baseline — possible hidden neuromuscular fatigue."
                                  >
                                    ⚠ Hidden fatigue
                                  </span>
                                )}
                                {(() => {
                                  const pb = cmjPbs.get(r.playerId);
                                  // Badge only when THIS day's test is the PB, so the badge value
                                  // matches the row's jump ("he set a PB today"), not a stale one.
                                  if (!pb || pb.achievedAt.slice(0, 10) !== date) return null;
                                  const imp = pb.improvement != null ? ` +${pb.improvement.toFixed(1).replace(/\.0$/, "")} cm` : "";
                                  return (
                                    <span
                                      className="rounded bg-amber-100 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-amber-700"
                                      title={`Personal best — highest jump on record (${pb.value.toFixed(1).replace(/\.0$/, "")} cm${imp}), achieved ${pb.achievedAt.slice(0, 10)}. The player is notified in-app.`}
                                    >
                                      🏆 PB{imp}
                                    </span>
                                  );
                                })()}
                              </span>
                            </td>
                            <MetricCell value={`${r.jumpHeightCm.toFixed(1)} cm`} delta={jumpD} bold />
                            <MetricCell value={r.rsiMod != null ? r.rsiMod.toFixed(2) : "–"} delta={rsiD} />
                            <MetricCell value={r.timeToTakeoffMs != null ? `${r.timeToTakeoffMs.toFixed(0)} ms` : "–"} delta={contrD} />
                            <MetricCell value={r.peakForceN != null ? `${r.peakForceN.toFixed(0)} N` : "–"} delta={forceD} />
                            <td className={`px-3 py-2 text-right tabular-nums ${asymColor}`}>
                              {asymAbs != null ? `${asymAbs.toFixed(1)}%${r.asymmetrySide ? ` ${r.asymmetrySide[0]}` : ""}` : "–"}
                            </td>
                          </tr>

                          {open && (
                            <tr className="bg-slate-50/50">
                              <td colSpan={6} className="px-3 py-2.5">
                                <div className="mb-2 text-[11px] font-medium leading-snug text-slate-700">{readText}</div>
                                {hasBaseline ? (
                                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {cmpRows.map((cr) => {
                                      const dc = cr.d?.tone === "bad" ? "text-rose-600" : cr.d?.tone === "good" ? "text-emerald-600" : "text-slate-400";
                                      return (
                                        <div key={cr.label} className="rounded-md border border-slate-200 bg-white p-2 text-[10px]">
                                          <div className="font-semibold uppercase tracking-wide text-slate-400">{cr.label}</div>
                                          <div className="mt-0.5 text-slate-700">{cr.today} <span className="text-slate-400">vs μ {cr.norm}</span></div>
                                          {cr.d && <div className={`font-semibold tabular-nums ${dc}`}>{cr.d.pct >= 0 ? "+" : ""}{cr.d.pct.toFixed(0)}%</div>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : null}

                                {/* Every individual jump behind the mean — the coach asked to see all
                                    trials, not just the average. Best jump flagged for reference. */}
                                {r.trials.length > 0 && (() => {
                                  const bestJh = Math.max(...r.trials.map((t) => t.jh ?? -Infinity));
                                  return (
                                    <div className="mt-2.5">
                                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                        All jumps today ({r.trials.length})
                                        <span className="ml-1 font-normal normal-case text-slate-400">— the row above is the mean of these (Claudino 2017)</span>
                                      </div>
                                      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
                                        <table className="w-full text-[10px]">
                                          <thead>
                                            <tr className="border-b border-slate-100 text-left text-slate-400">
                                              <th className="px-2 py-1 font-medium">#</th>
                                              <th className="px-2 py-1 font-medium">Time</th>
                                              <th className="px-2 py-1 font-medium">Jump</th>
                                              <th className="px-2 py-1 font-medium">RSI-mod</th>
                                              <th className="px-2 py-1 font-medium">Contraction</th>
                                              <th className="px-2 py-1 font-medium">Peak force</th>
                                              <th className="px-2 py-1 font-medium">Asym</th>
                                            </tr>
                                          </thead>
                                          <tbody className="tabular-nums text-slate-600">
                                            {r.trials.map((t, i) => (
                                              <tr key={`${t.ts}-${i}`} className="border-b border-slate-50 last:border-0">
                                                <td className="px-2 py-1 text-slate-400">{i + 1}</td>
                                                <td className="px-2 py-1 text-slate-500">{fmtClock(t.ts)}</td>
                                                <td className="px-2 py-1 font-semibold text-slate-800">
                                                  {t.jh != null ? `${t.jh.toFixed(1)} cm` : "–"}
                                                  {t.jh != null && t.jh === bestJh && <span className="ml-1 text-[9px] font-medium text-emerald-600">best</span>}
                                                </td>
                                                <td className="px-2 py-1">{t.rsi != null ? t.rsi.toFixed(2) : "–"}</td>
                                                <td className="px-2 py-1">{t.ttt != null ? `${t.ttt.toFixed(0)} ms` : "–"}</td>
                                                <td className="px-2 py-1">{t.pf != null ? `${t.pf.toFixed(0)} N` : "–"}</td>
                                                <td className="px-2 py-1">{t.asym != null ? `${Math.abs(t.asym).toFixed(1)}%` : "–"}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  );
                                })()}

                                <div className="mt-2 text-[9px] leading-snug text-slate-400">
                                  Baseline μ = median of the player&apos;s last tests in the past 90 days{base?.days != null ? ` (${base.days} tests)` : ""}, the last within 21 days (a coaching rule). Force-time metrics (RSI-mod, contraction time, peak force) come from VALD /trials and are read on the player&apos;s own norm — they catch residual neuromuscular fatigue jump height alone can miss (Gathercole 2015).
                                </div>
                              </td>
                            </tr>
                          )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                  ⭐ Force-time metrics. Each value is the mean of the player&apos;s trials (Claudino 2017), shown vs their own
                  42-day baseline (median of per-test trial means). Jump height alone can stay flat while force-time metrics —
                  RSI-mod, contraction time, peak force — reveal residual neuromuscular fatigue 2-4× more sensitively (Marques &amp; Buchheit 2026).
                </p>
                {/* Honest RSI state — never a silent row of dashes. The blocker is
                    NOT a VALD HUB toggle (RSI already exists in VALD); the sync now
                    pulls the full per-trial result set, so RSI fills in on its own. */}
                {!anyRsi && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-snug text-amber-900">
                    <strong>RSI-modified not available yet · RSI-modified ekki tiltækt enn.</strong>{" "}
                    The synced VALD result set isn&apos;t carrying RSI-modified or time-to-takeoff yet, so it can&apos;t be shown or
                    derived. Nothing to configure — the sync now pulls the full per-trial result set from VALD and this fills in
                    automatically once those metrics arrive.
                    <span className="text-amber-700"> (VALD skilar ekki RSI-modified enn — fyllist sjálfkrafa þegar full niðurstaða kemur; ekkert að stilla.)</span>
                  </div>
                )}
                {rsiLowConfidence && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-snug text-slate-500">
                    <strong>Low confidence</strong> — RSI-modified baseline is still thin (&lt; {RSI_MATURE_TESTS} tests).
                    Read the trend, not a single value, until more tests accrue.
                  </div>
                )}

                {/* ── CV-gated force-time PHASE read ─────────────────────────────
                    HOW the jump was produced. Each metric only flags a move beyond
                    its own measurement noise (Gathercole 2015 CV gate, computed in
                    snapshot.ts). Headline = worst `real` per player; numbers + CV +
                    citation behind the toggle. Honest empty state when phase columns
                    aren't populated. */}
              </div>
            );
          })()}

          {/* No VALD data at all — friendly setup state */}
          {!loading && noValdData && (
            <div className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-5 text-center space-y-1">
              <p className="text-sm font-medium text-slate-600">No VALD data connected</p>
              <p className="text-xs text-slate-400">
                CMJ baselines will appear here once VALD force plate data is synced for this team.
              </p>
            </div>
          )}

          {/* All good */}
          {!loading && !noValdData && cmjRequired.length === 0 && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2.5 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <span className="text-xs text-emerald-700 font-medium">All CMJ data current — no tests required today.</span>
            </div>
          )}

          {/* Priority groups: neuromuscular / protocol / stale */}
          {!loading && PRIORITY_GROUPS.some((r) => grouped.get(r)?.length) ? (
            <div className="border-t border-slate-100 pt-3 text-[11px] font-bold uppercase tracking-wide text-slate-500">Who to jump-test today</div>
          ) : null}
          {!loading && PRIORITY_GROUPS.map((reason) => {
            const entries = grouped.get(reason);
            if (!entries?.length) return null;
            const m = REASON_META[reason];
            return (
              <div key={reason}>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${m.dot}`} />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{m.label}</span>
                  <span className={`ml-1 rounded-full px-1.5 py-px text-[10px] font-bold ${m.bg} ${m.text}`}>{entries.length}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entries.map((e) => (
                    <span key={e.playerId} className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${m.bg} ${m.text} ${m.border}`}>
                      {e.playerName}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Missing / no baseline — collapsible */}
          {!loading && missingCount > 0 && !noValdData && (
            <details className="group">
              <summary className="flex cursor-pointer select-none list-none items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-300 flex-shrink-0" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">No CMJ baseline</span>
                <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-bold text-slate-500">{missingCount}</span>
                <svg className="ml-auto w-3 h-3 text-slate-300 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
                </svg>
              </summary>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(grouped.get("missing") ?? []).map((e) => (
                  <span key={e.playerId} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-500">
                    {e.playerName}
                  </span>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>

      {/* ── Recent personal bests (all disciplines) ─────────────────────────
          Celebratory strip so the coach sees who just beat their own record —
          covers CMJ, Nordic and IMTP (the last two have no per-player table
          here). Same data the player's push + in-app card read from. */}
      {!loading && recentPbs.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-emerald-50 px-4 py-3 shadow-sm">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="text-sm" aria-hidden>🏆</span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Recent personal bests</span>
            <span className="text-[10px] text-amber-700/70">· last 21 days</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentPbs.map((pb, i) => {
              const label = PB_METRIC_LABEL[pb.metric] ?? pb.metric;
              // Times (s): two decimals, and the improvement is time taken off (faster), so "−".
              const dec = pb.unit === "s" ? 2 : pb.unit === "cm" ? 1 : 0;
              const v = pb.value.toFixed(dec).replace(/\.0$/, "");
              const imp = pb.improvement != null ? ` ${pb.unit === "s" ? "−" : "+"}${pb.improvement.toFixed(dec).replace(/\.0$/, "")}` : "";
              return (
                <span
                  key={`${pb.playerId}-${pb.metric}-${i}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white/70 px-2.5 py-1 text-[12px]"
                  title={`${pb.achievedAt.slice(0, 10)} · the player is notified in-app`}
                >
                  <span className="font-semibold text-emerald-900">{nameByPlayerId.get(pb.playerId) ?? "Player"}</span>
                  <span className="text-emerald-700/70">{label}</span>
                  <span className="font-bold tabular-nums text-emerald-900">{v} {pb.unit}{imp ? <span className="text-emerald-600">{imp}</span> : null}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Hamstring & groin strength (NordBord · ForceFrame) — less frequent tests, folded below the fatigue read ── */}
      {!loading ? (
        <details open={hamstringConcern.length > 0 || groinConcern.length > 0} className="group rounded-xl border border-slate-100 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-800">Hamstring &amp; groin strength <span className="font-normal text-slate-400">· NordBord · ForceFrame</span></span>
              <span className="block text-[11.5px] text-slate-500">
                {hasInjuryAlerts
                  ? `${hamstringConcern.length + groinConcern.length} current left/right alert${hamstringConcern.length + groinConcern.length === 1 ? "" : "s"}`
                  : hasRetest
                    ? `No current alerts · ${hamstringRetest.length + groinRetest.length} old test${hamstringRetest.length + groinRetest.length === 1 ? "" : "s"} need a retest`
                    : "No current alerts"} · latest test per player
              </span>
            </span>
            <span className="shrink-0 text-[12px] font-medium text-[#2740e6]"><span className="group-open:hidden">Show ▾</span><span className="hidden group-open:inline">Hide ▴</span></span>
          </summary>
          <div className="space-y-4 border-t border-slate-100 p-3">
      {/* ── NordBord & ForceFrame card — latest strength test per player ──── */}
      {!loading && (nordbordRows.length > 0 || forceframeRows.length > 0) && (
        <div className="rounded-xl border border-slate-100 bg-white shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-800">NordBord &amp; ForceFrame</h3>
            <span className="text-[11px] text-slate-400">{lang === "IS" ? "Styrkur vinstri/hægri og munur · nýjasta próf hvers leikmanns" : "Left/right strength and gap · latest test per player"}</span>
          </div>
          <div className="px-4 py-3 space-y-4">
            {nordbordRows.length > 0 && (
              <DeviceStrengthGroups lang={lang} keyPrefix="nb" heading={lang === "IS" ? "NordBord — Aftanlæri (Nordic)" : "NordBord — Hamstring (Nordic)"} rows={nordbordRows} />
            )}
            {forceframeRows.length > 0 && (
              <DeviceStrengthGroups lang={lang} keyPrefix="ff" heading={lang === "IS" ? "ForceFrame — mjöðm, ökkli o.fl." : "ForceFrame — hip, ankle and others"} rows={forceframeRows} showMovement groupByTest />
            )}
            <p className="text-[10px] leading-snug text-slate-400">
              {lang === "IS"
                ? "Munur vinstri og hægri reiknaður úr hámarkskrafti (undir 10% grænt, 10–15% gult, 15% eða meira rautt — línur MicroPulse; algeng flagglína, ekki sannreynd mörk; Parkinson 2021). Munur einn og sér jók ekki hættu á meiðslum í aftanlæri (Opar 2015) né nára (Vigneswaran 2025); lítill styrkur gerði það (Opar 2015, Quintana-Cepedal 2025). Þessi próf eru sjaldgæfari en CMJ, svo hér sést nýjasta prófið hjá hverjum leikmanni."
                : "Left/right gap worked out from peak force (under 10% green, 10–15% amber, 15% or more red — MicroPulse’s lines; a common flag line, not a validated cut-off; Parkinson 2021). A gap on its own did not raise the risk of hamstring injury (Opar 2015) or groin injury (Vigneswaran 2025); low strength did (Opar 2015, Quintana-Cepedal 2025). These tests are less frequent than CMJ, so this shows each player’s latest test."}
            </p>
          </div>
        </div>
      )}

      {/* ── VALD Injury Alerts card ──────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-100 bg-white shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-800">VALD Test Alerts</h3>
          {!loading && hasInjuryAlerts && (
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              Attention
            </span>
          )}
        </div>

        <div className="px-4 py-3 space-y-2">
          {loading && (
            <p className="text-xs text-slate-400 py-1">Loading…</p>
          )}

          {!loading && !hasInjuryAlerts && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2.5 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <span className="text-xs text-emerald-700 font-medium">
                {hasRetest
                  ? (lang === "IS" ? "Engar núverandi viðvaranir, en styrkpróf eru of gömul til að lesa í dag." : "No current alerts, but some strength tests are too old to read today.")
                  : "No injury alerts today."}
              </span>
            </div>
          )}

          {!loading && hasInjuryAlerts && (
            <>
              <InjuryAlertRow
                color="text-amber-700"
                dot="bg-amber-400"
                title="Hamstring L/R gap ≥10%"
                names={hamstringConcern.map((s) => s.playerName)}
              />
              <InjuryAlertRow
                color="text-amber-700"
                dot="bg-amber-400"
                title="Groin L/R gap ≥10%"
                names={groinConcern.map((s) => s.playerName)}
              />
            </>
          )}

          {!loading && hasRetest && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="text-xs font-semibold text-slate-700">{lang === "IS" ? "Þarf að prófa aftur" : "Needs a new test"}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                {lang === "IS"
                  ? "Síðasta próf sýndi 10%+ mun á hægri og vinstri en er of gamalt til að segja til um stöðuna í dag. Nýtt próf hreinsar þetta."
                  : "The last test showed a 10%+ left/right gap but is too old to say anything about today. A new test clears this."}
              </p>
              {hamstringRetest.length > 0 && (
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-medium">{lang === "IS" ? "Aftanlæri" : "Hamstring"}: </span>{hamstringRetest.join(", ")}
                </p>
              )}
              {groinRetest.length > 0 && (
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-medium">{lang === "IS" ? "Nári" : "Groin"}: </span>{groinRetest.join(", ")}
                </p>
              )}
              <p className="mt-1 text-[10px] leading-snug text-slate-400">
                {lang === "IS"
                  ? `Of gamalt: aftanlæri eftir ${VALD_FLAG_WINDOW_DAYS.nordbordDays} daga, nári eftir ${VALD_FLAG_WINDOW_DAYS.forceframeDays} daga (þjálfunarregla). Styrkur: Opar 2015 (aftanlæri), Quintana-Cepedal 2025 (nári).`
                  : `Too old: hamstring after ${VALD_FLAG_WINDOW_DAYS.nordbordDays} days, groin after ${VALD_FLAG_WINDOW_DAYS.forceframeDays} days (a coaching rule). Strength: Opar 2015 (hamstring), Quintana-Cepedal 2025 (groin).`}
              </p>
            </div>
          )}
        </div>
      </div>

          </div>
        </details>
      ) : null}
    </div>
  );
}

function fmtDeviceDate(ts: string): string {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? "–" : d.toLocaleDateString("is-IS", { day: "numeric", month: "short", year: "numeric" });
}

function AsymCell({ pct, side }: { pct: number | null; side: string | null }) {
  return (
    <td className={`px-3 py-2 text-right tabular-nums ${asymTone(pct)}`}>
      {pct != null ? `${pct.toFixed(1)}%${side ? ` ${side[0].toUpperCase()}` : ""}` : "–"}
    </td>
  );
}

/**
 * NordBord / ForceFrame strength, grouped by test type (ForceFrame has several —
 * Hip AD/AB, Ankle…). Within each test one row per player = their LATEST test,
 * sorted worst-asymmetry first. A player with more than one test shows a chevron;
 * clicking expands their full history (all tests of that type, newest first).
 */
/** Group title for a ForceFrame test: the hip test is split into adduction (groin) and abduction. */
function deviceGroupTitle(testType: string, direction: string | null, is: boolean): string {
  if (!direction) return testType;
  if (direction === HIP_ADDUCTION) return `${testType} · ${is ? "aðfærsla (nári)" : "adduction (groin)"}`;
  if (direction === HIP_ABDUCTION) return `${testType} · ${is ? "fráfærsla" : "abduction"}`;
  return `${testType} · ${direction}`;
}

function DeviceStrengthGroups({
  lang, keyPrefix, heading, rows, showMovement, groupByTest,
}: { lang: string; keyPrefix: string; heading: string; rows: DeviceStrengthRow[]; showMovement?: boolean; groupByTest?: boolean }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const is = lang === "IS";

  // Group rows by test type + direction (or one group). Rows arrive newest-first.
  const groups = new Map<string, DeviceStrengthRow[]>();
  for (const r of rows) {
    const key = groupByTest ? deviceGroupTitle(r.testType, r.direction, is) : "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const cols = 4 + (showMovement ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{heading}</div>
      {[...groups.entries()].map(([testType, groupRows]) => {
        // Per player: newest-first list. Latest = [0], history = whole list.
        const byPlayer = new Map<string, DeviceStrengthRow[]>();
        for (const r of groupRows) {
          if (!byPlayer.has(r.playerId)) byPlayer.set(r.playerId, []);
          byPlayer.get(r.playerId)!.push(r);
        }
        const players = [...byPlayer.entries()]
          .map(([pid, list]) => ({ pid, latest: list[0], history: list }))
          .sort((a, b) => (b.latest.asymPct ?? -1) - (a.latest.asymPct ?? -1));

        return (
          <div key={testType || "all"}>
            {groupByTest && (
              <div className="mb-1 text-[11px] font-semibold text-slate-600">
                {testType} <span className="font-normal text-slate-400">· {players.length} {is ? "leikmenn" : "players"}</span>
              </div>
            )}
            <div className="overflow-x-auto rounded-lg border border-slate-100">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    <th className="px-3 py-1.5 text-left">{is ? "Leikmaður" : "Player"}</th>
                    {showMovement && <th className="px-3 py-1.5 text-left">{is ? "Próf" : "Test"}</th>}
                    <th className="px-3 py-1.5 text-right">{is ? "Vinstri" : "Left"}</th>
                    <th className="px-3 py-1.5 text-right">{is ? "Hægri" : "Right"}</th>
                    <th className="px-3 py-1.5 text-right">{is ? "Munur V/H" : "L/R gap"}</th>
                    <th className="px-3 py-1.5 text-right">{is ? "Dags." : "Date"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {players.map(({ pid, latest, history }) => {
                    const rowKey = `${keyPrefix}:${testType}:${pid}`;
                    const hasHistory = history.length > 1;
                    const open = expanded === rowKey;
                    return (
                      <Fragment key={rowKey}>
                        <tr
                          className={`${hasHistory ? "cursor-pointer" : ""} hover:bg-slate-50/60`}
                          onClick={hasHistory ? () => setExpanded(open ? null : rowKey) : undefined}
                        >
                          <td className="px-3 py-2 font-medium text-slate-700">
                            <span className="inline-flex items-center gap-1.5">
                              {latest.playerName}
                              {hasHistory && (
                                <span className="rounded-full bg-slate-100 px-1.5 py-px text-[9px] font-semibold text-slate-500">
                                  {history.length} {is ? "próf" : history.length === 1 ? "test" : "tests"} {open ? "▴" : "▾"}
                                </span>
                              )}
                            </span>
                          </td>
                          {showMovement && <td className="px-3 py-2 text-slate-500">{latest.movement ?? latest.testType}</td>}
                          <td className="px-3 py-2 text-right tabular-nums text-slate-700">{latest.leftN != null ? `${latest.leftN.toFixed(0)} N` : "–"}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-700">{latest.rightN != null ? `${latest.rightN.toFixed(0)} N` : "–"}</td>
                          <AsymCell pct={latest.asymPct} side={latest.weakerSide} />
                          <td className="px-3 py-2 text-right text-[10px] text-slate-400">{fmtDeviceDate(latest.testTimestamp)}</td>
                        </tr>
                        {open && history.map((h, i) => (
                          <tr key={`${rowKey}:h${i}`} className="bg-slate-50/50 text-slate-500">
                            <td className="px-3 py-1.5 pl-8 text-[11px]">
                              {i === 0 ? (is ? "Nýjasta" : "Latest") : `${is ? "Próf" : "Test"} ${history.length - i}`}
                            </td>
                            {showMovement && <td className="px-3 py-1.5 text-[11px]">{h.movement ?? h.testType}</td>}
                            <td className="px-3 py-1.5 text-right tabular-nums text-[11px]">{h.leftN != null ? `${h.leftN.toFixed(0)} N` : "–"}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-[11px]">{h.rightN != null ? `${h.rightN.toFixed(0)} N` : "–"}</td>
                            <AsymCell pct={h.asymPct} side={h.weakerSide} />
                            <td className="px-3 py-1.5 text-right text-[10px] text-slate-400">{fmtDeviceDate(h.testTimestamp)}</td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  })}
                  {players.length === 0 && (
                    <tr><td colSpan={cols} className="px-3 py-2 text-slate-400">–</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MetricCell({ value, delta, bold }: { value: string; delta: MetricDelta | null; bold?: boolean }) {
  return (
    <td className="px-3 py-2 text-right tabular-nums align-top">
      <div className={bold ? "font-bold text-emerald-700" : "text-slate-600"}>{value}</div>
      {delta != null && (
        <div className={`text-[10px] font-semibold ${DELTA_TONE_CLASS[delta.tone]}`}>
          {delta.pct >= 0 ? "+" : ""}{delta.pct.toFixed(1)}%
        </div>
      )}
    </td>
  );
}

/**
 * CV-gated force-time PHASE read. Layered: (0) headline = players with a `real`
 * change in plain language; (1) the "within normal limits" / honest empty state;
 * (2) per-metric numbers, CV gate and citation behind "Show phase details" — the
 * S&C surface. The gate itself is computed once, server-side, in snapshot.ts.
 */
function InjuryAlertRow({ title, names, color, dot }: { title: string; names: string[]; color: string; dot: string }) {
  if (!names.length) return null;
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 flex items-start gap-2">
      <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${dot}`} />
      <div>
        <span className={`text-xs font-semibold ${color}`}>{title}: </span>
        <span className="text-xs text-slate-600">{names.join(", ")}</span>
      </div>
    </div>
  );
}

const SQUAD_TONE: Record<SquadCmjRead["tone"], { box: string; text: string }> = {
  down: { box: "border-[#e6b6a6] bg-[#fbf3f0]", text: "text-[#72291c]" },
  watch: { box: "border-[#e9c983] bg-[#fdf8ee]", text: "text-[#7c5210]" },
  ok: { box: "border-[#b0d6bd] bg-[#f1f8f3]", text: "text-[#145233]" },
  none: { box: "border-slate-200 bg-slate-50", text: "text-slate-700" },
};
const ROW_DOT: Record<string, string> = { down: "bg-[#a83e28]", watch: "bg-[#de9328]", ok: "bg-[#1c7a4a]", no_baseline: "bg-slate-300" };
const SQUAD_STATUS_LABEL: Record<string, string> = { real: "Real change", "worth-watching": "Watch", noise: "Within noise", insufficient: "Too few tests" };
const SQUAD_STATUS_CLASS: Record<string, string> = { real: "text-[#a83e28] font-semibold", "worth-watching": "text-[#b06a12] font-semibold", noise: "text-slate-500", insufficient: "text-slate-400" };
const fmtPct = (v: number | null) => (v == null ? "–" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`);
/** vs his usual when there is one; else this jump's own value, greyed (no usual to compare with yet). */
const cell = (pct: number | null, raw: number | null, fmt: (v: number) => string): ReactNode =>
  pct != null ? fmtPct(pct) : raw != null ? <span className="text-slate-400">{fmt(raw)}</span> : "–";

/** Layer 0 + 1 + the per-player rows: the squad verdict, 2–3 plain facts, then each player who jumped inside the CMJ
 *  window (worst first) with jump / contraction time / RSI vs his usual; a row opens to the CV-gated phase table. */
function SquadFatigueRead({ read }: { read: SquadCmjRead }) {
  const [open, setOpen] = useState<string | null>(null);
  const tone = SQUAD_TONE[read.tone];
  return (
    <div className="space-y-3">
      <div className={`rounded-lg border px-3.5 py-3 ${tone.box}`}>
        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Squad read (rules)</div>
        <p className={`font-display mt-0.5 text-[16px] font-bold leading-snug ${tone.text}`}>{read.verdict}</p>
        <ul className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">
          {read.facts.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </div>

      {read.rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-100">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-3 py-1.5 text-left">Player</th>
                <th className="px-3 py-1.5 text-left">Last jump</th>
                <th className="px-3 py-1.5 text-right">Jump height<span className="block font-normal normal-case tracking-normal">vs usual</span></th>
                <th className="px-3 py-1.5 text-right">Contraction time<span className="block font-normal normal-case tracking-normal">vs usual</span></th>
                <th className="px-3 py-1.5 text-right">RSI-mod<span className="block font-normal normal-case tracking-normal">vs usual</span></th>
                <th className="px-3 py-1.5 text-left">Read</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {read.rows.map((r) => {
                const isOpen = open === r.id;
                const ctBad = r.ctStatus === "real" && (r.ctPct ?? 0) > 0;
                return (
                  <Fragment key={r.id}>
                    <tr className="cursor-pointer hover:bg-slate-50/60" onClick={() => setOpen(isOpen ? null : r.id)}>
                      <td className="px-3 py-2 font-medium text-slate-700">
                        <span className="inline-flex items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${ROW_DOT[r.read.tone] ?? "bg-slate-300"}`} aria-hidden />
                          {r.name}
                          <span className="text-[9px] text-[#2740e6]">{isOpen ? "▴" : "▾"}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-500">{r.read.latestDate ?? "–"}</td>
                      <td className={`px-3 py-2 text-right tabular-nums ${r.read.tone === "down" ? "font-semibold text-[#a83e28]" : r.read.tone === "watch" ? "font-semibold text-[#b06a12]" : "text-slate-700"}`}>{cell(r.jumpPct, r.read.values.jumpCm, (v) => `${v.toFixed(1)} cm`)}</td>
                      <td className={`px-3 py-2 text-right tabular-nums ${ctBad ? "font-semibold text-[#a83e28]" : "text-slate-700"}`}>{cell(r.ctPct, r.read.values.ctMs, (v) => `${Math.round(v)} ms`)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">{cell(r.rsiPct, r.read.values.rsiMod, (v) => v.toFixed(2))}</td>
                      <td className="px-3 py-2 text-slate-600">{r.read.tone === "no_baseline" ? (r.read.baselineStatus === "no_prior" ? "First jump — no usual yet" : "Building his usual") : r.realChange ? `${r.realChange} moved beyond noise` : r.read.tone === "ok" ? "In his usual range" : "Below his usual"}</td>
                    </tr>
                    {isOpen ? (
                      <tr className="bg-slate-50/50">
                        <td colSpan={6} className="px-3 py-2.5">
                          <p className="text-[12px] font-semibold text-slate-800">{r.read.verdict}</p>
                          <ul className="mt-0.5 space-y-0.5 text-[11.5px] text-slate-600">
                            {r.read.facts.map((f) => <li key={f}>{f}</li>)}
                          </ul>
                          {r.read.metrics.length ? (
                            <div className="mt-2 overflow-x-auto rounded-md border border-slate-200 bg-white">
                              <table className="w-full text-[11px]">
                                <thead>
                                  <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-400">
                                    <th className="px-2 py-1 text-left font-semibold">Jump measure</th>
                                    <th className="px-2 py-1 text-right font-semibold">vs his usual</th>
                                    <th className="px-2 py-1 text-right font-semibold">Needs to move</th>
                                    <th className="px-2 py-1 text-right font-semibold">Read</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {r.read.metrics.map((m) => (
                                    <tr key={m.key} className="border-t border-slate-50">
                                      <td className="px-2 py-1 text-slate-600">{m.label}</td>
                                      <td className="px-2 py-1 text-right tabular-nums text-slate-600">{fmtPct(m.deltaPct)}</td>
                                      <td className="px-2 py-1 text-right tabular-nums text-slate-400">{m.thresholdPct == null ? "–" : `±${m.thresholdPct.toFixed(1)}%`}</td>
                                      <td className={`px-2 py-1 text-right ${SQUAD_STATUS_CLASS[m.status] ?? "text-slate-500"}`}>{SQUAD_STATUS_LABEL[m.status] ?? m.status}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : null}
                          <Link href={`/coach/force-plate?player=${encodeURIComponent(r.id)}`} className="mt-2 inline-block text-[11px] font-medium text-[#2740e6]">Open his VALD Assessment →</Link>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="text-[10px] leading-snug text-slate-400">
        Each player against his own recent jumps (mean of the session&apos;s trials, Claudino 2017). Contraction time and RSI react to
        fatigue that jump height can hide (Marques &amp; Buchheit 2026), but they are noisier, so a measure only counts when it moves
        more than its own measurement noise (Gathercole 2015); FT:CT after Cormack, Newton &amp; McGuigan 2008. A signal beside the
        readiness colour — never the colour.
      </p>
    </div>
  );
}
