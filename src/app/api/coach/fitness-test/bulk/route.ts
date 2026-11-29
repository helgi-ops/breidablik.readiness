export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /api/coach/fitness-test/bulk
 *   POST { testType, testDate?, results: [{ playerId, resultValue }] }
 *        → record one test day for many players at once (a team test day). Same validation,
 *          derivation (MAS / VO₂max) and upsert key as the single-player POST in ../route.ts, so a
 *          re-sent row for the same player, date and test replaces the earlier one.
 *
 * Coach-auth, team-scoped: every playerId must belong to the coach's team, otherwise that row is
 * skipped and reported (the rest are still saved). Rows with an empty or implausible value are
 * skipped and reported too. Descriptive conditioning context — never the readiness colour.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { isFitnessTestType, deriveFitnessTest, FITNESS_TESTS } from "@/lib/micropulse/load/fitnessTests";

const MAX_ROWS = 80;

type InRow = { playerId?: unknown; resultValue?: unknown };
type Skip = { playerId: string; reason: "not_on_team" | "invalid_value" };

export async function POST(req: NextRequest) {
  const sb = getSupabase();
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ ok: false, error: "Missing auth" }, { status: 401 });
  const { data: userRes } = await sb.auth.getUser(token);
  if (!userRes?.user) return NextResponse.json({ ok: false, error: "Invalid token" }, { status: 401 });
  const { data: prof } = await sb.from("profiles").select("team_id, role").eq("id", userRes.user.id).maybeSingle();
  const role = String((prof as { role?: string } | null)?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return NextResponse.json({ ok: false, error: "Coach role required" }, { status: 403 });
  const teamId = (prof as { team_id?: string } | null)?.team_id ?? null;
  if (!teamId) return NextResponse.json({ ok: false, error: "No team" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const testType = body?.testType;
  if (!isFitnessTestType(testType)) return NextResponse.json({ ok: false, error: "Unknown test_type" }, { status: 400 });
  const testDate = typeof body?.testDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.testDate)
    ? body.testDate
    : new Date().toISOString().slice(0, 10);
  const rawRows: InRow[] = Array.isArray(body?.results) ? body.results : [];
  if (!rawRows.length) return NextResponse.json({ ok: false, error: "No results" }, { status: 400 });
  if (rawRows.length > MAX_ROWS) return NextResponse.json({ ok: false, error: `At most ${MAX_ROWS} results per request` }, { status: 400 });

  const skipped: Skip[] = [];
  const valid: Array<{ playerId: string; value: number }> = [];
  for (const r of rawRows) {
    const playerId = typeof r?.playerId === "string" ? r.playerId : "";
    if (!playerId) continue;
    const value = Number(r?.resultValue);
    if (!Number.isFinite(value) || value <= 0 || value >= 100000) { skipped.push({ playerId, reason: "invalid_value" }); continue; }
    valid.push({ playerId, value });
  }

  // Team scope: keep only players on the coach's team.
  const ids = Array.from(new Set(valid.map((v) => v.playerId)));
  const { data: onTeam } = ids.length
    ? await sb.from("players").select("id").eq("team_id", teamId).in("id", ids)
    : { data: [] as Array<{ id: string }> };
  const allowed = new Set(((onTeam ?? []) as Array<{ id: string }>).map((p) => String(p.id)));

  const def = FITNESS_TESTS[testType];
  const rows = [] as Array<Record<string, unknown>>;
  for (const v of valid) {
    if (!allowed.has(v.playerId)) { skipped.push({ playerId: v.playerId, reason: "not_on_team" }); continue; }
    const { masKmh, vo2maxEst } = deriveFitnessTest(testType, v.value);
    rows.push({
      player_id: v.playerId, team_id: teamId, test_date: testDate, test_type: testType,
      result_value: v.value, result_unit: def.unit,
      stage: null,
      // A MAS run stores both halves, as the single-player POST does: a timed run's time is fixed, a time trial's distance is.
      time_s: def.run?.kind === "timed" ? def.run.minutes * 60 : def.run?.kind === "trial" ? v.value : null,
      distance_m: def.unit === "m" ? v.value : def.run?.kind === "trial" ? def.run.metres : null,
      mas_kmh: masKmh, vo2max_est: vo2maxEst, source: "manual", notes: null,
    });
  }

  if (rows.length) {
    const { error } = await sb.from("player_fitness_test").upsert(rows, { onConflict: "player_id,test_date,test_type,source" });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, testType, testDate, saved: rows.length, skipped });
}
