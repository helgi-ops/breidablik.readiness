/**
 * A small, stateless MCP server over Streamable HTTP (JSON responses, no SSE, no sessions): `initialize`, `ping`,
 * `tools/list`, `tools/call`, and notifications (no answer). Enough for Claude Desktop / Claude Code / Cursor and other
 * MCP clients to call the connector's read-only tools. Pure: the tool runner is passed in.
 */
import type { ToolDef } from "./tools";

export const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;
export const SERVER_INFO = { name: "micropulse", title: "MicroPulse", version: "1.0.0" };
export const INSTRUCTIONS = [
  "MicroPulse is the team's performance system. These tools return MicroPulse's rule-based reads of the team's GPS load and drills (read-only, this team only).",
  "Each answer is computed by rules, not AI: explain it, cite its method and sources, and do not change its verdict or invent targets.",
  "When you answer the coach, say that your wording is AI and the numbers come from MicroPulse.",
  "Players may be coded (P-xxxx) when the team does not share names: keep the codes; the coach has the code list in MicroPulse.",
  "Wellness answers, the readiness colour, injuries and medical data are not available here.",
].join(" ");

export type JsonRpcId = string | number | null;
export type JsonRpcRequest = { jsonrpc: "2.0"; id?: JsonRpcId; method: string; params?: Record<string, unknown> };
export type JsonRpcResponse = { jsonrpc: "2.0"; id: JsonRpcId; result?: unknown; error?: { code: number; message: string } };
export type ToolRunner = (name: string, args: Record<string, unknown>) => Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; message: string } | null>;

const err = (id: JsonRpcId, code: number, message: string): JsonRpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });

export function isRequest(x: unknown): x is JsonRpcRequest {
  return !!x && typeof x === "object" && (x as { jsonrpc?: unknown }).jsonrpc === "2.0" && typeof (x as { method?: unknown }).method === "string";
}

/** One message → its answer, or null for a notification (no id). */
export async function handleMessage(msg: unknown, tools: ToolDef[], run: ToolRunner): Promise<JsonRpcResponse | null> {
  if (!isRequest(msg)) return err(null, -32600, "Invalid request");
  const id = msg.id ?? null;
  const notification = msg.id === undefined;
  if (notification) return null;
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Record<string, unknown>;
  switch (msg.method) {
    case "initialize": {
      const asked = typeof params.protocolVersion === "string" ? params.protocolVersion : null;
      const protocolVersion = asked && (SUPPORTED_VERSIONS as readonly string[]).includes(asked) ? asked : SUPPORTED_VERSIONS[0];
      return { jsonrpc: "2.0", id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS } };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: tools.map((t) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } })) } };
    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;
      if (!tools.some((t) => t.name === name)) return err(id, -32602, `Unknown tool: ${name}`);
      const out = await run(name, args);
      if (!out) return err(id, -32602, `Unknown tool: ${name}`);
      if (!out.ok) return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: out.message }], isError: true } };
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out.body) }] } };
    }
    default:
      return err(id, -32601, `Method not found: ${msg.method}`);
  }
}
