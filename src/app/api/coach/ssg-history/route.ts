/**
 * GET /api/coach/ssg-history[?format=<drill id>|?view=intensity|?view=weeks] — the coach's drill-intensity / SSG page (2026-12-10).
 *
 * `view=weeks` also carries the training week against the match (weekExposure, 2026-12-18): running and hard movements
 * from training in matches of the player's own match level, for the last 26 weeks.
 *
 * `view=week-now` (2026-12-18): this week's training running so far, per judged player, for Build Session's forecast.
 *
 * `view=intensity` (2026-12-11): every drill the team has run with GPS, drill against drill, per player per minute.
 *
 * `view=players` (roadmap 2027 item 8): who keeps coming out short in the same kind of drill, with a top-up.
 *
 * Without `format`: every small-sided game in the team's drill library with how often it has been run with GPS, and
 * the SSG periods of the last 90 days not tied to a game yet. With `format`: that game's runs, one per day it was
 * run, and the latest run against the one before. Read-only; shown, never judged (never a plan, a goal or the
 * readiness colour). Rules, not AI.
 *
 * Coach of the team only (requireCoachAccessForTeam); every read is filtered to that team.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { loadSsgDetail, loadSsgOverview } from "@/lib/micropulse/ssgHistory/loader";
import { loadDrillIntensity, loadPeriodShape } from "@/lib/micropulse/drillIntensity/loader";
import { loadDrillWeeks } from "@/lib/micropulse/drillIntensity/weekLoader";
import { WEEK_METHOD } from "@/lib/micropulse/drillIntensity/week";
import { loadWeekExposure } from "@/lib/micropulse/drillIntensity/weekExposureLoader";
import { WEEK_EXPOSURE_CITATIONS } from "@/lib/micropulse/drillIntensity/weekExposure";
import { loadPlayerInDrill } from "@/lib/micropulse/drillIntensity/playerInDrillLoader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const params = new URL(req.url).searchParams;
    const format = params.get("format");
    const teamNameOf = async () => ((await sb.from("teams").select("name").eq("id", teamId).maybeSingle()).data as { name?: string | null } | null)?.name ?? null;

    if (format) {
      if (!UUID.test(format)) return NextResponse.json({ error: "Unknown game" }, { status: 400 });
      const [detail, teamName] = await Promise.all([loadSsgDetail(sb, teamId, format), teamNameOf()]);
      if (!detail) return NextResponse.json({ error: "Drill not found for this team" }, { status: 404 });
      return NextResponse.json({ ok: true, teamId, teamName, detail });
    }

    if (params.get("view") === "weeks") {
      const [weeks, exposure, teamName] = await Promise.all([loadDrillWeeks(sb, teamId), loadWeekExposure(sb, teamId), teamNameOf()]);
      // No drill read at all: say how the team's sessions are cut (whole sessions = cut drills into periods).
      const periods = weeks.length ? null : await loadPeriodShape(sb, teamId);
      return NextResponse.json({ ok: true, teamId, teamName, weeks, method: WEEK_METHOD, exposure, exposureCitations: WEEK_EXPOSURE_CITATIONS, periods });
    }

    // `view=week-now` (2026-12-18, Build Session's forecast): this week's training running so far, in matches, for each
    // player the week read judges — no names. Null when the week has no so-far read (its match is played, or no data).
    if (params.get("view") === "week-now") {
      const [cur] = await loadWeekExposure(sb, teamId, { weeks: 1 });
      const sf = cur?.soFar ?? null;
      const runs = sf ? cur.team.players.filter((p) => p.status !== "not_judged" && p.run.training != null).map((p) => p.run.training as number) : [];
      return NextResponse.json({ ok: true, week: sf ? { weekStart: cur.weekStart, through: sf.through, nextMatch: sf.nextMatch, runs } : null });
    }

    if (params.get("view") === "players") {
      const [players, teamName] = await Promise.all([loadPlayerInDrill(sb, teamId), teamNameOf()]);
      return NextResponse.json({ ok: true, teamId, teamName, players });
    }

    if (params.get("view") === "intensity") {
      const [intensity, teamName] = await Promise.all([loadDrillIntensity(sb, teamId), teamNameOf()]);
      const periods = intensity.drills.length ? null : await loadPeriodShape(sb, teamId);
      return NextResponse.json({ ok: true, teamId, teamName, intensity, periods });
    }

    const [overview, teamName] = await Promise.all([loadSsgOverview(sb, teamId), teamNameOf()]);
    return NextResponse.json({ ok: true, teamId, teamName, overview });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
