import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSessionUser } from "../sessionUser";

function fakeClient(getSession: () => Promise<unknown>) {
  const getUser = vi.fn();
  const sb = { auth: { getSession, getUser } } as unknown as SupabaseClient;
  return { sb, getUser };
}

describe("getSessionUser", () => {
  it("returns the stored session's user without calling getUser", async () => {
    const { sb, getUser } = fakeClient(async () => ({ data: { session: { user: { id: "u1", email: "a@b.c" } } } }));
    expect((await getSessionUser(sb))?.id).toBe("u1");
    expect(getUser).not.toHaveBeenCalled();
  });

  it("returns null when signed out", async () => {
    const { sb } = fakeClient(async () => ({ data: { session: null } }));
    expect(await getSessionUser(sb)).toBeNull();
  });

  it("returns null when reading the session throws", async () => {
    const { sb } = fakeClient(async () => { throw new Error("storage blocked"); });
    expect(await getSessionUser(sb)).toBeNull();
  });
});
