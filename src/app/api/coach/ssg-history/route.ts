/**
 * GET /api/coach/ssg-history[?format=<drill id>|?view=intensity|?view=weeks] — the coach's drill-intensity / SSG page (2026-12-10).
 *
 * `view=weeks` also carries the training week against the match (weekExposure, 2026-12-18): running and hard movements
 * from training in matches of the player's own match level, for the last 26 weeks.
 *
 * `view=intensity` (2026-12-11): every drill the team has run with GPS, drill against drill, per player per minute.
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
import { loadDrillIntensity } from "@/lib/micropulse/drillIntensity/loader";
import { loadDrillWeeks } from "@/lib/micropulse/drillIntensity/weekLoader";
import { WEEK_METHOD } from "@/lib/micropulse/drillIntensity/week";
import { loadWeekExposure } from "@/lib/micropulse/drillIntensity/weekExposureLoader";
import { WEEK_EXPOSURE_CITATIONS } from "@/lib/micropulse/drillIntensity/weekExposure";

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
      return NextResponse.json({ ok: true, teamId, teamName, weeks, method: WEEK_METHOD, exposure, exposureCitations: WEEK_EXPOSURE_CITATIONS });
    }

    if (params.get("view") === "intensity") {
      const [intensity, teamName] = await Promise.all([loadDrillIntensity(sb, teamId), teamNameOf()]);
      return NextResponse.json({ ok: true, teamId, teamName, intensity });
    }

    const [overview, teamName] = await Promise.all([loadSsgOverview(sb, teamId), teamNameOf()]);
    return NextResponse.json({ ok: true, teamId, teamName, overview });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
