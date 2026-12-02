import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }));
const verified = vi.fn<(sb: unknown, token: string) => Promise<string | null>>();
vi.mock("@/lib/auth/verifyAccessToken", () => ({ verifiedUserIdFromToken: (sb: unknown, t: string) => verified(sb, t) }));

import { requireCoachProfile, requireCoachUserId, verifiedUserForToken } from "@/lib/notifications/auth";

function b64url(s: string) {
  return Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const jwt = (claims: Record<string, unknown>) => `${b64url('{"alg":"ES256"}')}.${b64url(JSON.stringify(claims))}.sig`;
const okToken = jwt({ sub: "u1" });
const owesCode = jwt({ sub: "u1", app_metadata: { mfa_required: true }, aal: "aal1" });

function fakeSb(profile: Record<string, unknown> | null) {
  const getUser = vi.fn();
  const profileReads = vi.fn();
  const sb = {
    auth: { getUser },
    from: () => ({
      select: (cols: string) => ({
        eq: () => ({
          maybeSingle: async () => {
            profileReads(cols);
            return { data: profile, error: null };
          },
        }),
      }),
    }),
  } as unknown as SupabaseClient;
  return { sb, getUser, profileReads };
}
const req = (token: string) => new Request("http://x", { headers: { authorization: `Bearer ${token}` } });

beforeEach(() => {
  verified.mockReset();
});

describe("verifiedUserForToken", () => {
  it("verifies locally and never calls Supabase Auth", async () => {
    verified.mockResolvedValue("u1");
    const { sb, getUser } = fakeSb(null);
    expect(await verifiedUserForToken(sb, okToken)).toEqual({ id: "u1" });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("returns null for a bad token, an empty token, or a session that still owes a two-step code", async () => {
    verified.mockResolvedValue(null);
    const { sb } = fakeSb(null);
    expect(await verifiedUserForToken(sb, okToken)).toBeNull();
    expect(await verifiedUserForToken(sb, "")).toBeNull();
    verified.mockResolvedValue("u1");
    expect(await verifiedUserForToken(sb, owesCode)).toBeNull();
  });
});

describe("requireCoachProfile", () => {
  it("returns role + team from one profiles read", async () => {
    verified.mockResolvedValue("u1");
    const { sb, profileReads } = fakeSb({ role: "coach", team_id: "t1" });
    expect(await requireCoachProfile(sb, req(okToken))).toEqual({ userId: "u1", role: "COACH", teamId: "t1" });
    expect(profileReads).toHaveBeenCalledTimes(1);
    expect(await requireCoachUserId(sb, req(okToken))).toBe("u1");
  });

  it("throws Forbidden for a player and Unauthorized without a valid user", async () => {
    verified.mockResolvedValue("u1");
    await expect(requireCoachProfile(fakeSb({ role: "player", team_id: "t1" }).sb, req(okToken))).rejects.toThrow("Forbidden");
    verified.mockResolvedValue(null);
    await expect(requireCoachProfile(fakeSb({ role: "coach" }).sb, req(okToken))).rejects.toThrow("Unauthorized");
  });
});
