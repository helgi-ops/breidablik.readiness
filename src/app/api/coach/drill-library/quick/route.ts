export const runtime = "nodejs";

/**
 * POST /api/coach/drill-library/quick
 * body: { team_id, kind: "ssg"|"possession"|"transition", format: "6v6", length_m, width_m, sets?, date?, period_norms?[] }
 *
 * The coach defines a drill by kind, players, pitch and sets; the system works out the rest and the code (drillSpec). A
 * drill with the same definition in the team's library is returned instead of a second one. With `date` and `period_norms`
 * those Catapult periods are tied to it by hand, as from Unmatched periods. Coach of the team only; football only.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";
import { cleanFormat, FULL_PITCH, isDrillKind, setNames, setNumbers, SPEC_LIMITS, specProblem, type DrillSpec } from "@/lib/micropulse/drillSpec";
import { ensureDrill, quickDrillLibrary, tiePeriods } from "@/lib/micropulse/drillSpecServer";

const MAX_PERIODS = 40;
const bad = (en: string, is: string, status = 400) => NextResponse.json({ ok: false, error: en, error_is: is }, { status });

/** GET ?team_id=… — the team's coded drills and the codes already used, so the form shows what it will give. */
export async function GET(req: NextRequest) {
  try {
    const teamId = req.nextUrl.searchParams.get("team_id");
    if (!teamId) return bad("team_id is required", "team_id vantar");
    const sb = getSupabase();
    await requireCoachAccessForTeam(sb, req, teamId);
    return NextResponse.json({ ok: true, ...(await quickDrillLibrary(sb, teamId)) });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const teamId = typeof body.team_id === "string" ? body.team_id : null;
    if (!teamId) return bad("team_id is required", "team_id vantar");
    const sb = getSupabase();
    const { coachUserId } = await requireCoachAccessForTeam(sb, req, teamId);
    if ((await resolveTeamSport(sb, teamId)) !== "football") return bad("Drill codes are for football teams.", "Æfingakóðar eru fyrir fótboltalið.");

    if (!isDrillKind(body.kind)) return bad("Choose the kind of drill.", "Veldu gerð æfingar.");
    const lengthM = Number(body.length_m), widthM = Number(body.width_m);
    const spec: DrillSpec = {
      kind: body.kind, format: cleanFormat(typeof body.format === "string" ? body.format.slice(0, 30) : ""), lengthM, widthM,
      ...(lengthM === FULL_PITCH.lengthM && widthM === FULL_PITCH.widthM ? { fullPitch: true } : {}),
    };
    const problem = specProblem(spec);
    if (problem) return bad(problem.en, problem.is);
    const n = Number(body.sets);
    const sets = Number.isInteger(n) && n >= 1 && n <= SPEC_LIMITS.setsMax ? n : null;

    const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
    const norms = Array.isArray(body.period_norms) ? [...new Set(body.period_norms.filter((x): x is string => typeof x === "string" && !!x))] : [];
    if (norms.length > MAX_PERIODS) return bad("Too many periods", "Of margir kaflar");

    const res = await ensureDrill(sb, teamId, spec, { source: "coach", createdBy: coachUserId, sets });
    if (!res) return bad("The drill could not be made.", "Ekki tókst að búa æfinguna til.", 500);

    let tied = 0;
    if (date && norms.length) {
      const t = await tiePeriods(sb, { teamId, date, periodNorms: norms, drill: { id: res.drill.id, code: res.drill.code }, boutOf: setNumbers });
      if (t.error) return NextResponse.json({ ok: false, error: t.error, drill: res.drill }, { status: 500 });
      tied = t.rows;
    }
    return NextResponse.json({ ok: true, created: res.created, drill: res.drill, names: setNames(res.drill.code, res.drill.name, sets ?? 1), tied });
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
