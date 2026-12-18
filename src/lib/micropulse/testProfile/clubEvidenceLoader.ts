import "server-only";

/**
 * The club's own evidence (roadmap 2027 item 9), server read: every noise-read goal the team has started, the player's
 * jump style at the start, the goal's outcome (the same read as the goal card), and the coach's decisions. Read only
 * apart from `saveEvidenceDecision`, the one writer of team_evidence_decisions.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadTeamTestProfileCached, strategyOf } from "./loader";
import { buildClubEvidence, type ClubEvidence, type EvidenceCase, type EvidenceDecision, type EvidenceFinding, type EvidenceQuality } from "./clubEvidence";
import { goalResultsForPlans } from "@/lib/micropulse/goalPlan/store";
import { noiseReadFromProfile, planUntil } from "@/lib/micropulse/goalPlan/progressLoader";
import { isNoiseReadQuality } from "@/lib/micropulse/goalPlan/outcome";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";
import type { GoalPlanStatus } from "@/lib/micropulse/goalPlan/requests";

type PlanRow = { id: string; player_id: string; quality: GoalQuality; status: GoalPlanStatus; start_date: string | null; end_date: string | null; paused_at: string | null; closed_at: string | null };
type DecisionRow = { finding_key: string; decision: "accepted" | "rejected"; reason: string; decided_at: string; snapshot: { text?: { en: string; is: string } } | null };

export async function loadClubEvidence(sb: SupabaseClient, teamId: string, today: string): Promise<ClubEvidence> {
  const [tp, plansRes, decRes] = await Promise.all([
    loadTeamTestProfileCached(sb, teamId, today),
    sb.from("player_goal_plans").select("id, player_id, quality, status, start_date, end_date, paused_at, closed_at")
      .eq("team_id", teamId).in("status", ["approved", "paused", "completed", "cancelled"]).not("start_date", "is", null).not("end_date", "is", null)
      .order("start_date", { ascending: true }).order("id"),
    sb.from("team_evidence_decisions").select("finding_key, decision, reason, decided_at, snapshot")
      .eq("team_id", teamId).order("decided_at", { ascending: true }).limit(500),
  ]);
  if (plansRes.error) throw new Error(plansRes.error.message);
  if (decRes.error) throw new Error(decRes.error.message);
  const plans = ((plansRes.data ?? []) as PlanRow[]).filter((p) => isNoiseReadQuality(p.quality) && p.start_date! <= today);
  const coach = await goalResultsForPlans(sb, plans.map((p) => p.id));
  const cases: EvidenceCase[] = [];
  for (const p of plans) {
    const player = tp.players.get(p.player_id);
    if (!player) continue; // left the squad
    // A plan stopped before it ran a week is not a case.
    if (p.status === "cancelled" && (p.closed_at ?? "").slice(0, 10) < p.start_date!) continue;
    const q = p.quality as EvidenceQuality;
    const o = noiseReadFromProfile(tp, p.player_id, q, p.start_date!, p.end_date!, planUntil(p, today), today, coach.get(p.id) ?? []);
    const style = strategyOf(tp, p.player_id, p.start_date!)?.type ?? "unknown";
    const retestDate = o.weeks != null ? new Date(Date.parse(`${p.start_date}T00:00:00Z`) + o.weeks * 7 * 86_400_000).toISOString().slice(0, 10) : null;
    cases.push({ playerId: p.player_id, name: player.name, quality: q, startDate: p.start_date!, style, status: o.status, retestDate });
  }
  const decisions: EvidenceDecision[] = ((decRes.data ?? []) as DecisionRow[]).map((d) => ({
    findingKey: d.finding_key, decision: d.decision, reason: d.reason, decidedAt: d.decided_at, byName: null,
    text: d.snapshot?.text ?? { en: d.finding_key, is: d.finding_key },
  }));
  return buildClubEvidence(cases, { today, decisions });
}

/** Log a coach's accept / reject of a finding that the data shows right now. */
export async function saveEvidenceDecision(sb: SupabaseClient, args: { teamId: string; coachUserId: string; finding: EvidenceFinding; decision: "accepted" | "rejected"; reason: string }): Promise<void> {
  const { finding: f } = args;
  const { error } = await sb.from("team_evidence_decisions").insert({
    team_id: args.teamId, finding_key: f.key, decision: args.decision, reason: args.reason.trim(), decided_by: args.coachUserId,
    snapshot: { text: f.text, kind: f.kind, strength: f.strength, better: f.better, worse: f.worse, gap: f.gap, gapInterval: f.gapInterval },
  });
  if (error) throw new Error(error.message);
}
