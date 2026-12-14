import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import {
  detectSeasonPhases, buildMesoBlocks, intervalSpeedsFromMas, strengthFromVbt, dataReadiness,
  valdVolumeCap, strengthSchemeFor, teamAverages, positionGroup, dataTier,
  classifyMatchWeek, congestedWeeks, matchAxisTargets, computeMatchUnit, NEAR_FULL_MIN_MINUTES, hasNoGpsReading, weeklyTargetFromMatch, calibrateImaShares, type ImaShareCalibration,
  type SeasonPhase, type MesoBlock, type WeekLoad, type IntervalZone, type VbtRead, type DataGap,
  mdOffsetLabel, activeValdTrimLift, fixtureIsFriendly, countsTowardSeason,
  type ValdCap, type ValdTrimLift, type StrengthDefault, type TeamAverages, type SessionRow, type Bi, type TierRead, type MatchWeekType, type MatchAxes,
  type PlayerMatchRow, type MatchUnit, type WeekTargetPlan, type MdDemandBucket, type MdDemandProfile,
} from "./index";
import { computePeakMovementSignature, sumClocks } from "@/lib/micropulse/peakMovementSignature";
import { type ClockGrid } from "@/lib/micropulse/directionalSignature";
import { imaCodTotal } from "@/lib/micropulse/catapultCapability";
import { longRunLoadMetres, longRunLoadStrides } from "@/lib/micropulse/longRuns";
import { VALD_RUNTIME } from "@/lib/integrations/vald/config";
import { resolveMas, type MasResolved } from "@/lib/micropulse/load/speedZonesData";
import { masSourceLabel, latestTestsByPlayer, freshestAerobicDate, type LatestTest } from "./fitnessTestRead";

/**
 * Assemble the periodization recommendation from the team's OWN data — read-only, composes the pure
 * engine. Descriptive planning; never reads or writes the readiness colour. MAS from the shared
 * resolver over every recorded fitness test (Conditioning's store + the 4-min running tests; a 30-15 IFT
 * gives an estimate, Buchheit 2008); strength from the latest VBT set.
 */
export type PlayerPeriodization = {
  playerId: string; name: string; position: string | null;
  /** MAS from the shared resolver (`resolveMas`, the same as Conditioning's speed zones): the freshest measured
   *  MAS (VAMEVAL / beep / a timed run or time trial) beats a 30-15 IFT estimate (VIFT × 0.86). masSource = the test's plain name. */
  masKmh: number | null; masSource: string | null; masSourceIs: string | null; masEstimated: boolean; masAgeDays: number | null;
  /** Days since the freshest aerobic test of ANY kind (incl. Yo-Yo, which gives no MAS) — drives "due now". */
  aerobicTestAgeDays: number | null;
  /** Latest result per recorded test type (all nine Conditioning tests), newest first. */
  latestTests: LatestTest[];
  intervals: IntervalZone[]; vbt: VbtRead; strengthFallback: StrengthDefault | null;
  vald: ValdCap; gaps: DataGap[];
  matchUnit: MatchUnit; weekTargets: { preseason: WeekTargetPlan; inseason: WeekTargetPlan; current: "preseason" | "inseason" };
  recentMinutesAvg: number | null; // mean match minutes over the last ~11 weeks — shown in the squad table
  /** Latest coach-set player_injuries.status ("injured" | "rehabilitation" | "rtp_training" | "cleared"); null = no record. */
  injuryStatus: string | null;
  /** The player's CURRENT baseline — mean per-session output over the last 28 days of TRAINING (non-match)
   *  sessions. The data-derived starting point the ramp builds FROM, to read against the match-unit target. */
  recentBaseline: { sessions: number; playerLoad: number | null; hsrM: number | null; distanceM: number | null; sprintM: number | null; accel: number | null; decel: number | null; accelHiEff: number | null; decelHiEff: number | null; strideHi: number | null; imaCod: number | null; imaFr: number | null } | null;
};
export type PositionBaseline = { key: number; label: Bi; avg: TeamAverages; axes: MatchAxes; md: MdDemandProfile };
/** A loaded session row carrying the fields the loader needs after the roster loads: the player, the IMA
 *  clock (for direction) and the DATE (to bucket the session by its MD-relative offset). */
type RawSession = SessionRow & { pid: string | null; clock: ClockGrid | null; date: string };
export type PeriodizationPlan = {
  seasonYear: number; generatedAt: string; teamName: string;
  /** Set when this season has no match on GPS yet and "one match" was read from that earlier season instead. */
  matchUnitSeason: number | null;
  phases: SeasonPhase[]; blocks: MesoBlock[]; loadCurve: WeekLoad[]; loadCurveByPos: Array<{ key: number; label: Bi; curve: WeekLoad[] }>; positionBaselines: PositionBaseline[]; teamBaseline: PositionBaseline;
  tier: TierRead; mdShape: Record<string, number>; nextWeekType: MatchWeekType; matchLoad: number | null; matchLoadTeam: number | null; matchSrpe: number | null;
  congested: Array<{ weekStart: string; matches: number }>; players: PlayerPeriodization[];
  fixtures: string[]; // fixture dates — MD anchors for the meso plan editor
  nextFirstFixture: string | null; // the NEXT season's first competitive game (after this year) — so the
                                    // upcoming pre-season can be planned all the way to it, not a fixed 10 weeks
  nextSeasonYear: number | null;   // the SEASON the upcoming pre-season leads into (= year of nextFirstFixture).
                                    // The upcoming pre-season's plan is persisted to THAT season_plans row, not
                                    // this year's — so next year's planning survives the calendar rollover.
  /** Games after this year up to the next season's opener (friendlies included) — the upcoming pre-season's. */
  upcomingFixtures: string[];
  /** The season's entered games with their detail (never the estimated opener) — the Macro tab's games list. */
  fixtureList: FixtureDetail[];
  /** The same detail for `upcomingFixtures` (the next season's games already entered). */
  upcomingFixtureList: FixtureDetail[];
  fixturesEstimated: boolean;      // true when the season has NO fixtures of its own and the opener was
                                    // ESTIMATED from last season (KSÍ publishes late) — corrected once real
                                    // fixtures are added.
  estimatedOpener: string | null;  // the estimated first competitive game (last season's opener + 1 year).
  nextFirstFixtureEstimated: boolean; // true when `nextFirstFixture` is an ESTIMATE (this season's opener + 1y),
                                    // so the upcoming pre-season counts to it instead of a fixed 10 weeks.
  /** The calendar's IMA Acc/Dec/CoD day-type shares calibrated on THIS team's data (or the default). */
  imaCalibration: ImaShareCalibration;
};

const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`); const dow = (d.getUTCDay() + 6) % 7; // Mon=0
  return new Date(d.getTime() - dow * 86_400_000).toISOString().slice(0, 10);
};
const ageDays = (iso: string | null, todayMs: number) => (iso ? Math.round((todayMs - Date.parse(iso)) / 86_400_000) : null);

type SeasonFixture = { date: string; competition: string | null; isHome: boolean | null; isFriendly: boolean | null; opponent?: string | null };
/** One entered game as the Macro tab lists it. `isFriendly` follows `fixtureIsFriendly` (flag first, label fallback). */
export type FixtureDetail = { date: string; opponent: string | null; competition: string | null; isFriendly: boolean };

/**
 * A season's date window and fixtures — the input to its macro phases (`detectSeasonPhases`). Shared by the full
 * plan below and the lean week-phase read (`weekSetup/weekPhaseServer.ts`), so both find the same phases.
 * A season can OPEN in the PRIOR calendar year — pre-season often starts in Nov/Dec. When the coach set a
 * pre-season start before Jan 1, the window widens back to it so the whole season (that pre-season → the
 * competition → the off-season) loads under this season year, instead of the calendar year clipping it.
 * KSÍ publishes the fixture list late: when the season has NO fixtures of its own yet, the opener is ESTIMATED
 * from last season's first competitive game (+1 year) — a single in-memory fixture, never written, replaced the
 * moment the coach adds a real one.
 */
export async function loadSeasonFixtures(
  sb: SupabaseClient,
  args: { teamId: string; seasonYear: number; preseasonStart?: string | null },
): Promise<{ yStart: string; yEnd: string; fixtures: SeasonFixture[]; fixturesEstimated: boolean; estimatedOpener: string | null }> {
  const { seasonYear } = args;
  const yStartBase = `${seasonYear}-01-01`;
  const yStart = args.preseasonStart && /^\d{4}-\d{2}-\d{2}$/.test(args.preseasonStart) && args.preseasonStart < yStartBase ? args.preseasonStart : yStartBase;
  const yEnd = `${seasonYear}-12-31`;

  const { data: fxData } = await sb.from("match_schedule")
    .select("match_date, opponent, competition, is_home, is_friendly").eq("team_id", args.teamId)
    .gte("match_date", yStart).lte("match_date", yEnd).order("match_date");
  let fixtures: SeasonFixture[] = ((fxData ?? []) as Array<{ match_date: string; opponent: string | null; competition: string | null; is_home: boolean | null; is_friendly: boolean | null }>)
    .map((f) => ({ date: f.match_date, competition: f.competition, isHome: f.is_home, isFriendly: f.is_friendly, opponent: f.opponent }));

  let fixturesEstimated = false;
  let estimatedOpener: string | null = null;
  if (fixtures.length === 0) {
    const { data: prevFx } = await sb.from("match_schedule")
      .select("match_date, competition, is_friendly").eq("team_id", args.teamId)
      .gte("match_date", `${seasonYear - 1}-01-01`).lte("match_date", `${seasonYear - 1}-12-31`).order("match_date");
    const prevOpener = ((prevFx ?? []) as Array<{ match_date: string; competition: string | null; is_friendly: boolean | null }>)
      .filter((r) => countsTowardSeason({ competition: r.competition, isFriendly: r.is_friendly })).map((r) => r.match_date).sort()[0] ?? null;
    if (prevOpener && /^\d{4}-\d{2}-\d{2}$/.test(prevOpener)) {
      const cand = `${seasonYear}${prevOpener.slice(4)}`; // same month-day, this season year
      estimatedOpener = Number.isNaN(Date.parse(`${cand}T00:00:00Z`)) ? `${seasonYear}-02-28` : cand; // Feb-29 guard
      fixtures = [{ date: estimatedOpener, competition: "Estimated", isHome: true, isFriendly: false }];
      fixturesEstimated = true;
    }
  }
  return { yStart, yEnd, fixtures, fixturesEstimated, estimatedOpener };
}

/**
 * The first date of the season's own load data (GPS rows, or sRPE sessions with a load) in its window — the
 * pre-season start `detectSeasonPhases` falls back to when the coach set none. Reads one row per source; the full
 * plan finds the same date while it walks every row.
 */
export async function loadSeasonDataStart(sb: SupabaseClient, args: { teamId: string; yStart: string; yEnd: string }): Promise<string | null> {
  const [gps, rpe] = await Promise.all([
    sb.from("player_external_load_daily").select("date").eq("team_id", args.teamId)
      .gte("date", args.yStart).lte("date", args.yEnd).order("date", { ascending: true }).limit(1),
    // The plan counts an sRPE row when session_load_au > 0, or (no session_load_au) RPE × minutes > 0.
    sb.from("player_session_rpe").select("session_date").eq("team_id", args.teamId)
      .gte("session_date", args.yStart).lte("session_date", args.yEnd)
      .or("session_load_au.gt.0,and(session_load_au.is.null,rpe.gt.0,duration_min.gt.0)")
      .order("session_date", { ascending: true }).limit(1),
  ]);
  const a = ((gps.data ?? []) as Array<{ date: string | null }>)[0]?.date ?? null;
  const b = ((rpe.data ?? []) as Array<{ session_date: string | null }>)[0]?.session_date ?? null;
  return a && b ? (a < b ? a : b) : (a ?? b);
}

/** What today's block needs from a season (`blockFromPlan` in strengthProgramming/resolveCurrentBlock.ts). */
export type SeasonBlockInputs = Pick<PeriodizationPlan, "phases" | "loadCurve" | "matchLoad" | "matchLoadTeam" | "fixtures" | "fixturesEstimated">;

type DayLoad = { date: string; load: number; n: number };

/**
 * The team's GPS load per day: the summed player_load (> 0 only), how many rows are in it, and whether any row has
 * accel counts. Summed in the database (`team_daily_load_sums`): one read instead of every row of the season in pages
 * of 1,000 (4–5 reads for Breiðablik, 12 Dec 2026). When the database doesn't have the function, or this client may
 * not call it, the rows are read and summed here; any other error is thrown like a failed page was.
 */
async function loadTeamDayLoads(sb: SupabaseClient, teamId: string, from: string, to: string): Promise<Array<DayLoad & { hasIma: boolean }>> {
  const { data, error } = await sb.rpc("team_daily_load_sums", { p_team_id: teamId, p_from: from, p_to: to });
  if (error && !["PGRST202", "42883", "42501"].includes(String(error.code ?? ""))) throw new Error(error.message);
  if (!error && Array.isArray(data)) {
    return (data as Array<{ date: string; load_sum: number | string | null; load_n: number | null; has_ima: boolean | null }>)
      .map((r) => ({ date: r.date, load: Number(r.load_sum ?? 0), n: Number(r.load_n ?? 0), hasIma: r.has_ima === true }));
  }
  const rows = await fetchAllPages<{ date: string | null; player_load: number | null; ima_accel: number | null; accelerations: number | null }>((a, b) =>
    sb.from("player_external_load_daily").select("date, player_load, ima_accel, accelerations")
      .eq("team_id", teamId).gte("date", from).lte("date", to).order("date").order("player_id").order("source").range(a, b));
  const byDate = new Map<string, DayLoad & { hasIma: boolean }>();
  for (const r of rows) {
    if (!r.date) continue;
    const d = byDate.get(r.date) ?? { date: r.date, load: 0, n: 0, hasIma: false };
    if (typeof r.player_load === "number" && r.player_load > 0) { d.load += r.player_load; d.n += 1; }
    if (r.ima_accel != null || r.accelerations != null) d.hasIma = true;
    byDate.set(r.date, d);
  }
  return [...byDate.values()];
}

/**
 * Lean read (2026-12-04): the season's phases, weekly team load curve and team match load — exactly the fields
 * `loadPeriodization` returns for them, computed the same way, without the rest of the plan (players, positions,
 * baselines, tests). `loadPeriodization` reads every GPS column of the season (~3 s per season for Breiðablik); this
 * reads the load per day, so finding today's block for the player's Today, goal sheet and the send routes is quicker.
 * Keep in step with `loadPeriodization` — a test runs both on the same data and compares (seasonBlockInputs.test.ts).
 */
export async function loadSeasonBlockInputs(sb: SupabaseClient, args: { teamId: string; seasonYear: number; preseasonStart?: string | null; seasonEnd?: string | null; nextPreseasonStart?: string | null; offseasonWeeks?: number | null }): Promise<SeasonBlockInputs> {
  const { yStart, yEnd, fixtures, fixturesEstimated } = await loadSeasonFixtures(sb, { teamId: args.teamId, seasonYear: args.seasonYear, preseasonStart: args.preseasonStart });
  const matchDates = new Set(fixtures.map((f) => f.date));
  const [daily, srpe] = await Promise.all([
    loadTeamDayLoads(sb, args.teamId, yStart, yEnd),
    fetchAllPages<{ session_date: string; session_load_au: number | null; rpe: number | null; duration_min: number | null }>((from, to) =>
      sb.from("player_session_rpe").select("session_date, session_load_au, rpe, duration_min").eq("team_id", args.teamId).gte("session_date", yStart).lte("session_date", yEnd).order("id").range(from, to)),
  ]);
  const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  let dataStart: string | null = null, dataEnd: string | null = null;
  let hasGps = false, hasIma = false;
  // Load per day: the summed load and how many player rows are in it (a mean per player row = sum ÷ n).
  const gpsLoad: DayLoad[] = [];
  for (const r of daily) {
    if (dataStart === null || r.date < dataStart) dataStart = r.date;
    if (dataEnd === null || r.date > dataEnd) dataEnd = r.date;
    if (r.n > 0) { hasGps = true; gpsLoad.push({ date: r.date, load: r.load, n: r.n }); }
    if (r.hasIma) hasIma = true;
  }
  const srpeLoad: DayLoad[] = [];
  for (const r of srpe) {
    const au = num(r.session_load_au) ?? (num(r.rpe) != null && num(r.duration_min) != null ? (r.rpe as number) * (r.duration_min as number) : null);
    if (r.session_date && au != null && au > 0) { srpeLoad.push({ date: r.session_date, load: au, n: 1 }); if (dataStart === null || r.session_date < dataStart) dataStart = r.session_date; if (dataEnd === null || r.session_date > dataEnd) dataEnd = r.session_date; }
  }
  const loadSource = dataTier({ ima: hasIma, gps: hasGps, rpe: srpeLoad.length > 0 }).loadSource;
  const loadEntries = loadSource === "gps" ? gpsLoad : loadSource === "srpe" ? srpeLoad : [];
  const weekMap = new Map<string, number>();
  for (const e of loadEntries) weekMap.set(mondayOf(e.date), (weekMap.get(mondayOf(e.date)) ?? 0) + e.load);
  const loadCurve: WeekLoad[] = [...weekMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([weekStart, load]) => ({ weekStart, load: Math.round(load), readiness: null }));
  const matchEntries = loadEntries.filter((e) => matchDates.has(e.date));
  const matchRows = matchEntries.reduce((s, e) => s + e.n, 0);
  const matchLoad = matchRows ? Math.round(matchEntries.reduce((s, e) => s + e.load, 0) / matchRows) : null;
  const matchTotByDate = new Map<string, number>();
  for (const e of loadEntries) if (matchDates.has(e.date)) matchTotByDate.set(e.date, (matchTotByDate.get(e.date) ?? 0) + e.load);
  const matchTots = [...matchTotByDate.values()];
  const matchLoadTeam = matchTots.length ? Math.round(matchTots.reduce((s, v) => s + v, 0) / matchTots.length) : null;
  const phases = detectSeasonPhases(fixtures, dataStart, { preseasonStart: args.preseasonStart, seasonEnd: args.seasonEnd, nextPreseasonStart: args.nextPreseasonStart, offseasonWeeks: args.offseasonWeeks });
  return { phases, loadCurve, matchLoad, matchLoadTeam, fixtures: fixtures.map((f) => f.date), fixturesEstimated };
}

export async function loadPeriodization(sb: SupabaseClient, args: { teamId: string; seasonYear?: number; preseasonStart?: string | null; seasonEnd?: string | null; nextPreseasonStart?: string | null; offseasonWeeks?: number | null; deloadCadence?: number | null; blockWeeksByStart?: Record<string, number> | null; deloadByStart?: Record<string, string> | null }): Promise<PeriodizationPlan> {
  const todayMs = Date.now();
  const seasonYear = args.seasonYear ?? new Date().getUTCFullYear();
  // Fixtures → macro phases (window + fixtures shared with the lean week-phase read).
  const { yStart, yEnd, fixtures, fixturesEstimated, estimatedOpener } = await loadSeasonFixtures(sb, { teamId: args.teamId, seasonYear, preseasonStart: args.preseasonStart });

  // The NEXT season's first competitive game (after this year's window): lets the upcoming pre-season be
  // planned all the way to the real opener (e.g. early April next year) instead of a fixed 10 weeks.
  const { data: nextFxRows } = await sb.from("match_schedule")
    .select("match_date, opponent, competition, is_friendly").eq("team_id", args.teamId)
    .gt("match_date", yEnd).order("match_date").limit(20);
  // League games only — a pre-season cup (Lengjubikarinn) is played inside the pre-season, it doesn't end it.
  let nextFirstFixture = ((nextFxRows ?? []) as Array<{ match_date: string; competition: string | null; is_friendly: boolean | null }>)
    .filter((r) => countsTowardSeason({ competition: r.competition, isFriendly: r.is_friendly })).map((r) => r.match_date).sort()[0] ?? null;
  // KSÍ publishes late: when the NEXT season has no fixtures yet, ESTIMATE its opener from THIS season's
  // first competitive game + 1 year, so the UPCOMING pre-season counts to it (not a fixed 10 weeks). Only
  // when this season has its own real fixtures (don't cascade estimates off an estimated season).
  let nextFirstFixtureEstimated = false;
  if (!nextFirstFixture && !fixturesEstimated) {
    const thisOpener = fixtures.filter((f) => countsTowardSeason(f)).map((f) => f.date).sort()[0] ?? null;
    if (thisOpener && /^\d{4}-\d{2}-\d{2}$/.test(thisOpener)) {
      const cand = `${seasonYear + 1}${thisOpener.slice(4)}`;
      nextFirstFixture = Number.isNaN(Date.parse(`${cand}T00:00:00Z`)) ? `${seasonYear + 1}-02-28` : cand;
      nextFirstFixtureEstimated = true;
    }
  }
  // The season the upcoming pre-season leads into = the calendar year of that opener. Its plan belongs in
  // THAT season_plans row (persist/read it there), so next year's planning survives the rollover.
  const nextSeasonYear = nextFirstFixture ? Number(nextFirstFixture.slice(0, 4)) : null;
  // Every game after this year up to (and including) the next season's opener — the friendlies an upcoming
  // pre-season that runs over New Year must see (Breiðablik's Jan 2027 friendlies; plan.fixtures stops at Dec 31).
  const upcomingFixtures = ((nextFxRows ?? []) as Array<{ match_date: string }>).map((r) => r.match_date)
    .filter((d) => !nextFirstFixture || nextFirstFixtureEstimated || d <= nextFirstFixture).sort();
  const upcomingSet = new Set(upcomingFixtures);
  const upcomingFixtureList: FixtureDetail[] = ((nextFxRows ?? []) as Array<{ match_date: string; opponent: string | null; competition: string | null; is_friendly: boolean | null }>)
    .filter((r) => upcomingSet.has(r.match_date))
    .map((r) => ({ date: r.match_date, opponent: r.opponent, competition: r.competition, isFriendly: fixtureIsFriendly({ date: r.match_date, competition: r.competition, isFriendly: r.is_friendly }) }));
  const fixtureList: FixtureDetail[] = fixturesEstimated ? [] : fixtures
    .map((f) => ({ date: f.date, opponent: f.opponent ?? null, competition: f.competition, isFriendly: fixtureIsFriendly(f) }));

  const matchDates = new Set(fixtures.map((f) => f.date));

  const { data: teamRow } = await sb.from("teams").select("name, gps_provider").eq("id", args.teamId).maybeSingle();
  const teamName = (teamRow as { name?: string } | null)?.name ?? "Team";
  // Kinexon is indoor LPS, not Catapult — used to relabel the data tier away from
  // the Catapult product name ("Vector Pro (GPS + IMA)").
  const isKinexon = String((teamRow as { gps_provider?: string | null } | null)?.gps_provider ?? "").toLowerCase() === "kinexon";

  // Season daily GPS/IMA (paged past 1000) → weekly team Player Load curve + the squad baseline.
  // Richer mechanical/IMA columns (Band 2–3 high-intensity effort counts, strides in long continuous runs — IMA FR
  // runs ≥18 s via the config-independent `ima_fr_ge18_stride_count` tier (was legacy bands 6–8 = ≥21 s before
  // the band edges changed on 9 Nov 2026; ge18 is backfilled for all history), NOT sprint strides —
  // RHIE / running symmetry / metabolic power) are pulled too — rendered only where the feed carries them.
  // Kinexon (indoor LPS) reports accel/decel as plain counts (accelerations/
  // decelerations), not Catapult IMA (ima_accel/ima_decel) — pulled too so the
  // accel/decel baseline populates for a Kinexon team (ima_* stay null there).
  type Raw = { date: string; player_load: number | null; total_distance: number | null; velocity_band5_total_distance: number | null; velocity_band6_total_distance: number | null; ima_accel: number | null; ima_decel: number | null; accelerations: number | null; decelerations: number | null; player_load_per_minute: number | null; max_velocity: number | null; ima_clock_gen2: ClockGrid | null; player_id: string | null; accel_b2_3_tot_effs_gen2: number | null; decel_b2_3_tot_effs_gen2: number | null; ima_fr_ge18_stride_count: number | null; ima_fr_band58_total_distance: number | null; ima_fr_ge18_mp_total_distance: number | null; ima_fr_ge18_mp_stride_count: number | null; ima_cod_left_high: number | null; ima_cod_left_medium: number | null; ima_cod_left_low: number | null; ima_cod_right_high: number | null; ima_cod_right_medium: number | null; ima_cod_right_low: number | null; rhie_bouts: number | null; running_symmetry: number | null; metabolic_power: number | null };
  const DAILY_COLS = "date, player_id, player_load, total_distance, velocity_band5_total_distance, velocity_band6_total_distance, ima_accel, ima_decel, accelerations, decelerations, player_load_per_minute, max_velocity, ima_clock_gen2, accel_b2_3_tot_effs_gen2, decel_b2_3_tot_effs_gen2, ima_fr_ge18_stride_count, ima_fr_band58_total_distance, ima_fr_ge18_mp_total_distance, ima_fr_ge18_mp_stride_count, ima_cod_left_high, ima_cod_left_medium, ima_cod_left_low, ima_cod_right_high, ima_cod_right_medium, ima_cod_right_low, rhie_bouts, running_symmetry, metabolic_power";
  const daily = await fetchAllPages<Raw>((from, to) =>
    sb.from("player_external_load_daily").select(DAILY_COLS)
      .eq("team_id", args.teamId).gte("date", yStart).lte("date", yEnd).order("date").order("player_id").order("source").range(from, to));
  const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  // One GPS row → a session row (team + position baselines read these).
  const sessionOf = (r: Raw, isMatch: boolean): RawSession => {
    const gps = (v: unknown) => (hasNoGpsReading(num(r.player_load), num(r.total_distance)) ? null : num(v));
    const v5 = gps(r.velocity_band5_total_distance), v6 = gps(r.velocity_band6_total_distance);
    return {
      isMatch, date: r.date,
      distanceM: gps(r.total_distance), hsrM: v5 != null || v6 != null ? (v5 ?? 0) + (v6 ?? 0) : null, sprintM: v6,
      maxKmh: gps(r.max_velocity), playerLoad: num(r.player_load), plPerMin: num(r.player_load_per_minute),
      accel: num(r.ima_accel) ?? gps(r.accelerations), decel: num(r.ima_decel) ?? gps(r.decelerations), pid: r.player_id, clock: r.ima_clock_gen2 ?? null,
      // Long runs (≥18 s) count as load only at match pace (11 km/h+; jogs are not a target): strides and metres
      // in long runs at match pace, all long runs only when the pace is unknown (longRuns/longRunLoad*).
      accelHiEff: gps(r.accel_b2_3_tot_effs_gen2), decelHiEff: gps(r.decel_b2_3_tot_effs_gen2), strideHi: longRunLoadStrides(r),
      rhieBouts: num(r.rhie_bouts), runSymmetry: num(r.running_symmetry), metabolicPower: num(r.metabolic_power),
      imaCod: imaCodTotal(r as unknown as Record<string, unknown>),
      imaFrDist: gps(longRunLoadMetres(r)),
    };
  };
  // One match-date GPS row → the player's match row (the near-full-match unit reads these).
  const matchRowOf = (r: Raw): PlayerMatchRow => {
    const gps = (v: unknown) => (hasNoGpsReading(num(r.player_load), num(r.total_distance)) ? null : num(v));
    const v5 = gps(r.velocity_band5_total_distance), v6 = gps(r.velocity_band6_total_distance);
    return { date: r.date, minutes: null, load: num(r.player_load), hsr: v5 != null || v6 != null ? (v5 ?? 0) + (v6 ?? 0) : null, sprint: v6, distance: gps(r.total_distance), accel: num(r.ima_accel) ?? gps(r.accelerations), decel: num(r.ima_decel) ?? gps(r.decelerations),
      accHiEff: gps(r.accel_b2_3_tot_effs_gen2), decHiEff: gps(r.decel_b2_3_tot_effs_gen2), stride: longRunLoadStrides(r), rhie: num(r.rhie_bouts), symmetry: num(r.running_symmetry), metPower: num(r.metabolic_power),
      imaCod: imaCodTotal(r as unknown as Record<string, unknown>), imaFr: gps(longRunLoadMetres(r)) };
  };
  let dataStart: string | null = null, dataEnd: string | null = null;
  let hasGps = false, hasIma = false;
  // Keep each session with its player_id + clock so we can bucket by position AFTER the roster loads.
  const rawSessions: RawSession[] = [];
  const gpsLoad: Array<{ date: string; load: number }> = []; // per-session external load (Player Load)
  const gpsLoadByPid: Array<{ date: string; load: number; pid: string }> = []; // same, keyed by player → per-position curve
  // Per-player match rows (near-full-match unit) — keyed by player, filled from match-date GPS rows below.
  const matchRowByPlayer = new Map<string, PlayerMatchRow[]>();
  for (const r of daily) {
    if (!r.date) continue;
    if (dataStart === null || r.date < dataStart) dataStart = r.date;
    if (dataEnd === null || r.date > dataEnd) dataEnd = r.date;
    if (typeof r.player_load === "number" && r.player_load > 0) { hasGps = true; gpsLoad.push({ date: r.date, load: r.player_load }); if (r.player_id) gpsLoadByPid.push({ date: r.date, load: r.player_load, pid: r.player_id }); }
    if (r.ima_accel != null || r.accelerations != null) hasIma = true;
    rawSessions.push(sessionOf(r, matchDates.has(r.date)));
    if (r.player_id && matchDates.has(r.date)) {
      const arr = matchRowByPlayer.get(r.player_id) ?? [];
      arr.push(matchRowOf(r));
      matchRowByPlayer.set(r.player_id, arr);
    }
  }

  // sRPE (session_load_au = RPE × min) — the no-GPS fallback so the plan builds for EVERY club.
  const srpe = await fetchAllPages<{ session_date: string; session_load_au: number | null; rpe: number | null; duration_min: number | null }>((from, to) =>
    sb.from("player_session_rpe").select("session_date, session_load_au, rpe, duration_min").eq("team_id", args.teamId).gte("session_date", yStart).lte("session_date", yEnd).order("id").range(from, to));
  const srpeLoad: Array<{ date: string; load: number }> = [];
  for (const r of srpe) {
    const au = num(r.session_load_au) ?? (num(r.rpe) != null && num(r.duration_min) != null ? (r.rpe as number) * (r.duration_min as number) : null);
    if (r.session_date && au != null && au > 0) { srpeLoad.push({ date: r.session_date, load: au }); if (dataStart === null || r.session_date < dataStart) dataStart = r.session_date; if (dataEnd === null || r.session_date > dataEnd) dataEnd = r.session_date; }
  }
  const tierBase = dataTier({ ima: hasIma, gps: hasGps, rpe: srpeLoad.length > 0 });
  // Kinexon reports indoor-LPS external load (not Catapult GPS+IMU) — relabel the
  // tier from the Catapult product name so the plan/PDF read correctly for Kinexon.
  const tier = isKinexon && tierBase.loadSource === "gps"
    ? { ...tierBase, label: { en: "Kinexon (indoor LPS)", is: "Kinexon (innidyra LPS)" }, unlock: null }
    : tierBase;
  // Load curve + MD shape come from the best source the club has (GPS external load, else sRPE).
  const loadEntries = tier.loadSource === "gps" ? gpsLoad : tier.loadSource === "srpe" ? srpeLoad : [];
  const weekMap = new Map<string, number>();
  for (const e of loadEntries) weekMap.set(mondayOf(e.date), (weekMap.get(mondayOf(e.date)) ?? 0) + e.load);
  const loadCurve: WeekLoad[] = [...weekMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([weekStart, load]) => ({ weekStart, load: Math.round(load), readiness: null }));

  // The team's OWN taper shape: average load at each MD-relative day ÷ the overall session average.
  const fixtureMs = fixtures.map((f) => Date.parse(f.date)).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const offsetSums = new Map<number, { sum: number; n: number }>();
  const nearestOffset = (dateMs: number): number | null => {
    if (fixtureMs.length === 0) return null;
    let best = Infinity;
    for (const fm of fixtureMs) { const d = Math.round((dateMs - fm) / 86_400_000); if (Math.abs(d) < Math.abs(best)) best = d; }
    return Number.isFinite(best) ? best : null;
  };
  const overallAvg = loadEntries.length ? loadEntries.reduce((s, e) => s + e.load, 0) / loadEntries.length : 0;
  for (const e of loadEntries) {
    const off = nearestOffset(Date.parse(e.date));
    if (off == null || off < -6 || off > 2) continue;
    const b = offsetSums.get(off) ?? { sum: 0, n: 0 }; b.sum += e.load; b.n += 1; offsetSums.set(off, b);
  }
  const mdShape: Record<string, number> = {};
  if (overallAvg > 0) for (const [off, b] of offsetSums) { if (b.n >= 3) mdShape[off < 0 ? `MD${off}` : off > 0 ? `MD+${off}` : "MD"] = Math.round((b.sum / b.n / overallAvg) * 100) / 100; }

  // Congested weeks (2+ matches / week) + the type of the NEXT microcycle (gap between the next two fixtures).
  const congested = congestedWeeks(fixtures.map((f) => f.date));
  const upcoming = fixtureMs.filter((m) => m >= todayMs - 86_400_000).sort((a, b) => a - b);
  const nextWeekType = upcoming.length >= 2 ? classifyMatchWeek(Math.round((upcoming[1] - upcoming[0]) / 86_400_000)) : "normal";

  // The team's typical single-match load, PER PLAYER (mean per-player-day PL on match dates) — the unit
  // the per-player weekly targets scale from ("one match ≈ X PL" on the card).
  const matchLoadEntries = loadEntries.filter((e) => matchDates.has(e.date)).map((e) => e.load);
  const matchLoad = matchLoadEntries.length ? Math.round(matchLoadEntries.reduce((s, v) => s + v, 0) / matchLoadEntries.length) : null;
  // Team typical match-session sRPE (AU = RPE×min) — the parallel currency for the pre-season start
  // ramp, so non-GPS clubs still get an AU number. Mean per-session AU on match dates.
  const matchSrpeEntries = srpeLoad.filter((e) => matchDates.has(e.date)).map((e) => e.load);
  const matchSrpe = matchSrpeEntries.length ? Math.round(matchSrpeEntries.reduce((s, v) => s + v, 0) / matchSrpeEntries.length) : null;
  // TEAM-TOTAL match load (sum of all players' PL on a match date, mean across match dates). TMr divides
  // the team-total WEEKLY loadCurve by THIS so both sides share the team-total scale → a sane ~2–5× ratio
  // (dividing the team-total week by the per-player match gave the ~50× units bug).
  const matchTotByDate = new Map<string, number>();
  for (const e of loadEntries) if (matchDates.has(e.date)) matchTotByDate.set(e.date, (matchTotByDate.get(e.date) ?? 0) + e.load);
  const matchTots = [...matchTotByDate.values()];
  const matchLoadTeam = matchTots.length ? Math.round(matchTots.reduce((s, v) => s + v, 0) / matchTots.length) : null;

  const phases = detectSeasonPhases(fixtures, dataStart, { preseasonStart: args.preseasonStart, seasonEnd: args.seasonEnd, nextPreseasonStart: args.nextPreseasonStart, offseasonWeeks: args.offseasonWeeks });
  const planStart = phases[0]?.start ?? dataStart ?? yStart;
  const planEnd = phases[phases.length - 1]?.end ?? dataEnd ?? yEnd;
  // Blocks mirror what the hub shows: the coach's cadence + per-block overrides, anchored to the
  // competitive / off-season phase boundaries (so the server-side plan target lands on the same blocks).
  const cadence = args.deloadCadence === 4 || args.deloadCadence === 5 || args.deloadCadence === 6 ? args.deloadCadence : 4;
  const compPhaseStart = phases.find((p) => p.key === "competitive")?.start ?? null;
  const offPhaseStartIso = phases.find((p) => p.key === "offseason")?.start ?? null;
  // Declared team breaks (the SAME source Week Setup / the hub macro lock on) — a break overlapping an
  // in-season week becomes its own re-load block, so the server blocks match the hub's.
  const { data: breakRows } = await sb.from("team_breaks").select("start_date, end_date").eq("team_id", args.teamId);
  const teamBreaks = ((breakRows ?? []) as Array<{ start_date: string; end_date: string }>).filter((b) => b.start_date && b.end_date);
  const blocks = phases.length ? buildMesoBlocks(planStart, planEnd, loadCurve, cadence, matchLoadTeam, fixtures.map((f) => f.date), compPhaseStart, teamBreaks, offPhaseStartIso, null, { blockWeeks: args.blockWeeksByStart ?? undefined, deloadByStart: args.deloadByStart ?? undefined, fixturesEstimated }) : [];

  // Players + individualisation.
  const { data: plData } = await sb.from("players").select("id, full_name, position").eq("team_id", args.teamId).eq("is_active", true).order("full_name");
  const players = (plData ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>;
  const ids = players.map((p) => p.id);

  // Squad baseline PER POSITION — peak demands are position-specific (Ju), so a player without his
  // own test falls back to HIS position's average, not the whole team's.
  const pidGroup = new Map<string, { key: number; label: Bi }>();
  for (const p of players) pidGroup.set(p.id, positionGroup(p.position));
  const groups = new Map<number, { label: Bi; rows: RawSession[]; clocks: Array<ClockGrid | null>; players: Set<string> }>();
  for (const s of rawSessions) {
    const g = (s.pid && pidGroup.get(s.pid)) || positionGroup(null);
    const bucket = groups.get(g.key) ?? { label: g.label, rows: [], clocks: [], players: new Set<string>() };
    bucket.rows.push(s);
    if (s.clock) bucket.clocks.push(s.clock);
    if (s.pid) bucket.players.add(s.pid);
    groups.set(g.key, bucket);
  }
  // MD-relative demand profile — the SAME Dist/HSR/PL/Acc-Dec, but split by where each session sits in the
  // microcycle (nearestOffset) instead of blended across the season. Phases summarise (Load MD-4/-3, Sharpen
  // MD-2/-1, Recover MD+1/+2); the per-day view is the detail. Each bucket needs ≥3 sessions to show (thin
  // days are hidden, not guessed). The match day (offset 0) is excluded — this is TRAINING demand.
  const mdBucket = (rows: RawSession[], key: string, label: Bi, offs: number[]): MdDemandBucket | null => {
    const want = new Set(offs);
    const rs = rows.filter((r) => { const o = nearestOffset(Date.parse(r.date)); return o != null && want.has(o); });
    if (rs.length < 3) return null;
    const avg = teamAverages(rs, null);
    avg.players = new Set(rs.map((r) => r.pid).filter(Boolean)).size;
    return { key, label, offsets: offs, avg };
  };
  const mdProfileFor = (rows: RawSession[]): MdDemandProfile => {
    const phases = [
      mdBucket(rows, "load", { en: "Load", is: "Álag" }, [-6, -5, -4, -3]),
      mdBucket(rows, "sharpen", { en: "Sharpen", is: "Skerpa" }, [-2, -1]),
      mdBucket(rows, "recover", { en: "Recover", is: "Endurheimt" }, [1, 2]),
    ].filter((x): x is MdDemandBucket => x != null);
    const present = [...new Set(rows.map((r) => nearestOffset(Date.parse(r.date))).filter((o): o is number => o != null && o !== 0 && o >= -6 && o <= 2))].sort((a, b) => a - b);
    const days = present.map((o) => mdBucket(rows, `d${o}`, mdOffsetLabel(o), [o])).filter((x): x is MdDemandBucket => x != null);
    return { phases, days };
  };

  const positionBaselines = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([key, b]) => {
    let direction: TeamAverages["direction"] = null;
    const summed = sumClocks(b.clocks);
    if (summed) {
      const sig = computePeakMovementSignature({ clock: summed });
      if (sig.hasData && sig.segments.length) {
        const sh = (k: "forward" | "backward" | "multidirectional") => sig.segments.find((s) => s.key === k)?.share ?? 0;
        direction = { forward: sh("forward"), backward: sh("backward"), lateral: sh("multidirectional") };
      }
    }
    const avg = teamAverages(b.rows, direction);
    avg.players = b.players.size;
    return { key, label: b.label, avg, axes: matchAxisTargets(avg), md: mdProfileFor(b.rows) };
  });

  // Whole-SQUAD baseline (all positions together) — the "Team" option the coach can read alongside the
  // position-specific ones. Direction from every session's summed IMA clock.
  let teamDirection: TeamAverages["direction"] = null;
  const teamSummed = sumClocks(rawSessions.map((s) => s.clock));
  if (teamSummed) {
    const sig = computePeakMovementSignature({ clock: teamSummed });
    if (sig.hasData && sig.segments.length) {
      const sh = (k: "forward" | "backward" | "multidirectional") => sig.segments.find((s) => s.key === k)?.share ?? 0;
      teamDirection = { forward: sh("forward"), backward: sh("backward"), lateral: sh("multidirectional") };
    }
  }
  const teamAvg = teamAverages(rawSessions, teamDirection);
  teamAvg.players = new Set(rawSessions.map((s) => s.pid).filter(Boolean)).size;
  const teamBaseline = { key: -1, label: { en: "Team (whole squad)", is: "Lið (allt liðið)" } as Bi, avg: teamAvg, axes: matchAxisTargets(teamAvg), md: mdProfileFor(rawSessions) };

  // Per-position weekly load curves (GPS clubs) — the same weekly bars as the team curve, but grouped by
  // position, so the coach can read the build-up/taper for one line. Team stays the default (whole squad).
  const loadCurveByPos: Array<{ key: number; label: Bi; curve: WeekLoad[] }> = [];
  if (gpsLoadByPid.length) {
    const posWeek = new Map<number, Map<string, number>>();
    for (const e of gpsLoadByPid) {
      const g = (pidGroup.get(e.pid) ?? positionGroup(null)); const wk = mondayOf(e.date);
      const m = posWeek.get(g.key) ?? new Map<string, number>(); m.set(wk, (m.get(wk) ?? 0) + e.load); posWeek.set(g.key, m);
    }
    const labelOf = new Map(positionBaselines.map((b) => [b.key, b.label] as const));
    for (const [key, m] of [...posWeek.entries()].sort((a, b) => a[0] - b[0])) {
      const curve: WeekLoad[] = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([weekStart, load]) => ({ weekStart, load: Math.round(load), readiness: null }));
      if (curve.length >= 2) loadCurveByPos.push({ key, label: labelOf.get(key) ?? positionGroup(null).label, curve });
    }
  }

  // MAS per player from the shared resolver (both test stores, provenance-ranked) + every recorded fitness
  // test, so a result entered on Conditioning (any of the nine tests) reaches the plan.
  const masByPlayer = ids.length ? await resolveMas(args.teamId, sb) : new Map<string, MasResolved>();
  const latestTests = ids.length
    ? latestTestsByPlayer(await fetchAllPages<{ player_id: string | null; test_date: string | null; test_type: string | null; result_value: number | null; result_unit: string | null }>((from, to) =>
        sb.from("player_fitness_test").select("player_id, test_date, test_type, result_value, result_unit")
          .eq("team_id", args.teamId).order("test_date", { ascending: false }).order("id").range(from, to)))
    : new Map<string, LatestTest[]>();
  // Any Critical Speed test for the squad? (Breiðablik has none → the gap panel says so.)
  const { count: csCount } = await sb.from("player_cs_test").select("id", { count: "exact", head: true }).eq("team_id", args.teamId);
  const hasCsTest = (csCount ?? 0) > 0;

  // Latest VBT set per player (heaviest recent lift).
  const vbtByPlayer = new Map<string, { exercise: string; loadKg: number | null; meanV: number | null; date: string }>();
  if (ids.length) {
    const vbt = await fetchAllPages<{ player_id: string; session_date: string; exercise_name: string; load_kg: number | null; mean_velocity: number | null }>((from, to) =>
      sb.from("gymaware_vbt_sessions").select("player_id, session_date, exercise_name, load_kg, mean_velocity")
        .in("player_id", ids).order("session_date", { ascending: false }).order("id").range(from, to));
    for (const r of vbt) {
      const cur = vbtByPlayer.get(r.player_id);
      // keep the heaviest set from his most recent session date
      if (!cur || r.session_date > cur.date || (r.session_date === cur.date && (r.load_kg ?? 0) > (cur.loadKg ?? 0))) {
        vbtByPlayer.set(r.player_id, { exercise: r.exercise_name, loadKg: r.load_kg, meanV: r.mean_velocity, date: r.session_date });
      }
    }
  }

  // Latest VALD daily snapshot per player (readiness to LOAD — volume cap; microplayer_id = player id).
  // The snapshot date says when it was computed, not when the player was tested: read the test dates too.
  const valdByPlayer = new Map<string, { cmjFlag: string | null; cmjAt: string | null; hamstring: string | null; hamstringAt: string | null; date: string }>();
  if (ids.length) {
    const { data: vs } = await sb.from("vald_daily_player_snapshot")
      .select("microplayer_id, snapshot_date, neuromuscular_flag, latest_cmj_at, hamstring_flag, hamstring_test_flag:explanation->nordbord->>test_flag, latest_nordbord_at")
      .eq("team_id", args.teamId).in("microplayer_id", ids).order("snapshot_date", { ascending: false });
    for (const r of (vs ?? []) as Array<{ microplayer_id: string; snapshot_date: string; neuromuscular_flag: string | null; latest_cmj_at: string | null; hamstring_flag: string | null; hamstring_test_flag: string | null; latest_nordbord_at: string | null }>) {
      if (!valdByPlayer.has(r.microplayer_id)) valdByPlayer.set(r.microplayer_id, { cmjFlag: r.neuromuscular_flag, cmjAt: r.latest_cmj_at, hamstring: r.hamstring_flag ?? r.hamstring_test_flag, hamstringAt: r.latest_nordbord_at, date: r.snapshot_date });
    }
  }
  // Coach lifts of the VALD trim (audit log on the season plan). Best-effort: a failed read lifts nothing.
  const { data: liftRow } = await sb.from("season_plans").select("overrides").eq("team_id", args.teamId).eq("season_year", seasonYear).maybeSingle();
  const valdTrimLifts = ((liftRow as { overrides?: { valdTrimLifts?: ValdTrimLift[] } } | null)?.overrides?.valdTrimLifts) ?? [];
  // The block "now" sits in → its strength quality is the no-VBT fallback default.
  const todayIso = new Date(todayMs).toISOString().slice(0, 10);
  const curBlock = blocks.find((b) => b.start <= todayIso && todayIso < b.end) ?? blocks.find((b) => !b.isDeload) ?? blocks[0] ?? null;
  // Matches in the CURRENT Mon–Sun week → the in-season weekly target is congestion-aware (a 2/3-game
  // week is a HIGHER week, not lighter — Anderson 2016). weeklyTargetFromMatch clamps the count to ≥1.
  const wkMonMs = Date.parse(`${mondayOf(todayIso)}T00:00:00Z`);
  const currentWeekMatches = fixtures.filter((f) => { const t = Date.parse(`${f.date}T00:00:00Z`); return Number.isFinite(t) && t >= wkMonMs && t < wkMonMs + 7 * 86_400_000; }).length;

  // Match minutes → attach to the per-player match rows so the match-unit filter (near-full ≥80 min) works;
  // also keep per-player minute rows to compute REAL recent minutes (the squad table).
  const minutesByKey = new Map<string, number>();
  const minutesByPlayer = new Map<string, Array<{ date: string; minutes: number }>>();
  if (ids.length) {
    const mins = await fetchAllPages<{ player_id: string; match_date: string; minutes_played: number | null }>((from, to) =>
      sb.from("match_player_minutes").select("player_id, match_date, minutes_played").eq("team_id", args.teamId).gte("match_date", yStart).lte("match_date", yEnd).order("player_id").order("match_date").range(from, to));
    for (const m of mins) {
      if (!m.player_id || !m.match_date || m.minutes_played == null) continue;
      minutesByKey.set(`${m.player_id}|${m.match_date}`, m.minutes_played);
      const arr = minutesByPlayer.get(m.player_id) ?? []; arr.push({ date: m.match_date, minutes: m.minutes_played }); minutesByPlayer.set(m.player_id, arr);
    }
  }
  for (const [pid, rows] of matchRowByPlayer) for (const r of rows) r.minutes = minutesByKey.get(`${pid}|${r.date}`) ?? r.minutes;

  // A season with no near-full match on GPS yet for anyone (planning next season before it starts, or only a
  // few friendlies played): "one match" = last season's matches too, so every ×match table keeps its reference.
  // Team-wide only — once anyone has a near-full match this season, nothing changes. Only the match unit reads
  // them; the load curve, recent minutes and baselines stay this season's. The plan says which season it used.
  let matchUnitSeason: number | null = null;
  const prevMatchSessions: RawSession[] = [];
  if (ids.length && ![...matchRowByPlayer.values()].some((rows) => rows.some((r) => (r.minutes ?? 0) >= NEAR_FULL_MIN_MINUTES))) {
    const py = seasonYear - 1;
    const { data: pfx } = await sb.from("match_schedule").select("match_date").eq("team_id", args.teamId).gte("match_date", `${py}-01-01`).lte("match_date", `${py}-12-31`);
    const pDates = [...new Set(((pfx ?? []) as Array<{ match_date: string | null }>).map((r) => r.match_date).filter((d): d is string => !!d))];
    if (pDates.length) {
      const [prevDaily, prevMins] = await Promise.all([
        fetchAllPages<Raw>((from, to) => sb.from("player_external_load_daily").select(DAILY_COLS).eq("team_id", args.teamId).in("date", pDates).order("date").order("player_id").order("source").range(from, to)),
        fetchAllPages<{ player_id: string; match_date: string; minutes_played: number | null }>((from, to) =>
          sb.from("match_player_minutes").select("player_id, match_date, minutes_played").eq("team_id", args.teamId).in("match_date", pDates).order("player_id").order("match_date").range(from, to)),
      ]);
      const prevMinByKey = new Map<string, number>();
      for (const m of prevMins) if (m.player_id && m.match_date && m.minutes_played != null) prevMinByKey.set(`${m.player_id}|${m.match_date}`, m.minutes_played);
      for (const r of prevDaily) {
        if (!r.date || !r.player_id) continue;
        prevMatchSessions.push(sessionOf(r, true));
        const row = matchRowOf(r);
        row.minutes = prevMinByKey.get(`${r.player_id}|${r.date}`) ?? null;
        const arr = matchRowByPlayer.get(r.player_id) ?? []; arr.push(row); matchRowByPlayer.set(r.player_id, arr);
      }
      if ([...matchRowByPlayer.values()].some((rows) => rows.some((r) => (r.minutes ?? 0) >= NEAR_FULL_MIN_MINUTES))) matchUnitSeason = py;
    }
  }
  // Same season, no match-day GPS at all: the team calendar's "one match" (the squad's match-day mean) comes from
  // last season's match days too, so the week cards and the week-load tile add up instead of showing "—".
  if (matchUnitSeason != null && teamAvg.matchSessions === 0 && prevMatchSessions.length) {
    const prev = teamAverages(prevMatchSessions, null);
    Object.assign(teamAvg, {
      matchSessions: prev.matchSessions, matchDistanceM: prev.matchDistanceM, matchHsrM: prev.matchHsrM, matchPlayerLoad: prev.matchPlayerLoad,
      matchSprintM: prev.matchSprintM, matchAccel: prev.matchAccel, matchDecel: prev.matchDecel, matchImaCod: prev.matchImaCod, matchImaFrDist: prev.matchImaFrDist,
      matchAccelHiEff: prev.matchAccelHiEff, matchDecelHiEff: prev.matchDecelHiEff, matchStrideHi: prev.matchStrideHi,
    });
    teamBaseline.axes = matchAxisTargets(teamAvg);
  }

  // ── Per-team IMA day-type calibration (calendar Acc/Dec/CoD shares) ──────────────────────────────
  // Team median per TRAINING day (≥6 players) vs the team's near-full-match (≥80 min) median.
  const medianOf = (xs: number[]): number | null => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const trainByDate = new Map<string, Array<{ accel: number | null; decel: number | null; cod: number | null }>>();
  for (const r of rawSessions) {
    if (r.isMatch) continue;
    const arr = trainByDate.get(r.date) ?? []; arr.push({ accel: r.accel, decel: r.decel, cod: r.imaCod ?? null }); trainByDate.set(r.date, arr);
  }
  const vals = (rows: Array<{ accel: number | null; decel: number | null; cod: number | null }>, k: "accel" | "decel" | "cod") => rows.map((x) => x[k]).filter((x): x is number => x != null && x > 0);
  const dayMedians = [...trainByDate.values()].filter((rows) => rows.length >= 6)
    .map((rows) => ({ accel: medianOf(vals(rows, "accel")), decel: medianOf(vals(rows, "decel")), cod: medianOf(vals(rows, "cod")) }));
  const nearFullRows = [...matchRowByPlayer.values()].flat().filter((r) => (r.minutes ?? 0) >= 80);
  const imaCalibration = calibrateImaShares(dayMedians, {
    accel: medianOf(nearFullRows.map((r) => r.accel).filter((x): x is number => x != null && x > 0)),
    decel: medianOf(nearFullRows.map((r) => r.decel).filter((x): x is number => x != null && x > 0)),
    cod: medianOf(nearFullRows.map((r) => r.imaCod ?? null).filter((x): x is number => x != null && x > 0)),
  }, nearFullRows.length);
  // Real recent minutes per player: mean minutes over the last ~11 weeks (incl 0-min appearances), else the
  // last 6 matches. Reflects how much of the match load the player actually carries → the training trim.
  const recentWindowMs = 77 * 86_400_000;
  const recentMinutesAvgOf = (pid: string): number | null => {
    const rows = (minutesByPlayer.get(pid) ?? []).slice().sort((a, b) => b.date.localeCompare(a.date));
    if (!rows.length) return null;
    let use = rows.filter((r) => todayMs - Date.parse(r.date) <= recentWindowMs);
    if (use.length < 3) use = rows.slice(0, 6);
    return Math.round(use.reduce((s, r) => s + r.minutes, 0) / use.length);
  };

  // Current baseline — mean per-session output over the last 28 days of TRAINING (non-match) sessions.
  const baselineCutoffMs = 28 * 86_400_000;
  const recentBaselineOf = (pid: string): PlayerPeriodization["recentBaseline"] => {
    const rows = rawSessions.filter((r) => r.pid === pid && !r.isMatch && todayMs - Date.parse(r.date) <= baselineCutoffMs && (r.playerLoad != null || r.distanceM != null));
    if (rows.length === 0) return null;
    const mean = (vals: Array<number | null>) => { const v = vals.filter((x): x is number => x != null && Number.isFinite(x)); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    return { sessions: rows.length, playerLoad: mean(rows.map((r) => r.playerLoad)), hsrM: mean(rows.map((r) => r.hsrM)), distanceM: mean(rows.map((r) => r.distanceM)), sprintM: mean(rows.map((r) => r.sprintM)), accel: mean(rows.map((r) => r.accel)), decel: mean(rows.map((r) => r.decel)), accelHiEff: mean(rows.map((r) => r.accelHiEff ?? null)), decelHiEff: mean(rows.map((r) => r.decelHiEff ?? null)), strideHi: mean(rows.map((r) => r.strideHi ?? null)), imaCod: mean(rows.map((r) => r.imaCod ?? null)), imaFr: mean(rows.map((r) => r.imaFrDist ?? null)) };
  };
  // Current macro phase (pre-season vs in-season) → drives the match-multiple math.
  const curPhaseKey = phases.find((ph) => ph.start <= todayIso && todayIso < ph.end)?.key ?? (phases[phases.length - 1]?.key ?? "competitive");
  const inSeasonNow = curPhaseKey !== "preseason";

  // Latest coach-set injury status per player (player_injuries is the only availability source; a clinical
  // report never sets it). Best-effort: a failed read leaves everyone without a status.
  const injuryStatusByPlayer = new Map<string, string>();
  {
    const { data: injRows } = await sb.from("player_injuries").select("player_id, status, updated_at").eq("team_id", args.teamId).order("updated_at", { ascending: false });
    for (const r of (injRows ?? []) as Array<{ player_id: string | null; status: string | null }>) {
      const pid = String(r.player_id ?? "");
      if (pid && !injuryStatusByPlayer.has(pid)) injuryStatusByPlayer.set(pid, String(r.status ?? "").toLowerCase());
    }
  }

  const out: PlayerPeriodization[] = players.map((p) => {
    const mas = masByPlayer.get(p.id) ?? null;
    const masAge = mas ? ageDays(mas.date, todayMs) : null;
    const masLabel = mas ? masSourceLabel(mas.source) : null;
    const tests = latestTests.get(p.id) ?? [];
    const aerobicAge = ageDays(freshestAerobicDate(tests, [mas?.date]), todayMs);
    const vbt = vbtByPlayer.get(p.id) ?? null;
    const vbtAge = vbt ? ageDays(vbt.date, todayMs) : null;
    const vs = valdByPlayer.get(p.id) ?? null;
    const vald: ValdCap = {
      ...valdVolumeCap({ cmjFlag: vs?.cmjFlag ?? null, cmjAgeDays: ageDays(vs?.cmjAt ?? null, todayMs), hamstringFlag: vs?.hamstring ?? null, hamstringAgeDays: ageDays(vs?.hamstringAt ?? null, todayMs), freshDays: VALD_RUNTIME.freshness.cmjDays }),
      lift: activeValdTrimLift(valdTrimLifts, p.id, mondayOf(todayIso)),
    };
    // The test date, not the snapshot date: a sync writes a new snapshot however old the test is.
    const valdFresh = vs != null && (ageDays(vs.cmjAt, todayMs) ?? 999) <= 21;
    const vbtRead = strengthFromVbt(vbt?.exercise ?? null, vbt?.loadKg ?? null, vbt?.meanV ?? null);
    // The player's own match unit (median of near-full matches, per axis) + the weekly target it implies.
    const matchUnit = computeMatchUnit(matchRowByPlayer.get(p.id) ?? [], { asOfMs: todayMs });
    const capPct = vald.lift ? 100 : vald.capPct ?? 100;
    const weekTargets = {
      preseason: weeklyTargetFromMatch(matchUnit.load.typical, { phase: "preseason", sessionCount: 5, readinessCapPct: capPct, minutesTypical: matchUnit.minutesTypical }),
      inseason: weeklyTargetFromMatch(matchUnit.load.typical, { phase: "inseason", sessionCount: 4, readinessCapPct: capPct, minutesTypical: matchUnit.minutesTypical, matches: currentWeekMatches }),
      current: inSeasonNow ? ("inseason" as const) : ("preseason" as const),
    };
    return {
      playerId: p.id, name: p.full_name ?? "Player", position: p.position ?? null,
      masKmh: mas?.masKmh ?? null, masSource: masLabel?.label.en ?? null, masSourceIs: masLabel?.label.is ?? null,
      masEstimated: masLabel?.estimated ?? false, masAgeDays: masAge, aerobicTestAgeDays: aerobicAge, latestTests: tests,
      intervals: intervalSpeedsFromMas(mas?.masKmh ?? null),
      vbt: vbtRead,
      strengthFallback: vbtRead ? null : (curBlock ? strengthSchemeFor(curBlock.isDeload ? "deload" : curBlock.goalKey, !!curBlock.inSeason) : null),
      vald,
      matchUnit, weekTargets, recentMinutesAvg: recentMinutesAvgOf(p.id), injuryStatus: injuryStatusByPlayer.get(p.id) ?? null, recentBaseline: recentBaselineOf(p.id),
      gaps: dataReadiness({ hasCsTest, masAgeDays: masAge, masTest: masLabel ? { ...masLabel.label, estimated: masLabel.estimated } : null, aerobicTestAgeDays: aerobicAge, vbtAgeDays: vbtAge, hasValdThisBlock: valdFresh }),
    };
  });

  return { upcomingFixtures, fixtureList, upcomingFixtureList, seasonYear, matchUnitSeason, generatedAt: new Date().toISOString(), teamName, phases, blocks, loadCurve, loadCurveByPos, positionBaselines, teamBaseline, tier, mdShape, nextWeekType, matchLoad, matchLoadTeam, matchSrpe, congested, players: out, fixtures: fixtures.map((f) => f.date), nextFirstFixture, nextSeasonYear, fixturesEstimated, estimatedOpener, nextFirstFixtureEstimated, imaCalibration };
}
