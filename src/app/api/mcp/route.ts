/**
 * POST /api/mcp — the team's AI connector (roadmap 2027 item 6, 2026-12-18): a stateless MCP endpoint (Streamable
 * HTTP, JSON answers) for the coach's own AI (Claude Desktop, Claude Code, Cursor, …).
 *
 * Auth: `Authorization: Bearer mpk_…` — a read key a coach made for one team on /coach/ai-connector (aiConnector/auth.ts:
 * unknown, revoked, expired, creator no longer coaching the team, or FREE-locked → 401). Every read is that team's
 * only. Read-only tools (aiConnector/tools.ts): load and drills, never wellness, the readiness colour, injuries or
 * medical data; names only when the team shares them. Every tool call is logged in team_ai_audit. Request limit:
 * the "connector" rule in src/lib/security/rateLimit.ts.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { verifyConnectorKey } from "@/lib/aiConnector/auth";
import { TOOLS, runTool } from "@/lib/aiConnector/tools";
import { handleMessage, type JsonRpcResponse } from "@/lib/aiConnector/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BATCH = 10;

const unauthorized = () =>
  NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "A valid MicroPulse read key is required (Authorization: Bearer mpk_…). Make one on the AI connector page in MicroPulse." } },
    { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="micropulse"' } });

export async function POST(req: Request) {
  const sb = getSupabaseServer();
  const caller = await verifyConnectorKey(sb, req).catch(() => null);
  if (!caller) return unauthorized();

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 }); }
  const batch = Array.isArray(body);
  const msgs = (batch ? body : [body]) as unknown[];
  if (!msgs.length || msgs.length > MAX_BATCH) return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, { status: 400 });

  const today = new Date().toISOString().slice(0, 10);
  const run = async (name: string, args: Record<string, unknown>) => {
    let ok = true;
    try {
      const out = await runTool({ sb, teamId: caller.teamId, today }, name, args);
      if (!out) { ok = false; return null; }
      return { ok: true as const, body: out };
    } catch (e) {
      ok = false;
      console.error("[mcp] tool failed", name, e instanceof Error ? e.message : "unknown");
      return { ok: false as const, message: "MicroPulse could not read that just now. Try again in a minute." };
    } finally {
      await sb.from("team_ai_audit").insert({ team_id: caller.teamId, token_id: caller.tokenId, actor: null, action: `tool:${name.slice(0, 60)}`, ok });
    }
  };

  const answers: JsonRpcResponse[] = [];
  for (const m of msgs) {
    const a = await handleMessage(m, TOOLS, run);
    if (a) answers.push(a);
  }
  if (!answers.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(batch ? answers : answers[0], { headers: { "Cache-Control": "no-store" } });
}

/** No server-to-client stream and no sessions: GET and DELETE are not offered. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
