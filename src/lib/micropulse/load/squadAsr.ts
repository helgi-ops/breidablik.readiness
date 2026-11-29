/**
 * The squad's Anaerobic Speed Reserve in one table (pure, client-safe).
 *
 * Every number comes from the same routines as the player's own Conditioning profile, so a row here always
 * matches that player's card: MAS = the newest max-run test (`newestMasRun`), ASR + the %ASR speeds + the
 * squad position from `computeAnaerobicSpeedReserve`, confidence from `buildSpeedZones`. No new rule.
 *
 * Players without a number are listed with the reason (no MAS test / no top speed / top speed not above MAS),
 * never estimated. Descriptive — never the readiness colour.
 */

import type { Bi, Confidence } from "./peakPeriod";
import { computeAnaerobicSpeedReserve, ASR_CITATION } from "./criticalSpeed";
import { buildSpeedZones, type MasSource, type MssSource } from "./speedZones";
import { newestMasRun, type MasRunCandidate } from "./masFromRuns";
import { masSourceLabel } from "@/lib/micropulse/periodization/fitnessTestRead";

export type AsrMissing = "no_mas" | "no_mss" | "mss_not_above_mas";

export interface SquadAsrInput {
  masRunsByPlayer: Map<string, MasRunCandidate[]>;
  mssByPlayer: Map<string, number>;
  mssFromSprintTest: Set<string>;
  gpsSessionsByPlayer: Map<string, number>;
}

export interface SquadAsrRow {
  playerId: string;
  name: string;
  masKmh: number | null;
  masSource: MasSource | null;
  masLabel: Bi | null;
  masEstimated: boolean;
  masDate: string | null;
  mssKmh: number | null;
  mssSource: MssSource | null;
  asrKmh: number | null;
  /** Speeds at 25 / 50 / 75 % of the reserve above MAS (km/h). */
  at25: number | null; at50: number | null; at75: number | null;
  percentile: number | null;
  profile: Bi | null;
  confidence: Confidence | null;
  missing: AsrMissing | null;
}

export interface SquadAsrRead {
  rows: SquadAsrRow[];
  summary: {
    players: number;
    withAsr: number;
    medianAsr: number | null;
    minAsr: number | null;
    maxAsr: number | null;
    largest: { name: string; asrKmh: number } | null;
    smallest: { name: string; asrKmh: number } | null;
    missing: Record<AsrMissing, string[]>;
    /** Which tests the MAS values came from (count + newest date), most used first. */
    masTests: Array<{ source: MasSource; label: Bi; estimated: boolean; n: number; latestDate: string | null }>;
    mssSprintTests: number;
    mssGps: number;
  };
  citation: string;
  caveat: Bi;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The squad ASR pool behind the percentile — like-for-like: every player on the team with a MAS run and a
 *  top speed above it (the same pool the player's profile uses). */
export function squadAsrPool(data: SquadAsrInput): number[] {
  const pool: number[] = [];
  for (const [pid, runs] of data.masRunsByPlayer) {
    const mas = newestMasRun(runs)?.masKmh ?? null, mss = data.mssByPlayer.get(pid);
    if (mas != null && mss != null && mss > mas) pool.push(mss - mas);
  }
  return pool;
}

function median(a: number[]): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2);
  return r1(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

export function buildSquadAsr(players: Array<{ id: string; name: string }>, data: SquadAsrInput): SquadAsrRead {
  const pool = squadAsrPool(data);
  const squadAsr = pool.length >= 2 ? pool : undefined;
  let caveat: Bi = { en: "", is: "" };

  const rows: SquadAsrRow[] = players.map((p) => {
    const run = newestMasRun(data.masRunsByPlayer.get(p.id) ?? []);
    const mss = data.mssByPlayer.get(p.id) ?? null;
    const sprint = data.mssFromSprintTest.has(p.id);
    const label = run ? masSourceLabel(run.source) : null;
    const base: SquadAsrRow = {
      playerId: p.id, name: p.name,
      masKmh: run ? r1(run.masKmh) : null, masSource: run?.source ?? null, masLabel: label?.label ?? null,
      masEstimated: label?.estimated ?? false, masDate: run?.date ?? null,
      mssKmh: mss != null ? r1(mss) : null, mssSource: mss != null ? (sprint ? "sprint_test" : "gps_season_max") : null,
      asrKmh: null, at25: null, at50: null, at75: null, percentile: null, profile: null, confidence: null,
      missing: !run ? "no_mas" : mss == null ? "no_mss" : null,
    };
    if (!run || mss == null) return base;
    const asr = computeAnaerobicSpeedReserve({ masKmh: run.masKmh, mssKmh: mss, squadAsr });
    if (!asr) return { ...base, missing: "mss_not_above_mas" };
    caveat = asr.caveat;
    const at = (f: number) => asr.anchors.find((a) => a.pctAsr === f)?.kmh ?? null;
    const zones = buildSpeedZones({
      masKmh: run.masKmh, masSource: run.source,
      mssKmh: mss, mssSource: sprint ? "sprint_test" : "gps_season_max",
      squadAsr, mssSessions: sprint ? undefined : data.gpsSessionsByPlayer.get(p.id) ?? 0,
    });
    return {
      ...base, asrKmh: asr.asrKmh, at25: at(0.25), at50: at(0.5), at75: at(0.75),
      percentile: asr.percentile, profile: asr.profile, confidence: zones?.confidence ?? null,
    };
  });

  rows.sort((a, b) => {
    if (a.asrKmh != null && b.asrKmh != null) return b.asrKmh - a.asrKmh || a.name.localeCompare(b.name);
    if (a.asrKmh != null) return -1;
    if (b.asrKmh != null) return 1;
    return a.name.localeCompare(b.name);
  });

  const withAsr = rows.filter((r) => r.asrKmh != null);
  const values = withAsr.map((r) => r.asrKmh as number);
  const missing: Record<AsrMissing, string[]> = { no_mas: [], no_mss: [], mss_not_above_mas: [] };
  for (const r of rows) if (r.missing) missing[r.missing].push(r.name);

  const tests = new Map<MasSource, { n: number; latestDate: string | null }>();
  for (const r of rows) {
    if (!r.masSource) continue;
    const t = tests.get(r.masSource) ?? { n: 0, latestDate: null };
    t.n += 1;
    if (r.masDate && (!t.latestDate || r.masDate > t.latestDate)) t.latestDate = r.masDate;
    tests.set(r.masSource, t);
  }
  const masTests = Array.from(tests, ([source, t]) => ({ source, ...masSourceLabel(source), ...t }))
    .sort((a, b) => b.n - a.n);

  return {
    rows,
    summary: {
      players: rows.length,
      withAsr: withAsr.length,
      medianAsr: median(values),
      minAsr: values.length ? Math.min(...values) : null,
      maxAsr: values.length ? Math.max(...values) : null,
      largest: withAsr.length ? { name: withAsr[0].name, asrKmh: withAsr[0].asrKmh as number } : null,
      smallest: withAsr.length > 1 ? { name: withAsr[withAsr.length - 1].name, asrKmh: withAsr[withAsr.length - 1].asrKmh as number } : null,
      missing,
      masTests,
      mssSprintTests: rows.filter((r) => r.mssSource === "sprint_test").length,
      mssGps: rows.filter((r) => r.mssSource === "gps_season_max").length,
    },
    citation: ASR_CITATION,
    caveat,
  };
}
