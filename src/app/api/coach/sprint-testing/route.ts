/**
 * GET /api/coach/sprint-testing?date=YYYY-MM-DD[&player=<uuid>] — the coach's Sprint testing page (2026-12-08).
 *
 * The coach's current team: every active player's 30 m sprint with its 10 m split on one test day (the asked day,
 * else the newest), squad medians, own-best change, the acceleration / speed profile, the position-group comparison and, with `player`, that
 * player's sprint history. Read-only; descriptive (never a plan, a goal or the readiness colour). Rules, not AI.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is filtered to that team and its active roster.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { resolveBenchmarkPop } from "@/lib/micropulse/vald/benchmarks";
import { buildSprintDay, buildSprintHistory, type SprintRow } from "@/lib/micropulse/sprintTesting/sprintDay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Raw = { id: string; player_id: string; test_date: string; test_type: string; result_value: number | string | null; split_10m_s: number | string | null; source: string | null; notes: string | null };
const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const url = new URL(req.url);
    const askedDate = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("date") ?? "") ? url.searchParams.get("date") : null;
    const askedPlayer = url.searchParams.get("player");

    const [{ data: players }, { data: team }, raw] = await Promise.all([
      sb.from("players").select("id, full_name, position").eq("team_id", teamId).eq("is_active", true).order("full_name"),
      sb.from("teams").select("name, gender, sport").eq("id", teamId).maybeSingle(),
      fetchAllPages<Raw>((from, to) => sb.from("player_fitness_test")
        .select("id, player_id, test_date, test_type, result_value, split_10m_s, source, notes")
        .eq("team_id", teamId).in("test_type", ["sprint_10m", "sprint_30m"]).order("id").range(from, to)),
    ]);
    const roster = ((players ?? []) as { id: string; full_name: string | null; position: string | null }[]).map((p) => ({ id: p.id, name: p.full_name ?? "", position: p.position }));
    const rows: SprintRow[] = raw.flatMap((r) => {
      const seconds = num(r.result_value);
      if (seconds == null || !r.test_date) return [];
      return [{ playerId: r.player_id, date: r.test_date.slice(0, 10), type: r.test_type as SprintRow["type"], seconds, split10: num(r.split_10m_s), source: r.source, notes: r.notes }];
    });
    const pop = resolveBenchmarkPop((team as { gender?: string | null } | null)?.gender, (team as { sport?: string | null } | null)?.sport);
    const day = buildSprintDay(rows, roster, askedDate, pop, (team as { sport?: string | null } | null)?.sport ?? null);
    const onRoster = askedPlayer && roster.some((p) => p.id === askedPlayer);
    const history = onRoster ? buildSprintHistory(rows.filter((r) => r.playerId === askedPlayer)) : null;
    return NextResponse.json({ ok: true, pop, teamName: (team as { name?: string | null } | null)?.name ?? null, day, history: onRoster ? { playerId: askedPlayer, days: history } : null });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
