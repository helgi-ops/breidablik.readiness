import { describe, expect, it, vi } from "vitest";
import { handleMessage, SUPPORTED_VERSIONS } from "../mcp";
import type { ToolDef } from "../tools";

vi.mock("server-only", () => ({}));
const tools: ToolDef[] = [{ name: "team_overview", title: "Team overview", description: "x", inputSchema: { type: "object" } }];
const run = vi.fn(async (name: string) => (name === "team_overview" ? { ok: true as const, body: { team: "T" } } : null));

describe("MCP over HTTP", () => {
  it("initialize: echoes a supported version, else offers the latest", async () => {
    const a = await handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }, tools, run);
    expect(a?.result).toMatchObject({ protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "micropulse" } });
    const b = await handleMessage({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } }, tools, run);
    expect((b?.result as { protocolVersion: string }).protocolVersion).toBe(SUPPORTED_VERSIONS[0]);
  });

  it("notifications get no answer; unknown methods and bad messages get errors", async () => {
    expect(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, tools, run)).toBeNull();
    expect((await handleMessage({ jsonrpc: "2.0", id: 3, method: "resources/list" }, tools, run))?.error?.code).toBe(-32601);
    expect((await handleMessage({ id: 4 }, tools, run))?.error?.code).toBe(-32600);
  });

  it("lists the tools as read-only and runs one", async () => {
    const l = await handleMessage({ jsonrpc: "2.0", id: 5, method: "tools/list" }, tools, run);
    expect((l?.result as { tools: Array<{ annotations: unknown }> }).tools[0].annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
    const c = await handleMessage({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "team_overview", arguments: {} } }, tools, run);
    expect(c?.result).toEqual({ content: [{ type: "text", text: JSON.stringify({ team: "T" }) }] });
    const u = await handleMessage({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "delete_everything" } }, tools, run);
    expect(u?.error?.code).toBe(-32602);
  });
});
