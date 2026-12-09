import "server-only";

/**
 * Reads the gym TV by goal for one team (2026-12-08), for the route `/api/coach/display/goals`. Read-only: plan
 * statuses are not synced here (the goal card and the coach list do that). Injured / rehab players are left out and only
 * counted: the TV hangs in the gym, and injury status is the coach's. The rules are in `goalDisplay.ts`.
 */

import { loadTeamSpeedSets } from "@/lib/micropulse/vbtLoad/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchMdContextInfo, fetchTeamContext, fetchTeamPalette } from "@/lib/micropulse/playerContext/domains";
import { loadTeamCalendar, unavailablePlayerIds } from "@/lib/micropulse/goalPlan/todayLoader";
import type { GoalPlan, GoalQuality } from "@/lib/micropulse/goalPlan/types";
import { buildStrengthSession } from ".";
import { loadCoachStrengthRules } from "./coachStrengthRules";
import {
  TYPICAL_MDS, buildGoalDisplay, displayBlocks, typicalWeek, withWarmUpExtras, splitShared,
  type DisplayLang, type DisplayMdKey, type DisplayPlanRow, type GoalDisplay, type TypicalMd,
} from "./goalDisplay";
import { loadDsiGoalSuggestions } from "./loadDsiForTeam";
import { resolveCurrentBlock } from "./resolveCurrentBlock";
import { activationMenuForTeam, tvWarmUpExercises } from "@/lib/micropulse/activation/catalogue";
import { normalizeSendMode } from "./sendMode";
import type { MdContext, PlayerStrengthSnapshot } from "./types";

export type GoalDisplayPayload = {
  today: string;
  teamName: string | null;
  mdKey: DisplayMdKey;
  /** The MD day shown. "OFF" = match day: no gym session. */
  md: MdContext;
  todayMd: MdContext;
  /** No match from 4 days back to 5 ahead: today's MD day is the MD-3 default. */
  noMatchNearby: boolean;
  /** The typical week (match on Saturday), not this week's real days. */
  typical: boolean;
  date: string;
  /** The typical week's gym days that hold a team session (the MD buttons). */
  options: TypicalMd[];
  /** Active players left out today (injured / rehab): a count only. */
  notListed: number;
  display: GoalDisplay | null;
};

export async function loadGoalDisplay(sb: SupabaseClient, teamId: string, mdKey: DisplayMdKey, lang: DisplayLang, today: string): Promise<GoalDisplayPayload> {
  const [teamRes, ctx, palette, mdInfo, block, rules, playersRes, plansRes, suggestions] = await Promise.all([
    sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
    fetchTeamContext(sb, teamId, today),
    fetchTeamPalette(sb, teamId),
    fetchMdContextInfo(sb, teamId, today, null),
    resolveCurrentBlock(sb, teamId, today),
    loadCoachStrengthRules(sb, teamId),
    sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true),
    sb.from("player_goal_plans").select("id, player_id, quality, plan, start_date").eq("team_id", teamId).eq("status", "approved"),
    loadDsiGoalSuggestions(sb, teamId, today),
  ]);

  const roster = ((playersRes.data ?? []) as { id: string; full_name: string | null }[]).map((p) => ({ id: p.id, name: p.full_name ?? "" }));
  const out = await unavailablePlayerIds(sb, roster.map((p) => p.id));
  const players = roster.filter((p) => !out.has(p.id));
  const plans: DisplayPlanRow[] = ((plansRes.data ?? []) as { id: string; player_id: string; quality: GoalQuality; plan: GoalPlan | null; start_date: string | null }[])
    .filter((r) => r.plan && r.start_date)
    .map((r) => ({ playerId: r.player_id, planId: r.id, quality: r.quality, plan: r.plan!, startDate: r.start_date! }));

  // The day: today's real one, or the chosen day of the typical week.
  const typical = mdKey === "today" ? null : typicalWeek(today, mdKey, palette.mdStructures);
  const md: MdContext = mdKey === "today" ? mdInfo.mdContext : mdKey;
  const date = typical?.date ?? today;
  const cal = typical?.cal ?? (await loadTeamCalendar(sb, teamId, today));

  // The team stand-in: the team's list and MD setup, full readiness, no player signals.
  const base: PlayerStrengthSnapshot = {
    playerId: "team", todayIso: date, mdContext: md, verdict: "FULL",
    sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
    wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
    vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
    sport: ctx.sport, seasonPhase: ctx.seasonPhase,
    teamPalette: palette.slots, mdStructures: palette.mdStructures, noMatchWeek: palette.noMatchWeek, mdRepsPerSet: palette.mdRepsPerSet,
    ...(!typical && mdInfo.noMatchNearby ? { noMatchNearby: true as const } : {}),
  };
  const mode = normalizeSendMode(ctx.sendMode);
  const blockRule = block ? rules?.block?.[`${block.goalKey}:${block.phase}`] ?? null : null;

  // Each player's measured sets in the lifts bar speed covers (the squad's slope needs the whole roster's).
  // Fail-safe: no weights on the screen rather than no screen.
  const speedSets = md === "OFF" ? undefined : await loadTeamSpeedSets(sb, roster.map((p) => p.id)).catch(() => undefined);
  const built = md === "OFF" ? null : buildGoalDisplay({ lang, date, base, cal, mode, block, blockRule, players, plans, suggestions, speedSets });
  // The team's activation core exercises in every group's warm-up (the coach's call, 2026-12-09).
  const menu = activationMenuForTeam(teamId);
  const extras = menu ? tvWarmUpExercises(menu).map((e) => ({ name: e.name.en, dose: lang === "IS" ? e.dose.is : e.dose.en })) : [];
  // What every group does the same is shown once across the screen (warm-up, primer, the shared last blocks).
  const display = built ? splitShared(withWarmUpExtras(built, extras, lang)) : null;

  const options = TYPICAL_MDS.filter((m) => {
    const { noMatchNearby: _skip, ...rest } = base;
    void _skip;
    return displayBlocks(buildStrengthSession({ ...rest, mdContext: m, todayIso: typicalWeek(today, m).date }, [], { mode }), lang).length > 0;
  });

  return {
    today,
    teamName: (teamRes.data as { name?: string | null } | null)?.name ?? null,
    mdKey,
    md,
    todayMd: mdInfo.mdContext,
    noMatchNearby: mdInfo.noMatchNearby,
    typical: !!typical,
    date,
    options,
    notListed: roster.length - players.length,
    display,
  };
}
