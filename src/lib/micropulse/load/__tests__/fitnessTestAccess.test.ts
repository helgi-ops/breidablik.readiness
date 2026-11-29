import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

// The coach's access rule (admin / own team / coach_teams) — mocked: these tests pin what the helper does
// around it (which team it asks about, and how a refusal reads).
const access = vi.fn();
vi.mock("@/lib/session-rpe/server", () => ({ requireCoachAccessForTeam: (...a: unknown[]) => access(...a) }));

import { authorizeCoachForPlayersTeam } from "../fitnessTestAccess";

const TEAM_A = "team-a", TEAM_B = "team-b";
const PLAYERS: Record<string, { id: string; full_name: string; team_id: string }> = {
  p1: { id: "p1", full_name: "One", team_id: TEAM_A },
  p2: { id: "p2", full_name: "Two", team_id: TEAM_A },
  p3: { id: "p3", full_name: "Three", team_id: TEAM_B },
};
const sb = {
  from: () => ({ select: () => ({ in: async (_c: string, ids: string[]) => ({ data: ids.map((i) => PLAYERS[i]).filter(Boolean), error: null }) }) }),
} as unknown as SupabaseClient;
const req = new Request("http://x");

beforeEach(() => { access.mockReset(); access.mockResolvedValue({}); });

describe("authorizeCoachForPlayersTeam", () => {
  it("uses the PLAYERS' team, not the coach's last-selected one", async () => {
    const a = await authorizeCoachForPlayersTeam(sb, req, ["p1", "p2"]);
    expect(access).toHaveBeenCalledWith(sb, req, TEAM_A);
    expect(a).toEqual({ ok: true, teamId: TEAM_A, names: new Map([["p1", "One"], ["p2", "Two"]]) });
  });

  it("refuses a team the coach doesn't coach, without saying whether the player exists", async () => {
    access.mockRejectedValue(new Error("Forbidden"));
    expect(await authorizeCoachForPlayersTeam(sb, req, ["p3"])).toEqual({ ok: false, status: 403, error: "Player not on your team" });
  });

  it("an unauthenticated call is a 401", async () => {
    access.mockRejectedValue(new Error("Unauthorized"));
    expect(await authorizeCoachForPlayersTeam(sb, req, ["p1"])).toEqual({ ok: false, status: 401, error: "Unauthorized" });
  });

  it("one test day is one team", async () => {
    expect(await authorizeCoachForPlayersTeam(sb, req, ["p1", "p3"])).toEqual({ ok: false, status: 400, error: "Players from more than one team" });
    expect(access).toHaveBeenCalledWith(sb, req, TEAM_A); // checked first, so a stranger learns nothing
  });

  it("unknown players are left out (and still authenticated)", async () => {
    const a = await authorizeCoachForPlayersTeam(sb, req, ["nope"]);
    expect(access).toHaveBeenCalledWith(sb, req, null);
    expect(a).toEqual({ ok: true, teamId: null, names: new Map() });
  });
});
