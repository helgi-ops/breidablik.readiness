/**
 * "Skip the goal" stored for the coach (2026-12-06): setGoalSkip writes player_strength_picks.goal_skipped_at and logs
 * goal_skipped / goal_unskipped; no write when nothing changes; a row from another team is started fresh.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readGoalSkippedAt, setGoalSkip } from "../playerPicksStore";

type Row = { player_id: string; team_id: string; goal_skipped_at: string | null; [k: string]: unknown };

function fakeSb(start: Row | null) {
  let row: Row | null = start;
  const upserts: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const sb = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => { filters[c] = v; return q; },
        maybeSingle: async () => {
          const ok = row && Object.entries(filters).every(([c, v]) => row![c] === v);
          return { data: ok ? row : null, error: null };
        },
        upsert: async (o: Record<string, unknown>) => { upserts.push(o); row = { ...(row ?? {}), ...o } as Row; return { error: null }; },
        insert: async (o: Record<string, unknown>) => { if (table === "player_strength_pick_events") events.push(o); return { error: null }; },
      };
      return q;
    },
  } as unknown as SupabaseClient;
  return { sb, upserts, events, get row() { return row; } };
}

const actor = { role: "player" as const, userId: "u1" };

describe("setGoalSkip", () => {
  it("skip on a team row: stores the time and logs goal_skipped", async () => {
    const f = fakeSb({ player_id: "p1", team_id: "t1", goal_skipped_at: null, picks: { bilateral_strength: ["a"] } });
    const at = await setGoalSkip(f.sb, { playerId: "p1", teamId: "t1", skipped: true, actor });
    expect(typeof at).toBe("string");
    expect(f.upserts[0]).toMatchObject({ player_id: "p1", team_id: "t1", goal_skipped_at: at, updated_by_role: "player" });
    // Picks are not touched on the same team.
    expect(f.upserts[0]).not.toHaveProperty("picks");
    expect(f.events[0]).toMatchObject({ kind: "goal_skipped", actor_role: "player" });
    expect(await readGoalSkippedAt(f.sb, "p1", "t1")).toBe(at);
  });

  it("already skipped / never skipped: nothing written", async () => {
    const skipped = fakeSb({ player_id: "p1", team_id: "t1", goal_skipped_at: "2026-12-06T10:00:00Z" });
    expect(await setGoalSkip(skipped.sb, { playerId: "p1", teamId: "t1", skipped: true, actor })).toBe("2026-12-06T10:00:00Z");
    const none = fakeSb(null);
    expect(await setGoalSkip(none.sb, { playerId: "p1", teamId: "t1", skipped: false, actor })).toBeNull();
    expect([...skipped.upserts, ...none.upserts, ...skipped.events, ...none.events]).toHaveLength(0);
  });

  it("a goal started: the skip is cleared and logged goal_unskipped", async () => {
    const f = fakeSb({ player_id: "p1", team_id: "t1", goal_skipped_at: "2026-12-06T10:00:00Z" });
    expect(await setGoalSkip(f.sb, { playerId: "p1", teamId: "t1", skipped: false, actor })).toBeNull();
    expect(f.upserts[0]).toMatchObject({ goal_skipped_at: null });
    expect(f.events[0]).toMatchObject({ kind: "goal_unskipped" });
  });

  it("a row from another team (the player moved): starts fresh, the old team's skip does not count", async () => {
    const f = fakeSb({ player_id: "p1", team_id: "old", goal_skipped_at: "2026-11-01T10:00:00Z", picks: { x: ["y"] } });
    expect(await readGoalSkippedAt(f.sb, "p1", "t1")).toBeNull();
    await setGoalSkip(f.sb, { playerId: "p1", teamId: "t1", skipped: true, actor });
    expect(f.upserts[0]).toMatchObject({ team_id: "t1", picks: {}, locked_slots: [], strength_goal: null });
  });
});
