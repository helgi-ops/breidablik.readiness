export const runtime = "nodejs";

/**
 * GET /api/coach/drill-periods/unmatched?team_id=…&days=7
 *
 * The team's Catapult periods of the last `days` days (player_drill_load), one entry per day and period,
 * with whether each is tied to a drill, and the share of training minutes (warm-up excluded) that is.
 * Team-scoped: every query filters on the coach's checked team.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { summarizePeriods, type PeriodLoadRow } from "@/lib/micropulse/drillActuals/unmatched";

const PAGE = 1000;

export async function GET(req: NextRequest) {
  try {
    const teamId = req.nextUrl.searchParams.get("team_id");
    if (!teamId) return NextResponse.json({ ok: false, error: "team_id is required" }, { status: 400 });
    const days = Math.min(60, Math.max(1, Number(req.nextUrl.searchParams.get("days") ?? 7) || 7));

    const sb = getSupabase();
    await requireCoachAccessForTeam(sb, req, teamId);

    const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    const rows: PeriodLoadRow[] = [];
    for (let off = 0; ; off += PAGE) {
      const { data, error } = await sb
        .from("player_drill_load")
        .select("session_date, period_norm, period_name, period_order, drill_id, matched_by, player_id, duration_min")
        .eq("team_id", teamId)
        .gte("session_date", from)
        .order("session_date", { ascending: false })
        .order("period_norm", { ascending: true })
        .order("player_id", { ascending: true })
        .range(off, off + PAGE - 1);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      rows.push(...((data ?? []) as PeriodLoadRow[]));
      if (!data || data.length < PAGE) break;
    }

    const { periods, kpi } = summarizePeriods(rows);

    // Names of the drills already tied, for the list.
    const ids = [...new Set(periods.map((p) => p.drillId).filter((x): x is string => !!x))];
    const names = new Map<string, { name: string; code: string | null }>();
    if (ids.length) {
      const { data } = await sb.from("drill_library").select("id, drill_name, drill_code").in("id", ids);
      for (const d of (data ?? []) as Array<{ id: string; drill_name: string; drill_code: string | null }>) names.set(d.id, { name: d.drill_name, code: d.drill_code });
    }

    return NextResponse.json({
      ok: true,
      days,
      from,
      kpi,
      periods: periods.map((p) => ({ ...p, drillName: p.drillId ? names.get(p.drillId)?.name ?? null : null, drillCode: p.drillId ? names.get(p.drillId)?.code ?? null : null })),
    });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
