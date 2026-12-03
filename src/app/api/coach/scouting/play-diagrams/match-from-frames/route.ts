export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120; // Claude vision over several frames is slower than a text summary.

/**
 * /api/coach/scouting/play-diagrams/match-from-frames
 *   POST { opponent, frames[], durationSec?, lang }
 *        → send the browser-sampled clip frames to Claude vision, which MATCHES the possession
 *          against a candidate list of known sets (the coach's confirmed plays for this
 *          opponent + a bundled common-sets library) and reports which it most resembles,
 *          with the visual evidence and a confidence.
 *
 * Why match, not draw: reconstructing positions from one broadcast angle is unreliable;
 * recognising "which of these known sets is this" is a far more tractable (and explainable)
 * vision task. AI reads + cites; the coach decides. The raw video never reaches the server —
 * the browser samples ≤12 downscaled frames (src/lib/video/extractFilmFrames.ts); nothing is
 * stored here. DESCRIPTIVE scouting — never touches the readiness colour, load, or a decision.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { playTypeLabel, type PlayDiagram } from "@/lib/micropulse/basketballStats/playDiagram";
import { describeDiagram, sanitizeMatchResult } from "@/lib/micropulse/basketballStats/matchFromFrames";
import { COMMON_SETS } from "@/lib/micropulse/basketballStats/commonSets";

const foldName = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

const AI_MODEL = "claude-sonnet-5";
const MAX_FRAMES = 12;
const MAX_PAYLOAD_BYTES = 3_500_000; // stay clear of Vercel's ~4.5 MB request-body cap

async function authTeam(req: NextRequest) {
  const supabase = getSupabase();
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!token) return { error: "Missing auth", status: 401 } as const;
  const { data: userRes } = await supabase.auth.getUser(token);
  if (!userRes?.user) return { error: "Invalid token", status: 401 } as const;
  const { data: prof } = await supabase.from("profiles").select("team_id, role").eq("id", userRes.user.id).maybeSingle();
  const role = String((prof as { role?: string } | null)?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return { error: "Coach role required", status: 403 } as const;
  const teamId = (prof as { team_id?: string } | null)?.team_id ?? null;
  if (!teamId) return { error: "Coach not linked to a team", status: 400 } as const;
  return { supabase, teamId } as const;
}

type Candidate = { key: string; name: string; playType: string | null; description: string };
function buildSystem(candidates: Candidate[], lang: string): string {
  const list = candidates.map((c) => `- key "${c.key}" — ${c.name}${c.playType ? ` (${c.playType})` : ""}: ${c.description}`).join("\n");
  return `You are a basketball film assistant helping a head coach RECOGNISE an opponent's set play from a SHORT clip. You are given a handful of still frames sampled evenly (in order) from one offensive possession, plus a list of CANDIDATE sets the coach already knows. Decide which candidate the possession most resembles — do NOT invent a diagram.

CANDIDATE SETS (match against these only):
${list}

Read across the frames (they are chronological) and judge by the concrete, visible evidence: the starting formation (where players stand), ball-screen location and side, who screens for whom, off-ball cuts, and where the shot comes from.

Return ONLY a JSON object (no markdown fence) with EXACTLY these keys:
- matchedKey: the key of the best-matching candidate, or null if none is a reasonable match.
- confidence: "high" | "medium" | "low". These are sampled stills of one broadcast angle, so be honest — "low" unless the formation and action clearly fit one candidate.
- evidence: array of up to 5 short strings — the specific things you saw that support (or weaken) the match, e.g. "high ball-screen near the right elbow", "shooter curls off a baseline screen". Refer to players by jersey number/colour only, never invented names.
- note: one sentence on how sure you are and what the frames did not show.
- freeRead: if matchedKey is null, one or two sentences describing what the possession looks like instead (so the coach can draw it); else "".

Hard rules: describe ONLY what the frames support; never claim motion you cannot see. This is assistive recognition the coach will confirm — not ground truth. DESCRIPTIVE scouting only; no readiness/load/training content. Write evidence, note and freeRead in ${lang}.`;
}

export async function POST(req: NextRequest) {
  const auth = await authTeam(req);
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({}));
  const opponent = String(body?.opponent ?? "").trim();
  if (!opponent) return NextResponse.json({ ok: false, error: "opponent is required" }, { status: 400 });
  const durationSec = Number.isFinite(Number(body?.durationSec)) ? Math.round(Number(body.durationSec)) : null;
  const isIS = String(body?.lang ?? "EN").toUpperCase() === "IS";
  const lang = isIS ? "Icelandic" : "English";
  const frames: unknown = body?.frames;

  if (!Array.isArray(frames) || frames.length === 0) return NextResponse.json({ ok: false, error: "No frames were provided." }, { status: 400 });
  if (frames.length > MAX_FRAMES) return NextResponse.json({ ok: false, error: `Too many frames (max ${MAX_FRAMES}).` }, { status: 400 });
  const clean = frames.map((f) => String(f ?? "")).filter((f) => f.length > 0);
  if (clean.length === 0) return NextResponse.json({ ok: false, error: "The frames were empty." }, { status: 400 });
  if (clean.reduce((n, f) => n + f.length, 0) > MAX_PAYLOAD_BYTES) return NextResponse.json({ ok: false, error: "The clip's frames are too large — use a shorter clip or fewer frames." }, { status: 413 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, error: "AI matching unavailable (no API key configured)." }, { status: 503 });

  // Candidates: the coach's confirmed plays for this opponent, then the common-sets library.
  const { data: ownPlays } = await auth.supabase
    .from("opponent_play_diagrams")
    .select("id, name, play_type, diagram, confirmed")
    .eq("owner_team_id", auth.teamId).eq("opponent_key", foldName(opponent)).eq("confirmed", true);
  const lk = isIS ? "IS" : "EN";
  const candidates: Candidate[] = [
    ...((ownPlays ?? []) as Array<{ id: string; name: string; play_type: string | null; diagram: PlayDiagram }>).map((p) => ({
      key: `play:${p.id}`,
      name: p.name,
      playType: p.play_type ? playTypeLabel(p.play_type, lk) : null,
      description: describeDiagram(p.diagram, lk),
    })),
    ...COMMON_SETS.map((s) => ({
      key: `std:${s.key}`,
      name: isIS ? s.name.is : s.name.en,
      playType: playTypeLabel(s.playType, lk),
      description: isIS ? s.description.is : s.description.en,
    })),
  ];
  const validKeys = new Set(candidates.map((c) => c.key));

  const content: Array<Record<string, unknown>> = [
    ...clean.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })),
    { type: "text", text: `These are ${clean.length} frames sampled evenly (in order) from a ~${durationSec ?? "short"}s basketball clip of one offensive possession. Match it to the candidate sets per the schema. JSON only.` },
  ];

  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: AI_MODEL, max_tokens: 1500, thinking: { type: "disabled" }, system: buildSystem(candidates, lang), messages: [{ role: "user", content }] }),
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "AI request failed." }, { status: 502 });
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return NextResponse.json({ ok: false, error: `AI matching failed (${res.status}). ${detail.slice(0, 200)}` }, { status: 502 });
  }

  const j = await res.json();
  let text = String(j?.content?.[0]?.text ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  text = a >= 0 && b > a ? text.slice(a, b + 1) : text;
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  if (!parsed) return NextResponse.json({ ok: false, error: "The model didn't return a readable match — try again." }, { status: 422 });

  const match = sanitizeMatchResult(parsed, validKeys);
  const matched = match.matchedKey ? candidates.find((c) => c.key === match.matchedKey) ?? null : null;
  return NextResponse.json({
    ok: true,
    match: { ...match, matchedName: matched?.name ?? null, matchedPlayType: matched?.playType ?? null },
    model: AI_MODEL,
  });
}
