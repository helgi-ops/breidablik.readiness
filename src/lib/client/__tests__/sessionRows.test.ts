import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clearSessionRows, getMyProfile, getTeamRow, getTeamSettingsRow, TEAM_SETTINGS_COLUMNS } from "../sessionRows";

type Reply = { data: unknown; error: { message: string } | null };

/** A fake client that counts queries per table and answers from a queue. */
function fakeClient(replies: Record<string, Reply[]>) {
  const calls: { table: string; cols: string }[] = [];
  const sb = {
    from(table: string) {
      return {
        select(cols: string) {
          return {
            eq() {
              return {
                maybeSingle: async () => {
                  calls.push({ table, cols });
                  const q = replies[table] ?? [];
                  return q.length > 1 ? q.shift()! : q[0] ?? { data: null, error: null };
                },
              };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { sb, calls };
}

beforeEach(() => clearSessionRows());

describe("sessionRows", () => {
  it("reads the profile once for many readers, in flight and after", async () => {
    const { sb, calls } = fakeClient({ profiles: [{ data: { id: "u1", team_id: "t1" }, error: null }] });
    const [a, b] = await Promise.all([getMyProfile(sb, "u1"), getMyProfile(sb, "u1")]);
    const c = await getMyProfile(sb, "u1");
    expect(a.data?.team_id).toBe("t1");
    expect(b.data).toEqual(a.data);
    expect(c.data).toEqual(a.data);
    expect(calls.filter((x) => x.table === "profiles")).toHaveLength(1);
  });

  it("asks again after a minute", async () => {
    let t = 0;
    const now = () => t;
    const { sb, calls } = fakeClient({ teams: [{ data: { id: "t1", plan_tier: "ELITE" }, error: null }] });
    await getTeamRow(sb, "t1", now);
    t = 59_000;
    await getTeamRow(sb, "t1", now);
    expect(calls).toHaveLength(1);
    t = 61_000;
    await getTeamRow(sb, "t1", now);
    expect(calls).toHaveLength(2);
  });

  it("never keeps an error or a missing row", async () => {
    const { sb, calls } = fakeClient({
      profiles: [
        { data: null, error: { message: "statement timeout" } },
        { data: null, error: null },
        { data: { id: "u1", team_id: "t1" }, error: null },
      ],
    });
    expect((await getMyProfile(sb, "u1")).error?.message).toBe("statement timeout");
    expect((await getMyProfile(sb, "u1")).data).toBeNull();
    expect((await getMyProfile(sb, "u1")).data?.team_id).toBe("t1");
    await getMyProfile(sb, "u1");
    expect(calls).toHaveLength(3);
  });

  it("keeps users and teams apart", async () => {
    const { sb, calls } = fakeClient({ profiles: [{ data: { id: "x" }, error: null }] });
    await getMyProfile(sb, "u1");
    await getMyProfile(sb, "u2");
    expect(calls).toHaveLength(2);
  });

  it("never reads the Catapult key columns of team_settings", async () => {
    expect(TEAM_SETTINGS_COLUMNS).not.toMatch(/catapult/);
    const { sb, calls } = fakeClient({ team_settings: [{ data: { team_id: "t1", uses_wellness_features: false }, error: null }] });
    const r = await getTeamSettingsRow(sb, "t1");
    expect(r.data?.uses_wellness_features).toBe(false);
    expect(calls[0].cols).not.toMatch(/catapult|api_key/);
  });
});
