import { beforeEach, describe, expect, it } from "vitest";
import { ownTeamIdForPlayer, resetPlayerLinkCache, resolvePlayerIdForUser } from "@/lib/notifications/auth";

type Answer = { data: Record<string, unknown> | null; error: { message: string } | null };
/** A fake client that answers each read a tick later and logs "table.column=value". */
function fakeSb(answer: (key: string) => Answer) {
  const log: string[] = [];
  const sb = {
    from: (table: string) => ({
      select: () => ({
        eq: (col: string, val: string) => ({
          maybeSingle: async () => { const key = `${table}.${col}=${val}`; log.push(key); await Promise.resolve(); return answer(key); },
        }),
      }),
    }),
  };
  return { sb: sb as never, log };
}
const ok = (data: Record<string, unknown> | null): Answer => ({ data, error: null });

describe("player link and own team", () => {
  beforeEach(() => resetPlayerLinkCache());

  it("routes asking at the same time share one read, and the team comes with it", async () => {
    const { sb, log } = fakeSb(() => ok({ id: "p1", team_id: "t1" }));
    expect(await Promise.all([1, 2, 3].map(() => resolvePlayerIdForUser(sb, "u1")))).toEqual(["p1", "p1", "p1"]);
    expect(await ownTeamIdForPlayer(sb, "p1")).toBe("t1");
    expect(log).toEqual(["players.user_id=u1"]);
  });

  it("two users never share an answer", async () => {
    const { sb } = fakeSb((k) => ok(k.endsWith("u1") ? { id: "p1", team_id: "t1" } : { id: "p2", team_id: "t2" }));
    expect(await Promise.all([resolvePlayerIdForUser(sb, "u1"), resolvePlayerIdForUser(sb, "u2")])).toEqual(["p1", "p2"]);
    expect([await ownTeamIdForPlayer(sb, "p1"), await ownTeamIdForPlayer(sb, "p2")]).toEqual(["t1", "t2"]);
  });

  it("a failed read and an unlinked user are not kept", async () => {
    let mode: "fail" | "none" | "ok" = "fail";
    const { sb } = fakeSb(() => (mode === "fail" ? { data: null, error: { message: "timeout" } } : ok(mode === "none" ? null : { id: "p1", team_id: "t1" })));
    await expect(resolvePlayerIdForUser(sb, "u1")).rejects.toThrow("timeout");
    await expect(ownTeamIdForPlayer(sb, "p1")).rejects.toThrow("timeout");
    mode = "none";
    expect(await resolvePlayerIdForUser(sb, "u1")).toBeNull();
    expect(await ownTeamIdForPlayer(sb, "p1")).toBeNull();
    mode = "ok";
    expect(await resolvePlayerIdForUser(sb, "u1")).toBe("p1");
    expect(await ownTeamIdForPlayer(sb, "p1")).toBe("t1");
  });

  it("a link kept on the profile only: the team is read by player id", async () => {
    const { sb, log } = fakeSb((k) => ok(k === "players.user_id=u1" ? null : k.startsWith("profiles") ? { player_id: "p9" } : { team_id: "t9" }));
    expect(await resolvePlayerIdForUser(sb, "u1")).toBe("p9");
    expect(await ownTeamIdForPlayer(sb, "p9")).toBe("t9");
    expect(log).toEqual(["players.user_id=u1", "profiles.id=u1", "players.id=p9"]);
  });
});
