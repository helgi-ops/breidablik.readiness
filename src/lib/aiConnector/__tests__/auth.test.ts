import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hashKey, newKey } from "../keys";

vi.mock("server-only", () => ({}));
const { verifyConnectorKey } = await import("../auth");

type Tables = { team_ai_tokens: Array<Record<string, unknown>>; profiles: Array<Record<string, unknown>>; coach_teams: Array<Record<string, unknown>> };
/** Just enough of the Supabase client: select().eq()…maybeSingle(), update().eq(), rpc(). */
function fakeSb(t: Tables, locked = false) {
  const updates: unknown[] = [];
  const from = (table: keyof Tables) => {
    const filters: Array<[string, unknown]> = [];
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => { filters.push([c, v]); return q; },
      maybeSingle: async () => ({ data: t[table].find((r) => filters.every(([c, v]) => r[c] === v)) ?? null, error: null }),
      update: (u: unknown) => { updates.push(u); return q; },
    };
    return q;
  };
  return { sb: { from, rpc: async () => ({ data: locked, error: null }) } as unknown as SupabaseClient, updates };
}
const req = (key: string | null) => new Request("https://x/api/mcp", { method: "POST", headers: key ? { authorization: `Bearer ${key}` } : {} });
const future = new Date(Date.now() + 86_400_000).toISOString();

describe("connector key check", () => {
  const k = newKey();
  const row = { id: "tok1", team_id: "teamA", created_by: "coach1", token_hash: hashKey(k.key), expires_at: future, revoked_at: null, last_used_at: null };
  const coach = { id: "coach1", role: "coach", team_id: "teamA" };

  it("a live key of a coach of the team → that team only", async () => {
    const { sb } = fakeSb({ team_ai_tokens: [row], profiles: [coach], coach_teams: [] });
    expect(await verifyConnectorKey(sb, req(k.key))).toEqual({ teamId: "teamA", tokenId: "tok1", createdBy: "coach1" });
  });

  it("refuses: no key, a wrong key, revoked, expired, creator gone or moved team, FREE-locked", async () => {
    const base = { team_ai_tokens: [row], profiles: [coach], coach_teams: [] };
    expect(await verifyConnectorKey(fakeSb(base).sb, req(null))).toBeNull();
    expect(await verifyConnectorKey(fakeSb(base).sb, req(newKey().key))).toBeNull();
    expect(await verifyConnectorKey(fakeSb({ ...base, team_ai_tokens: [{ ...row, revoked_at: "2026-12-01T00:00:00Z" }] }).sb, req(k.key))).toBeNull();
    expect(await verifyConnectorKey(fakeSb({ ...base, team_ai_tokens: [{ ...row, expires_at: "2026-01-01T00:00:00Z" }] }).sb, req(k.key))).toBeNull();
    expect(await verifyConnectorKey(fakeSb({ ...base, profiles: [{ ...coach, role: "player" }] }).sb, req(k.key))).toBeNull();
    expect(await verifyConnectorKey(fakeSb({ ...base, profiles: [{ ...coach, team_id: "teamB" }] }).sb, req(k.key))).toBeNull();
    expect(await verifyConnectorKey(fakeSb(base, true).sb, req(k.key))).toBeNull();
  });

  it("a coach of several teams keeps the key through coach_teams", async () => {
    const { sb } = fakeSb({ team_ai_tokens: [row], profiles: [{ ...coach, team_id: "teamB" }], coach_teams: [{ coach_id: "coach1", team_id: "teamA" }] });
    expect((await verifyConnectorKey(sb, req(k.key)))?.teamId).toBe("teamA");
  });
});
