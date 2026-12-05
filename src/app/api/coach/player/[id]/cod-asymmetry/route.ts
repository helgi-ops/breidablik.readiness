/**
 * /api/coach/player/[id]/cod-asymmetry
 *
 * Returns L/R Change-of-Direction breakdown by intensity tier (Low / Medium /
 * High) for a single player, summed over the last 14 days. MicroPulse reads
 * high-intensity asymmetry > 15% as its flag (not tested against injury) — overall %
 * can hide a serious right-side preference at high effort.
 *
 * Pulls from `player_external_load_daily` (source='catapult'):
 *   ima_cod_left_low  / medium / high
 *   ima_cod_right_low / medium / high
 *
 * Response:
 *   {
 *     ok: true,
 *     playerId, date, windowDays: 14, sessionsObserved,
 *     overall: { left, right, asymPct, flag },
 *     tiers: {
 *       low:    { left, right, asymPct, flag },
 *       medium: { left, right, asymPct, flag },
 *       high:   { left, right, asymPct, flag },
 *     },
 *   }
 *
 * Auth: coach access required (must be coach of the player's team).
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { asymPct, codFlag, codFootednessNote, codTotals, favoredSide, COD_MIN_CUTS, COD_WATCH_PCT as WATCH_PCT, COD_CONCERN_PCT as CONCERN_PCT, COD_HIGH_PCT as HIGH_PCT, type DominantFoot } from "@/lib/micropulse/codAsymmetry";

export const runtime = "nodejs";


async function getCoachTeam(req: NextRequest) {
  const supabase = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { error: "Missing auth", status: 401 } as const;
  const { data: userRes, error: uErr } = await supabase.auth.getUser(token);
  if (uErr || !userRes?.user) return { error: "Invalid token", status: 401 } as const;
  const userId = userRes.user.id;
  const { data: prof } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", userId)
    .maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) {
    return { error: "Coach role required", status: 403 } as const;
  }
  const teamId = (prof?.team_id as string | null) ?? null;
  if (!teamId) return { error: "Coach not linked to team", status: 400 } as const;
  return { userId, teamId } as const;
}

function tierStats(left: number, right: number) {
  const pct = asymPct(left, right);
  return {
    left: Math.round(left),
    right: Math.round(right),
    asymPct: pct == null ? null : Number(pct.toFixed(1)),
    flag: codFlag(pct),
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: playerId } = await params;
  if (!playerId) {
    return NextResponse.json({ error: "Missing player id" }, { status: 400 });
  }

  const auth = await getCoachTeam(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabase();

  // Verify player belongs to coach's team.
  const { data: playerCheck } = await supabase
    .from("players")
    .select("id, team_id, dominant_foot")
    .eq("id", playerId)
    .maybeSingle();
  if (!playerCheck || playerCheck.team_id !== auth.teamId) {
    return NextResponse.json({ error: "Player not in your team" }, { status: 403 });
  }
  const dominantFoot = (["left", "right", "both"].includes(String(playerCheck.dominant_foot))
    ? (playerCheck.dominant_foot as DominantFoot)
    : null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const startIso = (() => {
    const d = new Date(`${todayIso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 13);
    return d.toISOString().slice(0, 10);
  })();

  const { data: rows, error } = await supabase
    .from("player_external_load_daily")
    .select(
      "date, ima_cod_left_low, ima_cod_left_medium, ima_cod_left_high, ima_cod_right_low, ima_cod_right_medium, ima_cod_right_high",
    )
    .eq("player_id", playerId)
    .eq("source", "catapult")
    .gte("date", startIso)
    .lte("date", todayIso);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  type Row = {
    date: string;
    ima_cod_left_low: number | null;
    ima_cod_left_medium: number | null;
    ima_cod_left_high: number | null;
    ima_cod_right_low: number | null;
    ima_cod_right_medium: number | null;
    ima_cod_right_high: number | null;
  };

  const totals = ((rows ?? []) as Row[]).reduce(
    (acc, r) => {
      acc.lLow += Number(r.ima_cod_left_low ?? 0) || 0;
      acc.lMed += Number(r.ima_cod_left_medium ?? 0) || 0;
      acc.lHigh += Number(r.ima_cod_left_high ?? 0) || 0;
      acc.rLow += Number(r.ima_cod_right_low ?? 0) || 0;
      acc.rMed += Number(r.ima_cod_right_medium ?? 0) || 0;
      acc.rHigh += Number(r.ima_cod_right_high ?? 0) || 0;
      // Count any session that contributed at least one CoD on either side.
      const sessionTotal =
        (Number(r.ima_cod_left_low ?? 0) || 0) +
        (Number(r.ima_cod_left_medium ?? 0) || 0) +
        (Number(r.ima_cod_left_high ?? 0) || 0) +
        (Number(r.ima_cod_right_low ?? 0) || 0) +
        (Number(r.ima_cod_right_medium ?? 0) || 0) +
        (Number(r.ima_cod_right_high ?? 0) || 0);
      if (sessionTotal > 0) acc.sessions += 1;
      return acc;
    },
    { lLow: 0, lMed: 0, lHigh: 0, rLow: 0, rMed: 0, rHigh: 0, sessions: 0 },
  );

  // High intensity is the flagged tier: a day with one side missing is skipped and the % needs COD_MIN_CUTS on the
  // busier side (codTotals, the same read as the strength session and the goal plans).
  const high = codTotals(((rows ?? []) as Row[]).map((r) => ({ left: r.ima_cod_left_high, right: r.ima_cod_right_high })));
  const highTier = high.enough
    ? tierStats(high.left, high.right)
    : { left: Math.round(high.left), right: Math.round(high.right), asymPct: null, flag: codFlag(null) };
  const lTotal = totals.lLow + totals.lMed + totals.lHigh;
  const rTotal = totals.rLow + totals.rMed + totals.rHigh;

  return NextResponse.json({
    ok: true,
    playerId,
    date: todayIso,
    windowDays: 14,
    sessionsObserved: totals.sessions,
    overall: tierStats(lTotal, rTotal),
    tiers: {
      low: tierStats(totals.lLow, totals.rLow),
      medium: tierStats(totals.lMed, totals.rMed),
      high: highTier,
    },
    // Footedness context (Havanecz 2026) — dominant foot + favoured HIGH-intensity side + an interpretive
    // note. Interpretation only; the magnitude stays the flag.
    dominantFoot,
    context: {
      favoredSideHigh: high.enough ? favoredSide(high.left, high.right) : "balanced",
      note: high.enough
        ? codFootednessNote(dominantFoot, high.left, high.right)
        : { en: `Too few high-intensity cuts to read a left/right gap (${Math.round(high.left)} left / ${Math.round(high.right)} right; ${COD_MIN_CUTS} on one side needed).`, is: `Of fáir snúningar á mikilli ákefð til að lesa mun á vinstri og hægri (${Math.round(high.left)} vinstri / ${Math.round(high.right)} hægri; ${COD_MIN_CUTS} á annarri hliðinni þarf).` },
    },
    /** MicroPulse's CoD lines (not from a study) — exposed so the UI can label its scale. */
    thresholds: { watchPct: WATCH_PCT, concernPct: CONCERN_PCT, highPct: HIGH_PCT },
  });
}

/** Coach sets the player's dominant foot (the footedness context for the CoD-asymmetry read). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: playerId } = await params;
  if (!playerId) return NextResponse.json({ error: "Missing player id" }, { status: 400 });

  const auth = await getCoachTeam(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = (await req.json().catch(() => ({}))) as { dominantFoot?: unknown };
  const val = body.dominantFoot;
  const dominantFoot = val === null || val === "" ? null
    : (["left", "right", "both"].includes(String(val)) ? String(val) : undefined);
  if (dominantFoot === undefined) {
    return NextResponse.json({ error: "dominantFoot must be left | right | both | null" }, { status: 400 });
  }

  const supabase = getSupabase();
  const { data: playerCheck } = await supabase.from("players").select("id, team_id").eq("id", playerId).maybeSingle();
  if (!playerCheck || playerCheck.team_id !== auth.teamId) {
    return NextResponse.json({ error: "Player not in your team" }, { status: 403 });
  }
  const { error } = await supabase.from("players").update({ dominant_foot: dominantFoot }).eq("id", playerId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, playerId, dominantFoot });
}
