/**
 * The connector's tools (roadmap 2027 item 6): what the team's own AI may read. Read-only, one team (the key's), load
 * and drills only — never wellness answers, the readiness colour, injuries or anything medical (decided 2026-12-18).
 * Each answer is the rule engine's own read (verdict → facts → confidence → numbers), with its method and sources,
 * so the AI explains MicroPulse's rules and never makes the call itself. Player names only when the team shares them;
 * otherwise a stable code (keys.ts). Server only.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bi } from "@/lib/micropulse/drillIntensity/index";
import { loadWeekExposure } from "@/lib/micropulse/drillIntensity/weekExposureLoader";
import { EXPOSURE_METHOD, exposureOrder, exposureStatus } from "@/lib/micropulse/drillIntensity/weekExposureRead";
import { WEEK_EXPOSURE_CITATIONS } from "@/lib/micropulse/drillIntensity/weekExposure";
import { EFFORTS_METHOD } from "@/lib/micropulse/drillIntensity/movement";
import { loadWeekPlan } from "@/lib/micropulse/drillIntensity/weekPlanLoader";
import { loadDrillIntensity } from "@/lib/micropulse/drillIntensity/loader";
import { STIMULUS_LABEL, STIMULUS_METHOD } from "@/lib/micropulse/drillIntensity/stimulus";
import { loadDrillWeeks } from "@/lib/micropulse/drillIntensity/weekLoader";
import { buildSeasonRead, PLAN_VS_PLAYED_METHOD, PLAYED_LABEL } from "@/lib/micropulse/drillIntensity/planVsPlayed";
import { playerLabels, scrubNames } from "./keys";

export type Lang = "en" | "is";
export type ToolContext = { sb: SupabaseClient; teamId: string; today: string };
export type ToolDef = { name: string; title: string; description: string; inputSchema: Record<string, unknown> };

const LANG_PROP = { lang: { type: "string", enum: ["en", "is"], description: "Language of the texts: en (default) or is (Icelandic)." } };
const SOURCE = "MicroPulse rules (computed, not AI). Explain them; do not change the verdict or add targets of your own.";

export const TOOLS: ToolDef[] = [
  {
    name: "team_overview",
    title: "Team overview",
    description: "Start here. The team, today's date, the next match and today's MD day, what this connector can read, and whether players are named or coded (P-xxxx).",
    inputSchema: { type: "object", properties: { ...LANG_PROP }, additionalProperties: false },
  },
  {
    name: "week_against_match",
    title: "Training week against the match",
    description: "Running (high-speed running) and hard movements each player got from training this week, in matches of his own match level (1.0 = what he does in 90 minutes of a match). While the week runs: who is under half a match of running so far and how many days are left before the match. Answers 'who is short on running before Saturday?'. Shown, not judged against a target.",
    inputSchema: { type: "object", properties: { ...LANG_PROP, weeks_back: { type: "integer", minimum: 0, maximum: 25, description: "0 = this week (default), 1 = last week, …" } }, additionalProperties: false },
  },
  {
    name: "drill_suggestion_this_week",
    title: "Drill suggestion for the rest of this week",
    description: "When this week's running is heading under the match: the day left before the match, how much is missing, and drills from the team's own library with their measured dose (sets × minutes) and how many players each would bring to half a match. The rule picks; the coach decides. Includes the coach's earlier yes / no on this week's suggestions.",
    inputSchema: { type: "object", properties: { ...LANG_PROP }, additionalProperties: false },
  },
  {
    name: "drills_by_type",
    title: "The team's drills by what they played as",
    description: "Every drill the team has run with GPS: what it played as (mechanical, mixed, locomotive or light — each player against his own match level per minute), how often it gave its planned type, minutes per run and per-minute numbers. Use it for 'which drill should I take on MD-3?': MD-4 is a mechanical day, MD-3 and MD-2 locomotive days in MicroPulse's week (the team's own Week setup or Meso plan can say otherwise).",
    inputSchema: { type: "object", properties: { ...LANG_PROP, type: { type: "string", enum: ["mechanical", "mixed", "locomotive", "light"], description: "Only drills that played as this type." } }, additionalProperties: false },
  },
  {
    name: "plan_vs_played",
    title: "Planned against played over the season",
    description: "Each training session's planned type (Week setup, Meso plan or MD day) against what it played as, and the season added up by goal, MD day and month. Shows how the team really trains against the plan.",
    inputSchema: { type: "object", properties: { ...LANG_PROP, sessions: { type: "integer", minimum: 0, maximum: 60, description: "How many of the latest sessions to list (default 12)." } }, additionalProperties: false },
  },
];

const r2 = (x: number | null | undefined) => (x == null ? null : Math.round(x * 100) / 100);

async function teamPlayers(ctx: ToolContext): Promise<{ names: Record<string, string>; share: boolean }> {
  const [pl, st] = await Promise.all([
    ctx.sb.from("players").select("id, full_name").eq("team_id", ctx.teamId),
    ctx.sb.from("team_ai_connector").select("share_names").eq("team_id", ctx.teamId).maybeSingle(),
  ]);
  const names: Record<string, string> = {};
  for (const p of (pl.data ?? []) as Array<{ id: string; full_name: string | null }>) if (p.full_name) names[p.id] = p.full_name;
  return { names, share: (st.data as { share_names?: boolean } | null)?.share_names === true };
}

/** Coach-written free text (session names) can name a player or an injury: replaced everywhere in an answer. */
export function withoutTexts<T>(body: T, texts: ReadonlyArray<string>, by: string): T {
  const xs = [...new Set(texts.map((t) => t.trim()).filter((t) => t.length >= 2))].sort((a, b) => b.length - a.length);
  if (!xs.length) return body;
  return JSON.parse(JSON.stringify(body, (_k, v) => (typeof v === "string" ? xs.reduce((acc, t) => acc.split(t).join(by), v) : v))) as T;
}

type Run = (ctx: ToolContext, args: Record<string, unknown>, L: (b: Bi) => string, who: (id: string) => string) => Promise<Record<string, unknown>>;

const RUNNERS: Record<string, Run> = {
  async team_overview(ctx, _a, L) {
    const [team, next] = await Promise.all([
      ctx.sb.from("teams").select("name, sport").eq("id", ctx.teamId).maybeSingle(),
      ctx.sb.from("match_schedule").select("match_date").eq("team_id", ctx.teamId).gte("match_date", ctx.today).order("match_date", { ascending: true }).limit(1),
    ]);
    const nm = ((next.data ?? []) as Array<{ match_date: string }>)[0]?.match_date ?? null;
    const days = nm ? Math.round((Date.parse(`${nm}T00:00:00Z`) - Date.parse(`${ctx.today}T00:00:00Z`)) / 86_400_000) : null;
    const t = team.data as { name?: string | null; sport?: string | null } | null;
    return {
      team: t?.name ?? null, sport: t?.sport ?? null, today: ctx.today,
      next_match: nm, today_md_day: days == null ? null : days === 0 ? "MD" : `MD-${days}`,
      can_read: TOOLS.filter((x) => x.name !== "team_overview").map((x) => x.title),
      never_shared: L({ en: "Wellness answers, the readiness colour, injuries and anything medical are not available here.", is: "Svör úr innritun, litur dagsins, meiðsli og læknisfræðileg gögn eru ekki aðgengileg hér." }),
    };
  },

  async week_against_match(ctx, a, L, who) {
    const back = Math.max(0, Math.min(25, Number(a.weeks_back) || 0));
    const weeks = await loadWeekExposure(ctx.sb, ctx.teamId, { today: ctx.today, weeks: back + 1 });
    const w = weeks[back] ?? null;
    if (!w) return { verdict: L({ en: "No GPS week to read for that week.", is: "Engin GPS-vika til að lesa þá viku." }) };
    const sf = w.soFar;
    return {
      week_start: w.weekStart,
      so_far: sf ? { through: sf.through, next_match: sf.nextMatch, days_left: sf.daysLeft, verdict: L(sf.verdict), facts: sf.facts.map(L), under_half_a_match: sf.under.map(who) } : null,
      verdict: L(w.team.verdict), facts: w.team.facts.map(L), if_then: w.team.counterfactual ? L(w.team.counterfactual) : null, confidence: L(w.team.confidence),
      movement_counted_as: w.movement === "efforts" ? "accelerations + braking (GPS; this team's units send no IMA)" : "hard movements (IMA)",
      players: exposureOrder(w.team.players).map((p) => ({
        player: who(p.player_id),
        running_from_training: r2(p.run.training), movement_from_training: r2(p.move.training),
        running_from_match: r2(p.run.match), match_minutes: p.matchMinutes ? Math.round(p.matchMinutes) : 0,
        sessions: p.sessions, status: L(exposureStatus(p, sf).text), high_speed_m_missing: !sf ? p.missingHsrM : null,
      })),
      unit: "matches of the player's own match level (1.0 = 90 minutes of a match)",
      method: L(EXPOSURE_METHOD) + (w.movement === "efforts" ? ` ${L(EFFORTS_METHOD)}` : ""),
      sources: WEEK_EXPOSURE_CITATIONS,
    };
  },

  async drill_suggestion_this_week(ctx, _a, L, who) {
    const p = await loadWeekPlan(ctx.sb, ctx.teamId, { today: ctx.today });
    if (!p) return { verdict: L({ en: "No suggestion this week: the week has no so-far read (its match is played, or fewer than 2 sessions with GPS).", is: "Engin tillaga í vikunni: vikan hefur engan lestur hingað til (leikurinn er búinn eða færri en 2 æfingar með GPS)." }) };
    const r = p.read;
    const sessionNames = [...r.sessions.map((s) => s.name), r.suggestion?.session?.name ?? ""];
    return withoutTexts({
      week_start: p.weekStart, through: r.through, next_match: r.nextMatch,
      verdict: L(r.verdict), facts: r.facts.map(L), confidence: L(r.confidence), note: r.note ? L(r.note) : null,
      planned_sessions: r.sessions.map((s) => ({ date: s.date, running_matches: r2(s.run), movement_matches: r2(s.move), drills_not_measured: s.unmeasured.length })),
      still_under_after_plan: r.after.under.map(who),
      suggestion: r.suggestion ? {
        day: r.suggestion.day, md_day: r.suggestion.md, gap_in_matches: r2(r.suggestion.gap),
        if_then: L(r.suggestion.counterfactual),
        options: r.suggestion.options.map((o) => ({ drill: o.code ?? o.name, name: o.name, sets: o.sets, minutes_per_set: o.setMin, minutes: o.minutes, adds_running_matches: r2(o.run), players_reaching_half_a_match: o.reach, measured_runs: o.runs, few_runs: o.few })),
      } : null,
      // The coach's yes / no only: a decline reason is free text (it can name a player or an injury), so it stays in MicroPulse.
      coach_decisions: p.decisions.map((d) => ({ day: d.day, drill: d.drillName, decision: d.decision })),
      rule: "The rule picks the drills; the coach accepts or declines in MicroPulse (logged with a reason).",
    }, sessionNames, L({ en: "the planned session", is: "skipulagða æfingin" }));
  },

  async drills_by_type(ctx, a, L) {
    const want = typeof a.type === "string" ? a.type : null;
    const d = await loadDrillIntensity(ctx.sb, ctx.teamId);
    const drills = d.drills.filter((x) => x.kind !== "warmup").filter((x) => !want || x.measured?.type === want);
    return {
      verdict: L(d.verdict), facts: d.facts.map(L), confidence: L(d.confidence),
      filter: want, drills: drills.map((x) => ({
        drill: x.code ?? x.name, name: x.name, kind: x.kind,
        planned_as: x.planned ? L(STIMULUS_LABEL[x.planned.type as keyof typeof STIMULUS_LABEL] ?? { en: x.planned.type, is: x.planned.type }) : null,
        played_as: x.measured?.type ? L(PLAYED_LABEL[x.measured.type]) : null,
        high_speed_running_pct_of_match: x.measured?.hsrPct ?? null, hard_movements_pct_of_match: x.measured?.imaPct ?? null,
        runs: x.runs.length, typed_runs: x.hitRate?.typed ?? null, runs_that_gave_planned_type: x.hitRate?.hits ?? null,
        minutes_per_run: x.minPerRun, players: x.players, pitch_m: x.lengthM && x.widthM ? `${x.lengthM} × ${x.widthM}` : null,
        last_run: x.lastDate, per_minute: x.avg,
        planned_vs_played: x.stimulusRead ? L(x.stimulusRead.text) : null, pitch_suggestion: x.pitchFix ? L(x.pitchFix) : null,
      })),
      method: `${L(d.method)} ${L(STIMULUS_METHOD)}`,
    };
  },

  async plan_vs_played(ctx, a, L) {
    const n = Math.max(0, Math.min(60, a.sessions == null ? 12 : Number(a.sessions) || 0));
    const r = buildSeasonRead(await loadDrillWeeks(ctx.sb, ctx.teamId));
    const row = (x: (typeof r.byGoal)[number]) => ({ group: L(x.label), sessions: x.sessions, as_planned: x.asPlanned, played_as: Object.fromEntries(Object.entries(x.played).map(([k, v]) => [L(PLAYED_LABEL[k as keyof typeof PLAYED_LABEL]), v])) });
    return {
      verdict: L(r.verdict), facts: r.facts.map(L), confidence: L(r.confidence), from: r.from, to: r.to,
      sessions: r.sessions.slice(0, n).map((s) => ({ date: s.date, md_day: s.mdLabel, planned: s.goal, played: s.played, as_planned: s.asPlanned, line: L(s.line) })),
      by_goal: r.byGoal.map(row), by_md_day: r.byMd.map(row), by_month: r.byMonth.map(row),
      method: L(PLAN_VS_PLAYED_METHOD),
    };
  },
};

/** Runs one tool for the key's team. Unknown tool → null. */
export async function runTool(ctx: ToolContext, name: string, args: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const run = RUNNERS[name];
  if (!run) return null;
  const lang: Lang = args.lang === "is" ? "is" : "en";
  const L = (b: Bi) => b[lang];
  const { names, share } = await teamPlayers(ctx);
  const labels = playerLabels(ctx.teamId, names, share);
  const who = (id: string) => labels[id] ?? playerLabels(ctx.teamId, names, share, [id])[id];
  const body = await run(ctx, args, L, who);
  const out = { source: SOURCE, player_names: share ? "shared by the team" : "coded (P-xxxx); the coach has the code list in MicroPulse", ...body };
  if (share) return out;
  // No names left anywhere in the answer, whatever an engine text says.
  return JSON.parse(JSON.stringify(out, (_k, v) => (typeof v === "string" ? scrubNames(v, names, labels) : v))) as Record<string, unknown>;
}

