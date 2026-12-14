/**
 * Team HR read — the single data-gather behind BOTH the Load & RPE tab's
 * HrLoadCrossCheckCard and the Heart Rate Intelligence page, so the two can never
 * disagree about belt coverage, per-player divergence, or zone distribution.
 *
 * It reads the belt HR (player_external_load_daily), the sRPE cross-check
 * (session_rpe_entries), the roster (players, incl. the configured hr_max), runs the
 * pure `computeHrLoad` engine per player, and carries the latest belt session's
 * distribution + %HRmax for display. Effective %HRmax = Catapult's own
 * pct_*_heart_rate when present, else computed from the athlete's configured hr_max —
 * so setting HRmax fills the gap when OpenField's value is absent. Never fabricated:
 * no belt / no hr_max → null, not 0.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeHrLoad, hrZoneDistribution, estimateHrMax, matchIntensityAnchor,
  type HrLoadRead, type HrLoadRow, type HrBand, type HrMaxSource, type MatchIntensityRead,
} from "./index";
import { fetchAllPages } from "@/lib/supabasePaginate";

export const HR_WINDOW_DAYS = 28;
/**
 * How far back the "highest beat seen" HRmax looks (user-approved 2026-12-02). A 28-day window misses every max
 * effort in the off-season; a year holds the pre-season tests and the matches. Field peaks (Yo-Yo IR, matches) match
 * a lab HRmax (Krustrup 2003), and a measured max beats any age formula for one player (Cicone 2018: ±15 bpm).
 */
export const HRMAX_PEAK_WINDOW_DAYS = 365;

export interface PlayerHrRead {
  playerId: string;
  name: string;
  position: string | null;
  read: HrLoadRead;
  /** 8-band distribution of the player's latest belt session (display only). */
  dist: HrBand[];
  /** Coach-set max HR (bpm) from players.hr_max — null when not set. */
  hrMax: number | null;
  /** HRmax actually used for %HRmax, via the provenance ladder (set > observed peak > age estimate). */
  effectiveHrMax: number | null;
  /** Where effectiveHrMax came from — labelled honestly on the surface. */
  hrMaxSource: HrMaxSource;
  /** Latest belt session's HR summary + effective %HRmax (Catapult ?? from effectiveHrMax). */
  latestHr: { date: string; avgHr: number | null; maxHr: number | null; pctAvg: number | null; pctMax: number | null } | null;
  /** Bangsbo match-intensity anchor for the latest session — null unless HRmax is calibrated. */
  matchIntensity: MatchIntensityRead | null;
}

export interface TeamHrReads {
  reads: PlayerHrRead[];  // players with belt HR, sorted by name
  rosterCount: number;    // active roster size (the "N of M wore the belt" denominator)
  windowDays: number;
  /** Per-date team-average HR series over the window (sparkline + the "usual" norm). */
  teamHrTrend: TeamHrTrendDay[];
}

/** One belt day's squad-average HR — the sparkline point + the norm ingredient. */
export interface TeamHrTrendDay {
  date: string;
  avgBpm: number | null;   // mean of avg_heart_rate across the players on a belt that day
  peakBpm: number | null;  // highest max_heart_rate that day
  playerCount: number;     // players with an avg HR that day
}

/** Player who spent the most time in the high-intensity bands in the latest session. */
export interface SessionDriver {
  playerId: string;
  name: string;
  position: string | null;
  highMinutes: number;         // minutes in bands 6–8 in the latest session
  pctAvgHrMax: number | null;  // his avg %HRmax — only when HRmax is calibrated (set/observed)
}

/** Aggregated "how hard was the last team session" — display only, personal-norm untouched. */
export interface TeamSessionSummary {
  date: string;              // the most recent belt date (the "session")
  playerCount: number;       // players who wore a belt on that date
  totalMinutes: number;      // summed belt minutes across those players
  tiers: { key: "low" | "mod" | "high"; minutes: number; pct: number }[];
  avgHrBpm: number | null;   // mean of avg_heart_rate across the players (bpm)
  peakHrBpm: number | null;  // highest max_heart_rate seen in the session (bpm)
  avgPctHrMax: number | null;// mean %HRmax across players with any HRmax (set / seen / age estimate)
  calibratedCount: number;   // of those, how many have a set or seen HRmax
  estimatedCount: number;    // of those, how many use the age estimate (Tanaka 2001) — labelled on the surface
  drivers: SessionDriver[];  // who pushed the intensity (top few by high-band minutes)
}

const SESSION_TIERS: { key: "low" | "mod" | "high"; bands: number[] }[] = [
  { key: "low", bands: [1, 2, 3] },
  { key: "mod", bands: [4, 5] },
  { key: "high", bands: [6, 7, 8] },
];
const HIGH_BANDS = [6, 7, 8];

/**
 * Aggregate a flat list of belt samples into a per-date team-average HR series (mean of
 * each day's avg HR, plus the day's peak and a headcount). Sorted ascending. Pure — the
 * sparkline and the "usual" norm both read from this, so they can never drift.
 */
export function aggregateTeamHrTrend(
  samples: Array<{ date: string; avgHr: number | null; maxHr: number | null }>,
): TeamHrTrendDay[] {
  const byDate = new Map<string, { sum: number; n: number; peak: number | null }>();
  for (const s of samples) {
    if (!s.date) continue;
    let e = byDate.get(s.date);
    if (!e) { e = { sum: 0, n: 0, peak: null }; byDate.set(s.date, e); }
    if (s.avgHr != null) { e.sum += s.avgHr; e.n += 1; }
    if (s.maxHr != null) e.peak = Math.max(e.peak ?? 0, s.maxHr);
  }
  return [...byDate.entries()]
    .map(([date, e]) => ({ date, avgBpm: e.n ? Math.round(e.sum / e.n) : null, peakBpm: e.peak, playerCount: e.n }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Summarise the most recent team session from already-loaded reads: the newest belt
 * date across the squad, the players who wore a belt THAT day, their aggregated
 * low/moderate/high band time, the team's mean avg HR (bpm), and the mean %HRmax over
 * only the calibrated players (a coach-set or observed HRmax — never an age estimate, so
 * the team %HRmax can't be inflated by a guess). Pure; returns null when no belt data.
 */
export function summarizeLatestTeamSession(reads: PlayerHrRead[]): TeamSessionSummary | null {
  const withSession = reads.filter((r) => r.latestHr && r.dist.length > 0);
  if (withSession.length === 0) return null;
  const date = withSession.reduce((mx, r) => (r.latestHr!.date > mx ? r.latestHr!.date : mx), withSession[0].latestHr!.date);
  const onDate = withSession.filter((r) => r.latestHr!.date === date);
  if (onDate.length === 0) return null;

  const tierSeconds: Record<"low" | "mod" | "high", number> = { low: 0, mod: 0, high: 0 };
  for (const r of onDate) {
    for (const t of SESSION_TIERS) {
      for (const b of t.bands) tierSeconds[t.key] += r.dist[b - 1]?.timeS ?? 0;
    }
  }
  const totalSeconds = tierSeconds.low + tierSeconds.mod + tierSeconds.high;
  const tiers = SESSION_TIERS.map((t) => ({
    key: t.key,
    minutes: Math.round(tierSeconds[t.key] / 60),
    pct: totalSeconds > 0 ? Math.round((tierSeconds[t.key] / totalSeconds) * 100) : 0,
  }));

  const avgHrs = onDate.map((r) => r.latestHr!.avgHr).filter((v): v is number => v != null);
  const maxHrs = onDate.map((r) => r.latestHr!.maxHr).filter((v): v is number => v != null);
  // The team figure counts age-estimated HRmax too (user-approved 2026-12-02): an age formula is fair for a group
  // mean (Tanaka 2001, ~7 bpm mean error) though not for one player (±15 bpm, Cicone 2018). How many are estimates is
  // shown beside it. Per-player figures (pill, drivers, match anchor) still need a set or seen HRmax.
  const withPct = onDate.filter((r) => r.hrMaxSource !== "none" && r.latestHr!.pctAvg != null);
  const pctVals = withPct.map((r) => r.latestHr!.pctAvg as number);
  const measured = withPct.filter((r) => r.hrMaxSource === "set" || r.hrMaxSource === "observed").length;

  // Who pushed the intensity — the players with the most time in the high bands (6–8)
  // in this session. Top 3 with any high-band time; a plain "who drove it" read.
  const drivers: SessionDriver[] = onDate
    .map((r) => {
      // Only a calibrated HRmax (set/observed) yields a comparable %HRmax — an age
      // estimate is withheld, exactly like the per-player pill and the team figure.
      const calibrated = r.hrMaxSource === "set" || r.hrMaxSource === "observed";
      return {
        playerId: r.playerId,
        name: r.name,
        position: r.position,
        highMinutes: Math.round(HIGH_BANDS.reduce((a, b) => a + (r.dist[b - 1]?.timeS ?? 0), 0) / 60),
        pctAvgHrMax: calibrated ? r.latestHr!.pctAvg : null,
      };
    })
    .filter((d) => d.highMinutes > 0)
    .sort((a, b) => b.highMinutes - a.highMinutes)
    .slice(0, 3);

  return {
    date,
    playerCount: onDate.length,
    totalMinutes: Math.round(totalSeconds / 60),
    tiers,
    avgHrBpm: avgHrs.length ? Math.round(avgHrs.reduce((a, b) => a + b, 0) / avgHrs.length) : null,
    peakHrBpm: maxHrs.length ? Math.max(...maxHrs) : null,
    avgPctHrMax: pctVals.length ? Math.round(pctVals.reduce((a, b) => a + b, 0) / pctVals.length) : null,
    calibratedCount: measured,
    estimatedCount: pctVals.length - measured,
    drivers,
  };
}

const numOf = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);

function windowStartISO(windowDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - windowDays);
  return d.toISOString().slice(0, 10);
}

/** Whole years from an ISO date_of_birth to today; null if absent/unparseable. */
export function ageFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

/**
 * HRmax provenance ladder: a coach-set value wins; otherwise take the HIGHER of the
 * observed belt peak and the age estimate (HRmax can't sit below a genuinely observed
 * beat, and the formula is only an estimate). An age estimate is a fallback, never a
 * measured value — the caller must NOT let it lift the calibration confidence gate.
 */
export function resolveHrMax(
  coachSet: number | null,
  observedPeak: number | null,
  estimate: number | null,
): { effective: number | null; source: HrMaxSource } {
  if (coachSet != null) return { effective: coachSet, source: "set" };
  if (observedPeak != null && (estimate == null || observedPeak >= estimate)) {
    return { effective: observedPeak, source: "observed" };
  }
  if (estimate != null) return { effective: estimate, source: "estimated" };
  return { effective: null, source: "none" };
}

/**
 * Effective %HRmax: from the player's HRmax on our ladder (set > highest seen in a year > age estimate) first, so the
 * figure follows the coach's choice. Catapult's own % uses the HRmax in OpenField (often its 220 − age default, which
 * overestimates young athletes) — only a fallback when we hold no HRmax.
 */
export function effectivePct(raw: number | null, hr: number | null, hrMax: number | null): number | null {
  if (hrMax && hrMax > 0 && hr != null) return Math.round((hr / hrMax) * 100);
  return raw;
}

export async function loadHrForTeam(
  sb: SupabaseClient,
  teamId: string,
  opts: { windowDays?: number } = {},
): Promise<TeamHrReads> {
  const windowDays = opts.windowDays ?? HR_WINDOW_DAYS;
  const start = windowStartISO(windowDays);

  // load + rpe are team-wide over `windowDays` (28d) — page past the 1000-row cap.
  const peakStart = windowStartISO(HRMAX_PEAK_WINDOW_DAYS);
  const [playersRes, loadRows, rpeRows, teamRes, peakRows] = await Promise.all([
    sb.from("players").select("id, full_name, position, hr_max, date_of_birth").eq("team_id", teamId).eq("is_active", true),
    fetchAllPages<Record<string, unknown>>((from, to) =>
      sb.from("player_external_load_daily")
        .select("player_id, date, hr_zone_1_time_s, hr_zone_2_time_s, hr_zone_3_time_s, hr_zone_4_time_s, hr_zone_5_time_s, hr_zone_6_time_s, hr_zone_7_time_s, hr_zone_8_time_s, hr_zone_1_avg_bpm, hr_zone_2_avg_bpm, hr_zone_3_avg_bpm, hr_zone_4_avg_bpm, hr_zone_5_avg_bpm, hr_zone_6_avg_bpm, hr_zone_7_avg_bpm, hr_zone_8_avg_bpm, avg_heart_rate, max_heart_rate, pct_max_heart_rate, pct_avg_heart_rate")
        .eq("team_id", teamId).gte("date", start)
        .order("date", { ascending: true }).order("player_id").order("source").range(from, to)),
    fetchAllPages<Record<string, unknown>>((from, to) =>
      sb.from("session_rpe_entries").select("player_id, session_date, session_load")
        .eq("team_id", teamId).gte("session_date", start)
        .order("session_date", { ascending: true }).order("id").range(from, to)),
    sb.from("teams").select("gender").eq("id", teamId).maybeSingle(),
    // Belt days only (max HR set) over a year — for the "highest beat seen" HRmax.
    fetchAllPages<Record<string, unknown>>((from, to) =>
      sb.from("player_external_load_daily").select("player_id, date, max_heart_rate")
        .eq("team_id", teamId).gte("date", peakStart).not("max_heart_rate", "is", null)
        .order("date", { ascending: true }).order("player_id", { ascending: true }).order("source").range(from, to)),
  ]);

  // Team gender drives the age-formula choice (Gulati for women, else Tanaka). "M"/"F".
  const teamSex = ((teamRes.data as { gender?: string | null } | null)?.gender ?? null) as "M" | "F" | null;

  const meta = new Map<string, { name: string; position: string | null; hrMax: number | null; age: number | null }>();
  for (const p of (playersRes.data ?? []) as Array<Record<string, unknown>>) {
    meta.set(String(p.id), {
      name: String(p.full_name ?? "Player"),
      position: (p.position as string | null) ?? null,
      hrMax: numOf(p.hr_max),
      age: ageFromDob((p.date_of_birth as string | null) ?? null),
    });
  }

  // player → date → the engine row (+ raw HR fields for the latest-session display)
  const byPlayerDate = new Map<string, Map<string, HrLoadRow>>();
  const ensure = (pid: string, date: string): HrLoadRow => {
    let m = byPlayerDate.get(pid);
    if (!m) { m = new Map(); byPlayerDate.set(pid, m); }
    let r = m.get(date);
    if (!r) { r = { date, srpeLoad: null, hrZonesSec: [], pctMaxHr: null }; m.set(date, r); }
    return r;
  };
  const latestByPlayer = new Map<string, { date: string; zonesSec: Array<number | null>; bpm: Array<number | null>; avgHr: number | null; maxHr: number | null; pctAvgRaw: number | null; pctMaxRaw: number | null }>();
  // Highest belt-observed HR over the last year (HRMAX_PEAK_WINDOW_DAYS, filled from peakRows) — an empirical
  // HRmax proxy (best when a genuine maximal effort was captured).
  const peakByPlayer = new Map<string, number>();
  // Flat belt samples for the per-date team-average HR trend (sparkline + norm).
  const trendSamples: Array<{ date: string; avgHr: number | null; maxHr: number | null }> = [];

  for (const row of loadRows as Array<Record<string, unknown>>) {
    const pid = String(row.player_id ?? ""); const date = String(row.date ?? "").slice(0, 10);
    if (!pid || !date) continue;
    const zonesSec = [1, 2, 3, 4, 5, 6, 7, 8].map((b) => numOf(row[`hr_zone_${b}_time_s`]));
    const bpm = [1, 2, 3, 4, 5, 6, 7, 8].map((b) => numOf(row[`hr_zone_${b}_avg_bpm`]));
    const avgHr = numOf(row.avg_heart_rate);
    const maxHr = numOf(row.max_heart_rate);
    const pctMaxRaw = numOf(row.pct_max_heart_rate);
    const pctAvgRaw = numOf(row.pct_avg_heart_rate);

    const r = ensure(pid, date);
    r.hrZonesSec = zonesSec;
    r.pctMaxHr = pctMaxRaw; // Catapult's own %HRmax gates confidence directly; app-derived %HRmax is applied via the ladder below.
    // A belt sample = any HR (zone time or an avg HR). Feeds the team trend.
    if (zonesSec.some((v) => v !== null) || avgHr != null) trendSamples.push({ date, avgHr, maxHr });
    if (zonesSec.some((v) => v !== null)) {
      const prev = latestByPlayer.get(pid);
      if (!prev || date > prev.date) latestByPlayer.set(pid, { date, zonesSec, bpm, avgHr, maxHr, pctAvgRaw, pctMaxRaw });
    }
  }
  const teamHrTrend = aggregateTeamHrTrend(trendSamples);
  for (const row of peakRows as Array<Record<string, unknown>>) {
    const pid = String(row.player_id ?? ""); const m = numOf(row.max_heart_rate);
    if (pid && m != null) peakByPlayer.set(pid, Math.max(peakByPlayer.get(pid) ?? 0, m));
  }

  // Resolve each player's effective HRmax + provenance, and let a MEASURED/OBSERVED
  // HRmax (never a mere age estimate) lift the calibration gate when Catapult sent no
  // %HRmax of its own — by stamping the latest belt session's %HRmax onto its row.
  const hrMaxByPlayer = new Map<string, { effective: number | null; source: HrMaxSource }>();
  for (const [pid, info] of meta) {
    const resolved = resolveHrMax(info.hrMax, peakByPlayer.get(pid) ?? null, estimateHrMax(info.age, teamSex));
    hrMaxByPlayer.set(pid, resolved);
    if ((resolved.source === "set" || resolved.source === "observed") && resolved.effective) {
      const latest = latestByPlayer.get(pid);
      const m = byPlayerDate.get(pid);
      const gateRow = latest ? m?.get(latest.date) : undefined;
      if (gateRow && gateRow.pctMaxHr == null && latest?.maxHr != null) {
        gateRow.pctMaxHr = Math.round((latest.maxHr / resolved.effective) * 100);
      }
    }
  }

  for (const row of rpeRows as Array<Record<string, unknown>>) {
    const pid = String(row.player_id ?? ""); const date = String(row.session_date ?? "").slice(0, 10);
    if (!pid || !date) continue;
    const load = numOf(row.session_load); if (load == null) continue;
    const r = ensure(pid, date);
    r.srpeLoad = (r.srpeLoad ?? 0) + load;
  }

  const reads: PlayerHrRead[] = [];
  for (const [pid, m] of byPlayerDate) {
    const read = computeHrLoad([...m.values()]);
    if (!read.dataCoverage.hasHr) continue;
    const info = meta.get(pid);
    const hrMax = info?.hrMax ?? null;
    const { effective: effectiveHrMax, source: hrMaxSource } = hrMaxByPlayer.get(pid) ?? { effective: null, source: "none" as HrMaxSource };
    const latest = latestByPlayer.get(pid);
    const dist = latest ? hrZoneDistribution(latest.zonesSec, latest.bpm) : [];
    const latestHr = latest
      ? {
          date: latest.date,
          avgHr: latest.avgHr,
          maxHr: latest.maxHr,
          pctAvg: effectivePct(latest.pctAvgRaw, latest.avgHr, effectiveHrMax),
          pctMax: effectivePct(latest.pctMaxRaw, latest.maxHr, effectiveHrMax),
        }
      : null;
    const matchIntensity = latestHr
      ? matchIntensityAnchor({ bands: dist, effectiveHrMax, hrMaxSource, meanPctHrMax: latestHr.pctAvg, peakPctHrMax: latestHr.pctMax })
      : null;
    reads.push({ playerId: pid, name: info?.name ?? "Player", position: info?.position ?? null, read, dist, hrMax, effectiveHrMax, hrMaxSource, latestHr, matchIntensity });
  }
  reads.sort((a, b) => a.name.localeCompare(b.name));

  return { reads, rosterCount: meta.size, windowDays, teamHrTrend };
}
