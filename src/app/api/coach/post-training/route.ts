/**
 * /api/coach/post-training?date=YYYY-MM-DD
 *
 * GET — the on-screen Post-Training comparison for the coach's team: the
 * pre-session PLAN vs what was actually captured (planned-vs-actual per KPI,
 * team + per player), plus the session RPE. Mirrors what the Post-Training PDF
 * download assembles, but as data for the in-app page (so a coach who has the
 * system doesn't have to download anything; the PDF stays for consulting/send).
 *
 * "Planned" side is reused from /api/coach/load-plan (no duplication of the
 * plan engine); "actual" side is the session-date player_external_load_daily
 * rows. buildPlannedVsActual does the deterministic diff.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { buildPlannedVsActual, type ActualKpis, type PlanForCompare } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { imaCodTotal } from "@/lib/micropulse/catapultCapability";
import { loadSessionEnough } from "@/lib/micropulse/sessionEnough/loader";
import { longRunLoadMetres } from "@/lib/micropulse/longRuns";
import { loadDrillReport } from "@/lib/micropulse/drillReport/loader";
import { buildLoadPlanForTeam } from "@/lib/micropulse/loadPlan/forTeam";
import { loadExplosiveSession } from "@/lib/micropulse/explosiveEfforts/session";
import { INTENSITY_COLS, INTENSITY_KEYS, PER_MIN_KEYS, hasIntensity, intensityOf, medianOf, perMinuteOf, type PerMinute, type SessionIntensity } from "@/lib/micropulse/load/sessionIntensity";
import { EXPLOSIVE_DAY_COLS, explosiveFromRow } from "@/lib/micropulse/explosiveEfforts/acwr";

export const runtime = "nodejs";

const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) ? n : null; };

export async function GET(req: NextRequest) {
  const sb = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Missing auth" }, { status: 401 });
  const { data: userRes } = await sb.auth.getUser(token);
  if (!userRes?.user) return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  const { data: prof } = await sb.from("profiles").select("team_id, role").eq("id", userRes.user.id).maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return NextResponse.json({ error: "Coach role required" }, { status: 403 });
  const teamId = prof?.team_id as string | null;
  if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });

  const url = new URL(req.url);
  const today = new Date().toISOString().slice(0, 10);
  const dateParam = url.searchParams.get("date");
  const pickedDate = dateParam && isIso(dateParam) ? dateParam : today;

  const { data: players } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true);
  const playerIds = (players ?? []).map((p) => String((p as { id: string }).id));
  if (playerIds.length === 0) return NextResponse.json({ ok: true, sessionDate: null, plannedVsActual: null, rpe: null });

  // Resolve the actual session date: most recent captured day at/before the pick.
  const { data: lastRow } = await sb
    .from("player_external_load_daily")
    .select("date")
    .in("player_id", playerIds)
    .in("source", ["catapult", "manual", "titan", "kinexon"])
    .lte("date", pickedDate)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const sessionDate = (lastRow as { date?: string } | null)?.date ?? null;
  if (!sessionDate) return NextResponse.json({ ok: true, sessionDate: null, plannedVsActual: null, rpe: null });

  // Actual KPIs per player for that session date.
  const { data: gpsRows } = await sb
    .from("player_external_load_daily")
    .select("player_id, total_distance, total_player_load, velocity_band5_total_distance, velocity_band6_total_distance, accel_b2_3_tot_effs_gen2, decel_b2_3_tot_effs_gen2, ima_fr_band58_total_distance, ima_fr_ge18_mp_total_distance, high_speed_distance, sprint_distance, accel_decel_efforts, ima_accel, ima_decel, jumps, impacts, ima_cod_left_high, ima_cod_left_medium, ima_cod_left_low, ima_cod_right_high, ima_cod_right_medium, ima_cod_right_low, explosive_efforts_b2_b3_per_min, " + EXPLOSIVE_DAY_COLS + ", " + INTENSITY_COLS)
    .in("player_id", playerIds)
    .eq("date", sessionDate);
  const actualById = new Map<string, ActualKpis>();
  // Per-minute intensity + the session's sharpest acceleration / deceleration (shown, not judged).
  const nameOf = new Map((players ?? []).map((p) => [String((p as { id: string }).id), String((p as { full_name: string | null }).full_name ?? "—").trim()]));
  const intensityPlayers: Array<{ playerId: string; name: string } & SessionIntensity & { pm: PerMinute }> = [];
  for (const r of (gpsRows ?? []) as unknown as Array<Record<string, unknown>>) {
    const si = intensityOf(r);
    const cod = imaCodTotal(r);
    // The main variables per minute (same definitions as the drill table: HSR = speed bands 5 + 6).
    const nn = (v: unknown) => (v == null || v === "" ? null : num(v)); // missing stays missing (num(null) is 0)
    const b5 = nn(r.velocity_band5_total_distance), b6 = nn(r.velocity_band6_total_distance);
    const pm = perMinuteOf(r, {
      hsr: b5 == null && b6 == null ? null : (b5 ?? 0) + (b6 ?? 0), sprint: b6,
      accel: nn(r.ima_accel), decel: nn(r.ima_decel), cod,
      expl: explosiveFromRow(r)?.value ?? null, explPerMin: nn(r.explosive_efforts_b2_b3_per_min),
    });
    if (hasIntensity(si)) intensityPlayers.push({ playerId: String(r.player_id), name: nameOf.get(String(r.player_id)) ?? "—", ...si, pm });
    actualById.set(String(r.player_id), {
      totalDistance: num(r.total_distance), playerLoad: num(r.total_player_load),
      // HSR/Sprint fall back to the Lite columns; efforts = combined Gen2 count (Lite/Core).
      hsr: num(r.velocity_band5_total_distance) || num(r.high_speed_distance),
      sprint: num(r.velocity_band6_total_distance) || num(r.sprint_distance),
      accel: num(r.accel_b2_3_tot_effs_gen2), decel: num(r.decel_b2_3_tot_effs_gen2),
      efforts: num(r.accel_decel_efforts),
      // IMA FR bands 5–8 = distance in long continuous runs (≥18 s) — NOT sprint/HSR (GPS hsr/sprint above).
      ima: longRunLoadMetres(r), // long runs at match pace (11 km/h+); all long runs only when pace is unknown
      // Pro IMA counts (the indoor / basketball movement metrics).
      imaAccel: num(r.ima_accel), imaDecel: num(r.ima_decel), imaCod: cod, jumps: num(r.jumps),
      impacts: num(r.impacts),
    });
  }
  const mean = (xs: Array<number | null>) => { const v = xs.filter((x): x is number => x != null && x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const vals = Array.from(actualById.values());
  const teamActual: ActualKpis = {
    totalDistance: mean(vals.map((v) => v.totalDistance)), playerLoad: mean(vals.map((v) => v.playerLoad)),
    hsr: mean(vals.map((v) => v.hsr)), sprint: mean(vals.map((v) => v.sprint)),
    accel: mean(vals.map((v) => v.accel)), decel: mean(vals.map((v) => v.decel)),
    efforts: mean(vals.map((v) => v.efforts)), ima: mean(vals.map((v) => v.ima)),
    imaAccel: mean(vals.map((v) => v.imaAccel)), imaDecel: mean(vals.map((v) => v.imaDecel)),
    imaCod: mean(vals.map((v) => v.imaCod)), jumps: mean(vals.map((v) => v.jumps)),
    impacts: mean(vals.map((v) => v.impacts ?? null)),
  };

  // Everything below only needs the team + session date, so it runs side by side (it used to run one after
  // another, the plan through a second HTTP call to /api/coach/load-plan).
  const rpeQuery = sb.from("session_rpe_entries").select("rpe, session_load, duration_minutes").in("player_id", playerIds).eq("session_date", sessionDate);
  const [planOut, { data: rpeRows }, enoughAndDrills, explosive] = await Promise.all([
    // Planned side — the same builder /api/coach/load-plan uses (no duplication of the plan engine).
    Promise.all([
      buildLoadPlanForTeam(sb, teamId, sessionDate, {}).catch(() => null),
      sb.from("teams").select("name").eq("id", teamId).maybeSingle(),
    ]),
    rpeQuery,
    // "Did we do enough?" — this session's IMA vs the players' real match demand for the MD-day (Vector Pro
    // football only; degrades to a labelled state, never fails the report). Then the drills and their sets —
    // where the load came from (shown, not judged; never fails the report). The drills name first the
    // movement types "Did we do enough?" judges, so they wait for it.
    (async () => {
      const enough = await loadSessionEnough(sb, teamId, sessionDate).catch(() => null);
      const drills = await loadDrillReport(sb, teamId, sessionDate, enough).catch(() => null);
      return { enough, drills };
    })(),
    // Catapult Explosive Efforts — the session vs the squad's usual training day (shown, not judged).
    loadExplosiveSession(sb, teamId, sessionDate, playerIds).catch(() => null),
  ]);
  const [built, teamRes] = planOut;
  const teamName = ((teamRes as { data: { name: string | null } | null }).data?.name) ?? null;
  const plan: PlanForCompare | null = built ? ({ ...built.plan, teamName } as unknown as PlanForCompare) : null;
  const { enough, drills } = enoughAndDrills;

  const plannedVsActual = buildPlannedVsActual(plan, teamActual, actualById);

  // Session RPE (Foster) — team mean for the day.
  const rpes = ((rpeRows ?? []) as Array<{ rpe: number | null; session_load: number | null; duration_minutes: number | null }>);
  const avg = (xs: Array<number | null>) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null; };
  const rpe = rpes.length
    ? { rpe: avg(rpes.map((r) => r.rpe)), sessionLoad: avg(rpes.map((r) => r.session_load)), durationMin: avg(rpes.map((r) => r.duration_minutes)), n: rpes.length }
    : null;

  intensityPlayers.sort((a, b) => (b.plPerMin ?? -1) - (a.plPerMin ?? -1) || a.name.localeCompare(b.name));
  const intensity = intensityPlayers.length
    ? {
        players: intensityPlayers,
        median: {
          ...(Object.fromEntries(INTENSITY_KEYS.map((k) => [k, medianOf(intensityPlayers.map((p) => p[k]))])) as SessionIntensity),
          pm: Object.fromEntries(PER_MIN_KEYS.map((k) => [k, medianOf(intensityPlayers.map((p) => p.pm[k]))])) as PerMinute,
        },
      }
    : null;

  return NextResponse.json({ ok: true, sessionDate, teamName, plannedVsActual, rpe, playersCaptured: actualById.size, enough, drills, explosive, intensity });
}
