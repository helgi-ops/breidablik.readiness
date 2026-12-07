/**
 * POST /api/coach/dsi/explain {lang} — a labelled AI paragraph about the team's Jump vs strength read. The client sends
 * no numbers: the server re-reads the same overview as GET /api/coach/dsi (dsiServer) and gives the model only the
 * rule's facts (dsiAiFacts). Rules decide; AI explains. Nothing is stored. Rate-limited and FREE-locked as an AI write
 * (AI_WRITE_PATHS).
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { requireDsiCoachTeam, readDsiForTeam } from "@/lib/micropulse/strengthProgramming/dsiServer";
import { dsiAiFacts } from "@/lib/micropulse/strengthProgramming/dsiText";
import { buildDsiAiSummary } from "@/lib/micropulse/strengthProgramming/dsiAi";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sb = getSupabase();
  const who = await requireDsiCoachTeam(sb, req);
  if ("res" in who) return who.res;
  let lang: "EN" | "IS" = "EN";
  try { lang = (await req.json())?.lang === "IS" ? "IS" : "EN"; } catch { /* default EN */ }
  try {
    const { overview } = await readDsiForTeam(sb, who.teamId);
    const facts = dsiAiFacts(overview);
    if (facts.players.length === 0 && facts.noRead.length === 0) return NextResponse.json({ error: "No players" }, { status: 400 });
    const summary = await buildDsiAiSummary(facts, lang);
    return NextResponse.json({ ok: true, summary });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI error";
    return NextResponse.json({ error: msg }, { status: /not configured/.test(msg) ? 503 : 500 });
  }
}
