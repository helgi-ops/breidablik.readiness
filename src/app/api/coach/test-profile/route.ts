/**
 * GET /api/coach/test-profile[?playerId=…] — the test profile for the coach (brief 2026-12-18 §3–4).
 *
 * For each active player of the coach's team: how he jumps (CMJ strategy against the squad's thirds, with the training
 * focus), his current or latest goal (approved, paused, or finished in the last 90 days) with its outcome read against
 * each test's normal noise, and a soft note when the strategy and the goal point different ways. With `playerId`, that
 * player only. Rules, not AI; read only; never the readiness colour. The coach decides — nothing changes here.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is scoped to that team.
 */

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadTeamTestProfileCached, strategyOf } from "@/lib/micropulse/testProfile/loader";
import { STRATEGY_LABEL, TEST_NOISE_RULE, TEST_PROFILE_CITATIONS, strategyGoalNote, type TestProfileRow } from "@/lib/micropulse/testProfile/scores";
import { goalResultsForPlans } from "@/lib/micropulse/goalPlan/store";
import { noiseReadFromProfile, planUntil } from "@/lib/micropulse/goalPlan/progressLoader";
import { NOISE_READ_QUALITIES, isNoiseReadQuality, outcomeFromTestProfile } from "@/lib/micropulse/goalPlan/outcome";
import { GOAL_METRICS, METRICS, typicalErrorPct, type MetricKey } from "@/lib/micropulse/testProfile";
import type { NoiseRow } from "@/lib/micropulse/testProfile/outcomeReport";
import { QUALITY_LABEL } from "@/lib/micropulse/goalPlan/common";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";
import type { GoalPlanStatus } from "@/lib/micropulse/goalPlan/requests";

export const runtime = "nodejs";

/** A finished goal stays in the table this long. MicroPulse's choice. */
const FINISHED_DAYS = 90;

type PlanRow = { id: string; player_id: string; quality: GoalQuality; status: GoalPlanStatus; start_date: string | null; end_date: string | null; paused_at: string | null; closed_at: string | null };

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const only = new URL(req.url).searchParams.get("playerId");
    const today = new Date().toISOString().slice(0, 10);
    const since = new Date(Date.parse(`${today}T00:00:00Z`) - FINISHED_DAYS * 86_400_000).toISOString().slice(0, 10);

    const [tp, { data: plans, error }, { data: team }] = await Promise.all([
      loadTeamTestProfileCached(sb, teamId, today),
      sb.from("player_goal_plans").select("id, player_id, quality, status, start_date, end_date, paused_at, closed_at")
        .eq("team_id", teamId).in("status", ["approved", "paused", "completed"]).not("start_date", "is", null),
      sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
    ]);
    if (error) throw new Error(error.message);
    // The newest plan per player that is running, paused, or finished in the window.
    const latest = new Map<string, PlanRow>();
    for (const p of (plans ?? []) as PlanRow[]) {
      if (p.status === "completed" && (p.end_date ?? "") < since) continue;
      const cur = latest.get(p.player_id);
      if (!cur || (p.start_date ?? "") > (cur.start_date ?? "")) latest.set(p.player_id, p);
    }
    const coach = await goalResultsForPlans(sb, [...latest.values()].map((p) => p.id));

    const rows: TestProfileRow[] = [];
    for (const [pid, p] of tp.players) {
      if (only && pid !== only) continue;
      const s = strategyOf(tp, pid, today);
      const plan = latest.get(pid);
      let goal: TestProfileRow["goal"] = null;
      if (plan?.start_date && plan.end_date) {
        const raw = isNoiseReadQuality(plan.quality)
          ? noiseReadFromProfile(tp, pid, plan.quality, plan.start_date, plan.end_date, planUntil(plan, today), today, coach.get(plan.id) ?? [])
          : null;
        const o = raw ? outcomeFromTestProfile(raw) : null;
        goal = {
          quality: plan.quality, label: QUALITY_LABEL[plan.quality], status: plan.status, startDate: plan.start_date, endDate: plan.end_date,
          outcome: o?.noise ? {
            status: o.noise.status, label: o.noise.label, verdict: o.verdict, facts: o.noise.facts, nextStep: o.noise.nextStep,
            // The engine's own rule: a goal without a retest is due one from week 6.
            dueRetest: o.noise.status === "no_retest" && plan.status !== "completed" && Math.floor((Date.parse(today) - Date.parse(plan.start_date)) / (7 * 86_400_000)) >= 6,
            changes: raw ? [...raw.primary.map((c) => ({ c, primary: true })), ...raw.guard.map((c) => ({ c, primary: false }))]
              .map(({ c, primary }) => ({ metric: c.metric, primary, band: c.band, changePct: c.changePct, tePct: c.tePct, teSource: c.teSource })) : [],
          } : null,
          note: s ? strategyGoalNote(s.type, plan.quality) : null,
        };
      }
      rows.push({
        playerId: pid, name: p.name,
        strategy: s ? { type: s.type, label: STRATEGY_LABEL[s.type], verdict: s.verdict, facts: s.facts, focus: s.trainingFocus, date: s.date } : null,
        goal,
      });
    }
    rows.sort((a, b) => a.name.localeCompare(b.name));
    // Each goal test's noise and where it comes from (the outcome report shows which are still provisional).
    const noiseMetrics = [...new Set(NOISE_READ_QUALITIES.flatMap((q) => [...GOAL_METRICS[q].primary, ...GOAL_METRICS[q].guard]))] as MetricKey[];
    const noise: NoiseRow[] = noiseMetrics.map((m) => {
      const t = typicalErrorPct(m, tp.pairs[m]);
      return { metric: m, label: METRICS[m].label, tePct: Math.round(t.te * 10) / 10, source: t.source, pairs: tp.pairs[m]?.length ?? 0 };
    });
    return NextResponse.json({
      ok: true, today, rows, noise, teamName: (team as { name?: string } | null)?.name ?? null, cutsFrom: tp.cutsFrom, rule: TEST_NOISE_RULE, citations: TEST_PROFILE_CITATIONS,
      method: {
        en: `How he jumps: the latest jump of the last 12 months (mean of the two best jumps) against the squad's thirds from ${tp.cutsFrom} players — jump height, and time to take-off for quick or slow. A shown read; it never changes a plan or the readiness colour.`,
        is: `Hvernig hann stekkur: nýjasta stökk síðustu 12 mánaða (meðaltal tveggja bestu stökkanna) á móti þriðjungum hópsins frá ${tp.cutsFrom} leikmönnum — stökkhæð, og tími að flugtaki fyrir snöggt eða hægt. Aðeins sýnt; breytir aldrei plani né lit dagsins.`,
      },
    });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
