import { describe, expect, it } from "vitest";
import { buildTeamWearableStatus, shortDate, type TeamWearableInput } from "../teamStatus";

const NOW = Date.parse("2026-12-07T10:00:00Z");
const base = (over: Partial<TeamWearableInput>): TeamWearableInput => ({
  playerId: "p1",
  name: "Player One",
  provider: "whoop",
  connectedAt: "2026-10-07T19:19:30Z",
  lastSyncedAt: "2026-12-07T09:00:25Z",
  lastSyncError: null,
  lastDataDate: "2026-12-07",
  ...over,
});

describe("buildTeamWearableStatus", () => {
  it("no connections: says so and tells where players connect", () => {
    const s = buildTeamWearableStatus([], 25, NOW);
    expect(s.verdict).toBe("No player has a wearable connected yet.");
    expect(s.facts[0]).toMatch(/More → Integrations/);
  });

  it("a connection that synced this morning with today's data is delivering", () => {
    const s = buildTeamWearableStatus([base({})], 25, NOW);
    expect(s.rows[0].state).toBe("ok");
    expect(s.rows[0].providerLabel).toBe("Whoop");
    expect(s.verdict).toBe("1 of 25 players have a wearable connected, and every connection is delivering data.");
    expect(s.facts).toEqual([]);
  });

  it("not synced for over 36 h is stale; a sync error wins over stale", () => {
    const stale = buildTeamWearableStatus([base({ lastSyncedAt: "2026-12-05T09:00:00Z" })], 25, NOW);
    expect(stale.rows[0].state).toBe("stale");
    expect(stale.rows[0].reason).toBe("Has not synced since 5 Dec.");
    expect(stale.verdict).toBe("1 of 25 players have a wearable connected; 1 needs a look.");
    const err = buildTeamWearableStatus([base({ lastSyncedAt: null, lastSyncError: "token_refresh_failed" })], 25, NOW);
    expect(err.rows[0].state).toBe("error");
    expect(err.facts[0]).toBe("Player One (Whoop): Last sync failed: token_refresh_failed");
  });

  it("syncing but no new night for 3 days reads as not worn; a fresh connection is given time", () => {
    const old = buildTeamWearableStatus([base({ lastDataDate: "2026-12-04" })], 25, NOW);
    expect(old.rows[0].state).toBe("no_data");
    expect(old.rows[0].reason).toMatch(/^No new data since 4 Dec/);
    expect(buildTeamWearableStatus([base({ lastDataDate: "2026-12-05" })], 25, NOW).rows[0].state).toBe("ok");
    expect(buildTeamWearableStatus([base({ lastDataDate: null, connectedAt: "2026-12-07T08:00:00Z" })], 25, NOW).rows[0].state).toBe("ok");
    expect(buildTeamWearableStatus([base({ lastDataDate: null })], 25, NOW).rows[0].state).toBe("no_data");
  });

  it("problems first, then by name; one player with two watches counts once", () => {
    const s = buildTeamWearableStatus([
      base({ playerId: "a", name: "Ari" }),
      base({ playerId: "b", name: "Bjarki", lastSyncedAt: "2026-12-01T09:00:00Z" }),
      base({ playerId: "a", name: "Ari", provider: "polar" }),
    ], 20, NOW);
    expect(s.rows.map((r) => r.name)).toEqual(["Bjarki", "Ari", "Ari"]);
    expect(s.connectedPlayers).toBe(2);
  });

  it("Icelandic", () => {
    const s = buildTeamWearableStatus([base({ lastSyncedAt: "2026-12-05T09:00:00Z" })], 25, NOW, "IS");
    expect(s.verdict).toBe("1 af 25 leikmönnum eru með tengt úr; 1 þarf athugun.");
    expect(shortDate("2026-12-05", "IS")).toBe("5. des.");
  });
});
