/**
 * POST /api/coach/team/match-intensity-halves/narrative
 *
 * A detailed AI explanation of ONE player's 1st-vs-2nd-half IMA fade. The client
 * sends only the selected playerId (and lang) — never numbers. The server
 * re-fetches the half periods from `player_drill_load`, re-computes the fade with
 * the same helper the card uses, and hands the AI only real figures. Labelled as
 * AI in the UI; rules decide, AI explains. A conditioning/rotation context read
 * (Akenhead 2013; Mohr 2003) — it never touches the readiness colour.
 *
 * Body: { playerId: string, lang?: "EN" | "IS" }
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import {
  classifyHalf,
  computeMatchIntensityHalves,
  computeTeamFade,
  type HalfPeriodRow,
} from "@/lib/micropulse/matchIntensityHalves";
import {
  buildFadeFacts,
  FADE_COACH_SYSTEM,
} from "@/lib/micropulse/matchIntensityHalves/narrative";
import { callMatchMovementAI } from "@/lib/micropulse/matchMovement/narrative";

export const runtime = "nodejs";
export const maxDuration = 30;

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

export async function POST(req: NextRequest) {
  const ctx = await authenticate(req);
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI not configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { playerId?: string; lang?: string; matchDate?: string };
  const playerId = (body.playerId ?? "").trim();
  if (!playerId) return NextResponse.json({ error: "Missing playerId" }, { status: 400 });
  const lang = body.lang === "IS" ? "Icelandic" : "English";
  const matchDate = (body.matchDate ?? "").trim() || null;

  // Same window + query the GET route uses (180d, all three half-naming families).
  const days = 180;
  const startIso = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await ctx.supabase
    .from("player_drill_load")
    .select(
      "player_id, session_date, saved_session_id, period_name, duration_min, high_ima, " +
        "ima_accel, ima_decel, ima_cod_total, hir_total, player_load_per_min, " +
        "players!inner(full_name, position, team_id)",
    )
    .eq("players.team_id", ctx.teamId)
    .gte("session_date", startIso)
    .or(
      "period_name.ilike.fyrri h%,period_name.ilike.seinni h%," +
        "period_name.ilike.1st h%,period_name.ilike.2nd h%," +
        "period_name.ilike.first h%,period_name.ilike.second h%",
    );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  type DbRow = {
    player_id: string;
    session_date: string;
    saved_session_id: string | null;
    period_name: string | null;
    duration_min: number | null;
    high_ima: number | null;
    ima_accel: number | null;
    ima_decel: number | null;
    ima_cod_total: number | null;
    hir_total: number | null;
    player_load_per_min: number | null;
    players: { full_name: string | null; position: string | null } | { full_name: string | null; position: string | null }[] | null;
  };

  const rows: HalfPeriodRow[] = [];
  for (const r of (data ?? []) as unknown as DbRow[]) {
    const half = classifyHalf(r.period_name);
    if (half == null) continue;
    if (!r.session_date) continue;
    const p = Array.isArray(r.players) ? r.players[0] : r.players;
    rows.push({
      playerId: r.player_id,
      playerName: (p?.full_name ?? "—").trim(),
      position: p?.position ?? null,
      savedSessionId: r.saved_session_id,
      sessionDate: r.session_date,
      half,
      durationMin: Number(r.duration_min ?? 0) || 0,
      highIma: Number(r.high_ima ?? 0) || 0,
      imaAccel: Number(r.ima_accel ?? 0) || 0,
      imaDecel: Number(r.ima_decel ?? 0) || 0,
      imaCodTotal: Number(r.ima_cod_total ?? 0) || 0,
      hirTotal: r.hir_total != null ? Number(r.hir_total) : null,
      playerLoadPerMin: r.player_load_per_min != null ? Number(r.player_load_per_min) : null,
    });
  }

  const players = computeMatchIntensityHalves(rows);
  const team = computeTeamFade(players);
  const player = players.find((p) => p.playerId === playerId);
  if (!player) return NextResponse.json({ error: "No half data for that player" }, { status: 422 });
  if (player.nMatches === 0) {
    return NextResponse.json(
      { error: "No full-match delta yet for that player (needs both halves ≥20 min in a match)" },
      { status: 422 },
    );
  }
  // If a specific match was requested, it must be one of his qualifying matches.
  if (matchDate && !player.matches.some((m) => m.sessionDate === matchDate)) {
    return NextResponse.json({ error: "That match has no full-half delta for this player" }, { status: 422 });
  }

  try {
    const text = await callMatchMovementAI({
      apiKey,
      system: FADE_COACH_SYSTEM,
      facts: buildFadeFacts(player, team, matchDate),
      lang: lang as "English" | "Icelandic",
      audience: "coach",
      maxTokens: 600,
    });
    return NextResponse.json({ text });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "AI failed" }, { status: 502 });
  }
}
