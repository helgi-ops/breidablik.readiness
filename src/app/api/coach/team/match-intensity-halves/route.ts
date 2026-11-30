/**
 * /api/coach/team/match-intensity-halves?days=180
 *
 * GET — per-player 1st-vs-2nd-half IMA fade across matches, plus the squad
 * figure, from the per-period rows already in `player_drill_load`. Powers the
 * Match Intensity (halves) surface on /coach/match-movement.
 *
 * A conditioning / rotation CONTEXT signal (Akenhead 2013; Mohr 2003) — it
 * never touches the readiness colour or the daily decision. Coach-scoped to the
 * authenticated team. No DB change: the half periods are already ingested.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import {
  computeMatchIntensityHalves,
  computeTeamFade,
  latestMatchHalfCompare,
  minHalfMinutesForSport,
  type HalfPeriodRow,
} from "@/lib/micropulse/matchIntensityHalves";
import { loadHalfPeriodRows } from "@/lib/micropulse/matchIntensityHalves/loader";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";

export const runtime = "nodejs";

async function authenticate(req: NextRequest) {
  const supabase = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { error: "Missing auth", status: 401 } as const;
  const { data: userRes, error: uErr } = await supabase.auth.getUser(token);
  if (uErr || !userRes?.user) return { error: "Invalid token", status: 401 } as const;
  const { data: prof } = await supabase
    .from("profiles").select("team_id, role").eq("id", userRes.user.id).maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return { error: "Coach role required", status: 403 } as const;
  const teamId = prof?.team_id as string | null;
  if (!teamId) return { error: "Coach not linked to team", status: 400 } as const;
  return { teamId, supabase } as const;
}

export async function GET(req: NextRequest) {
  const ctx = await authenticate(req);
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });

  const url = new URL(req.url);
  const daysRaw = Number(url.searchParams.get("days"));
  const days = Number.isFinite(daysRaw) && daysRaw > 0 && daysRaw <= 730 ? Math.floor(daysRaw) : 180;
  const startIso = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  // Optional: pin the first-half fade panel to the coach's selected match (else latest).
  const dateRaw = url.searchParams.get("date");
  const targetDate = dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;

  // Half periods for the team (shared loader — Total Player Analysis reads the same rows).
  let rows: HalfPeriodRow[];
  try {
    rows = await loadHalfPeriodRows(ctx.supabase, ctx.teamId, startIso);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Load failed" }, { status: 500 });
  }

  // Basketball halves are ~20 min (vs football ~45) → lower the both-halves gate.
  const sport = await resolveTeamSport(ctx.supabase, ctx.teamId);
  const minHalf = minHalfMinutesForSport(sport);
  const players = computeMatchIntensityHalves(rows, minHalf);
  const team = computeTeamFade(players);

  // Selected (or last) match: first half vs second half (the within-match drop), squad + per-player.
  const firstHalfFade = latestMatchHalfCompare(rows, minHalf, targetDate);

  return NextResponse.json({ days, team, players, firstHalfFade });
}
