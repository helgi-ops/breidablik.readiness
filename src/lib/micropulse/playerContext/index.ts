/**
 * playerContext — the shared per-player context core
 *
 * `buildPlayerContext` loads each player domain ONCE (readiness inputs, external
 * load, force-plate, wellness, injury, conditioning, microcycle, movement
 * deficits, team config), attaching a per-source `status`, and exposes GOVERNED
 * VIEWS onto it. The four legacy per-player objects (PlayerStrengthSnapshot,
 * DailyAthleteSnapshot, TotalPlayerAnalysis, the deficit ledger) are being
 * converged so each becomes a view here rather than an independent re-loader.
 *
 * Stage 1 (this file): the core + the strength view. `strengthView(ctx)`
 * reproduces `PlayerStrengthSnapshot` byte-for-byte. Later stages add
 * `readinessView` / `performanceView` / `medicalView`, and the performance ⊥
 * readiness ⊥ medical walls become view-access rules (see ./wall).
 *
 * IMPORTANT: this is the ONLY IO entry. Consumers read a view, never raw domains,
 * and never re-query these tables themselves.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { MdContext, PlayerStrengthSnapshot, SessionCorrective } from "../strengthProgramming/types";
import type { PaletteSlots } from "../strengthProgramming/palette";
import type { MdStructures, NoMatchWeek } from "../strengthProgramming/structures";
import type { MdRepsPerSet } from "../strengthProgramming/weekRule";
import type { PlayerExercisePicks, StrengthGoal } from "../strengthProgramming/playerPicks";
import type { PlayerChoiceAccess } from "../strengthProgramming/types";
import { loadSprintExposure } from "@/lib/micropulse/sprintExposure/loader";
import {
  fetchTeamContext,
  fetchTeamPalette,
  fetchPlayerExercisePicks,
  fetchScreenCorrectives,
  fetchLedgerEmphases,
  fetchSprintSpeedDrop,
  fetchCodAsymmetry,
  fetchValdAsymmetry,
  fetchDecelBurden,
  fetchWellness,
  fetchVerdict,
  fetchInjury,
  fetchVbtDecrement,
  fetchFoster,
  fetchCongestion,
  fetchMdContextInfo,
  fetchLastMatchMinutes,
} from "./domains";
import { strengthView } from "./views/strengthView";
import { fetchCmjDoseTest } from "../strengthProgramming/cmjDoseLoader";
import type { CmjDoseTest } from "../strengthProgramming/cmjDose";
import { fetchStrengthTests } from "../strengthProgramming/testAddonsLoader";
import type { StrengthTests } from "../strengthProgramming/testAddons";
import { fetchAsymmetryReview } from "../strengthProgramming/asymmetryReviewStore";
import type { AsymmetryReview } from "../strengthProgramming/asymmetryReview";
import { fetchScreenFlags } from "../strengthProgramming/screenRulesLoader";
import type { ScreenFlags } from "../strengthProgramming/screenRules";
import { loadDsiForTeamCached } from "../strengthProgramming/loadDsiForTeam";
import { dsiSessionReadFor, type DsiSessionRead } from "../strengthProgramming/dsiRule";
import { relForceLowThirdFor } from "../strengthProgramming/imtpTeamThirds";
import type { StrengthFirstRead } from "../strengthProgramming/strengthFirstRule";

export { strengthView };
export { assertNoMedicalLeak } from "./wall";

/** Per-source availability + recency. Freshness is COARSE in Stage 1 (available →
 *  "fresh", missing → "missing") because the strength domains don't all carry a
 *  read date; it gains real staleness when the dated readiness domains join in
 *  Stage 1b (aligning with `domain/snapshot/sourceStatus.ts`). Not surfaced
 *  through the strength view — it enriches the substrate without changing output. */
export type SourceStatus = { available: boolean; freshness: "fresh" | "stale" | "missing" };
export type Domain<T> = { data: T; status: SourceStatus };

const statusOf = (available: boolean): SourceStatus => ({ available, freshness: available ? "fresh" : "missing" });

type Side = "L" | "R" | null;

export type PlayerContext = {
  playerId: string;
  playerName?: string;
  todayIso: string;
  teamId: string | null;
  /** Stubbed null in Stage 1 (see domains.fetchVbtDecrement). */
  vbtDecrement: number | null;
  teamConfig: Domain<{
    sport: string | null; seasonPhase: string | null; palette: PaletteSlots; mdStructures: MdStructures; noMatchWeek?: NoMatchWeek; mdRepsPerSet?: MdRepsPerSet;
    playerPicks?: PlayerExercisePicks; playerGoal?: StrengthGoal;
    /** The team's send mode + the coach's setting for this player: decides whether the player's choices are used. */
    playerChoiceAccess?: PlayerChoiceAccess;
  }>;
  externalLoad: Domain<{
    sprintDropPct: number | null;
    sprintBand: PlayerStrengthSnapshot["sprintExposureBand"];
    codAsymmetryPct: number | null;
    codWeakerSide: Side;
    decelBurdenBand: PlayerStrengthSnapshot["decelBurdenBand"];
    decelBurdenHighStreakDays: number;
  }>;
  forcePlate: Domain<{ valdAsymmetryPct: number | null; valdWeakerSide: Side }>;
  wellness: Domain<PlayerStrengthSnapshot["wellness"]>;
  verdict: Domain<{ action: PlayerStrengthSnapshot["verdict"] }>;
  injury: Domain<{ status: PlayerStrengthSnapshot["injuryStatus"] }>;
  conditioning: Domain<{ fosterMonotony: number | null; fosterStrain: number | null; isCongestedWeek: boolean }>;
  /** noMatchNearby only when true (no match from 4 days back to 5 ahead; never on a coach-chosen MD day). */
  microcycle: Domain<{ mdContext: MdContext; noMatchNearby?: true }>;
  /** Minutes in the most recent match before today — the MD+1 recovery-tier read. */
  matchExposure: Domain<{ lastMatchMinutes: number | null; lastMatchDnp: boolean }>;
  movementDeficit: Domain<{ ledgerEmphases: string[]; correctives: SessionCorrective[]; correctiveEmphases: string[] }>;
  /** The jump test on this week's test day that feeds today's dose (MD-4/MD-5, MD-2, MD-1 only). Absent = none. */
  cmjTest?: Domain<{ test?: CmjDoseTest }>;
  /** NordBord + ForceFrame adduction tests inside their freshness windows (testAddons.ts, brief §4b). Absent = none. */
  strengthTests?: Domain<{ tests?: StrengthTests }>;
  /** The coach's newest decision on a left/right asymmetry (asymmetry_reviews, brief §4b). Absent = never reviewed. */
  asymmetryReview?: Domain<{ review?: AsymmetryReview }>;
  /** Overhead squat / single-leg balance findings that change the session (screenRules.ts, brief §4c). */
  screenFlags?: Domain<{ flags?: ScreenFlags }>;
  /** The player's DSI third within the team, fresh tests only (dsiRule.ts, 2026-12-03). Absent = no read. */
  dsi?: Domain<{ read?: DsiSessionRead; strengthFirst?: StrengthFirstRead }>;
};

export type BuildPlayerContextArgs = {
  playerId: string;
  playerName?: string;
  teamId: string | null;
  todayIso: string;
  /** Coach manual override of MD-context — bypasses the week_plans lookup. */
  mdContextOverride?: MdContext | null;
};

/** The sole IO entry. Runs every domain read in parallel (they don't depend on
 *  each other) and shapes the shared context. */
export async function buildPlayerContext(
  sb: SupabaseClient,
  args: BuildPlayerContextArgs,
): Promise<PlayerContext> {
  const { playerId, playerName, teamId, todayIso } = args;

  const [
    sprintSpeedDropPct,
    sprintExposurePayload,
    cod,
    decel,
    wellness,
    verdict,
    injuryStatus,
    vbtDecrement,
    foster,
    isCongestedWeek,
    mdInfo,
    ledgerEmphases,
    screenCorrectives,
    teamPalette,
    valdAsym,
    teamContext,
    matchExposure,
    playerChoices,
  ] = await Promise.all([
    fetchSprintSpeedDrop(sb, playerId, todayIso),
    loadSprintExposure(sb, { playerId, todayIso, teamId: teamId ?? undefined }),
    fetchCodAsymmetry(sb, playerId, todayIso),
    fetchDecelBurden(sb, playerId, todayIso),
    fetchWellness(sb, playerId, todayIso),
    fetchVerdict(sb, playerId, todayIso),
    fetchInjury(sb, playerId),
    fetchVbtDecrement(sb, playerId, todayIso),
    fetchFoster(sb, playerId, todayIso),
    fetchCongestion(sb, playerId, teamId, todayIso),
    fetchMdContextInfo(sb, teamId, todayIso, args.mdContextOverride ?? null),
    fetchLedgerEmphases(sb, playerId),
    fetchScreenCorrectives(sb, playerId),
    fetchTeamPalette(sb, teamId),
    fetchValdAsymmetry(sb, playerId, todayIso),
    fetchTeamContext(sb, teamId, todayIso),
    fetchLastMatchMinutes(sb, teamId, playerId, todayIso),
    fetchPlayerExercisePicks(sb, playerId, teamId),
  ]);

  // The jump test that feeds today's dose: read only on the days it can change (needs today's MD day first).
  // NordBord / ForceFrame tests that can add a prevention set (fresh tests only).
  // The coach's asymmetry decision (a gap swaps the lift only after the coach confirmed it).
  const [cmjTest, strengthTests, asymmetryReview, screenFlags, dsiRead] = await Promise.all([
    fetchCmjDoseTest(sb, { teamId, playerId, todayIso, md: mdInfo.mdContext }),
    fetchStrengthTests(sb, playerId, todayIso),
    fetchAsymmetryReview(sb, playerId),
    fetchScreenFlags(sb, playerId, todayIso),
    // Best-effort: a failed read is no DSI read (the session is built as before).
    // The team read is shared for 2 minutes (a whole-team send builds every player from the same read).
    // The pull per kg is read from the same team read (strength test first, strengthFirstRule.ts).
    teamId ? loadDsiForTeamCached(sb, teamId).then((m) => {
      const r = relForceLowThirdFor(playerId, m, todayIso);
      return { read: dsiSessionReadFor(playerId, m, todayIso), strengthFirst: r?.inSession ? { nkg: r.value, lower: r.lower, n: r.n, testDate: r.testDate } : null };
    }).catch(() => null) : Promise.resolve(null),
  ]);

  const wellnessAvailable =
    wellness.sleepQuality != null || wellness.muscleSoreness != null ||
    wellness.fatigueEnergy != null || wellness.stressMood != null || wellness.soreAreas.length > 0;

  return {
    playerId,
    playerName,
    todayIso,
    teamId,
    vbtDecrement,
    teamConfig: {
      data: {
        sport: teamContext.sport,
        seasonPhase: teamContext.seasonPhase,
        palette: teamPalette.slots,
        mdStructures: teamPalette.mdStructures,
        ...(Object.keys(teamPalette.noMatchWeek).length > 0 ? { noMatchWeek: teamPalette.noMatchWeek } : {}),
        ...(Object.keys(teamPalette.mdRepsPerSet).length > 0 ? { mdRepsPerSet: teamPalette.mdRepsPerSet } : {}),
        ...(playerChoices?.picks ? { playerPicks: playerChoices.picks } : {}),
        ...(playerChoices?.goal ? { playerGoal: playerChoices.goal } : {}),
        ...(teamId
          ? { playerChoiceAccess: { teamMode: teamContext.sendMode ?? "individualised", on: !!playerChoices?.on, off: !!playerChoices?.off } }
          : {}),
      },
      status: statusOf(
        teamContext.sport != null || teamContext.seasonPhase != null || Object.keys(teamPalette.slots).length > 0,
      ),
    },
    externalLoad: {
      data: {
        sprintDropPct: sprintSpeedDropPct,
        sprintBand: sprintExposurePayload.band,
        codAsymmetryPct: cod.pct,
        codWeakerSide: cod.weakerSide,
        decelBurdenBand: decel.band,
        decelBurdenHighStreakDays: decel.highStreak,
      },
      status: statusOf(
        sprintSpeedDropPct != null || sprintExposurePayload.band != null || cod.pct != null || decel.band != null,
      ),
    },
    forcePlate: {
      data: { valdAsymmetryPct: valdAsym.pct, valdWeakerSide: valdAsym.weakerSide },
      status: statusOf(valdAsym.pct != null),
    },
    wellness: { data: wellness, status: statusOf(wellnessAvailable) },
    verdict: { data: { action: verdict }, status: statusOf(verdict != null) },
    injury: { data: { status: injuryStatus }, status: statusOf(injuryStatus != null) },
    conditioning: {
      data: { fosterMonotony: foster.monotony, fosterStrain: foster.strain, isCongestedWeek },
      status: statusOf(foster.monotony != null),
    },
    // MD context always resolves (defaults to MD-3), so it is never "missing".
    microcycle: {
      data: { mdContext: mdInfo.mdContext, ...(mdInfo.noMatchNearby ? { noMatchNearby: true as const } : {}) },
      status: statusOf(true),
    },
    matchExposure: {
      data: { lastMatchMinutes: matchExposure.minutes, lastMatchDnp: matchExposure.isDnp },
      status: statusOf(matchExposure.minutes != null || matchExposure.isDnp),
    },
    movementDeficit: {
      data: {
        ledgerEmphases,
        correctives: screenCorrectives.correctives,
        correctiveEmphases: screenCorrectives.emphases,
      },
      status: statusOf(ledgerEmphases.length > 0 || screenCorrectives.correctives.length > 0),
    },
    cmjTest: { data: cmjTest ? { test: cmjTest } : {}, status: statusOf(cmjTest != null) },
    strengthTests: { data: strengthTests ? { tests: strengthTests } : {}, status: statusOf(strengthTests != null) },
    asymmetryReview: { data: asymmetryReview ? { review: asymmetryReview } : {}, status: statusOf(asymmetryReview != null) },
    screenFlags: { data: screenFlags ? { flags: screenFlags } : {}, status: statusOf(screenFlags != null) },
    dsi: {
      data: { ...(dsiRead?.read ? { read: dsiRead.read } : {}), ...(dsiRead?.strengthFirst ? { strengthFirst: dsiRead.strengthFirst } : {}) },
      status: statusOf(dsiRead?.read != null || dsiRead?.strengthFirst != null),
    },
  };
}
