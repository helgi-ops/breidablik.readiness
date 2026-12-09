import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { summarizeTeamSpikes, type SpikePlayer } from "../team";
import type { PlayerSpike, SpikeBand } from "../index";

const sp = (id: string, band: SpikeBand, daysOff?: number): SpikePlayer => ({
  playerId: id, name: id,
  spike: { band, metrics: [], drivers: band === "spike" ? ["hsr"] : [], confidence: "medium", sessionDays28: 10, weeksOfHistory: 8, estimatedShare: 0,
    returnFromBreak: daysOff ? { daysOff } : null, headline: { en: "", is: "" }, counterfactual: null } as PlayerSpike,
});

describe("summarizeTeamSpikes", () => {
  it("squad back after a break → one team line, only the players beyond it listed", () => {
    const s = summarizeTeamSpikes([sp("a", "spike", 37), sp("b", "spike", 37), sp("c", "spike", 40), sp("d", "spike"), sp("e", "building")]);
    expect(s.squadReturn).toEqual({ daysOff: 37, players: 3 });
    expect(s.listed).toEqual(["d"]);
    expect(s.headline.en).toMatch(/back after 37 days off/);
    expect(s.headline.en).toMatch(/1 player beyond that/);
  });
  it("in season: spikes first, then rising; no squad line under 50 %", () => {
    const s = summarizeTeamSpikes([sp("a", "rising"), sp("b", "spike"), sp("c", "in_line"), sp("d", "spike", 20)]);
    expect(s.squadReturn).toBeNull();
    expect(s.listed).toEqual(["b", "d", "a"]);
    expect(s.headline.en).toMatch(/^2 players with a load spike/);
  });
  it("nobody judged", () => {
    expect(summarizeTeamSpikes([sp("a", "building")]).headline.en).toMatch(/Not enough sessions/);
  });
});

describe("spikeDayFromRow", () => {
  it("high-speed = bands 5 + 6, Lite falls back; decel B2-3 first; estimated / away flags", async () => {
    const { spikeDayFromRow } = await import("../loader");
    const m = new Set(["2026-12-05"]);
    const pro = spikeDayFromRow({ date: "2026-12-05", total_player_load: 500, velocity_band5_total_distance: 300, velocity_band6_total_distance: 50, decel_b2_3_tot_effs_gen2: 20, decelerations: 90, explosive_efforts: 30, explosive_efforts_b2: 70, away: "true" }, m);
    expect(pro).toMatchObject({ isMatch: true, estimated: true, values: { player_load: 500, hsr: 350, sprint: 50, decel: 20, explosive: 100 } });
    const lite = spikeDayFromRow({ date: "2026-12-06", high_speed_distance: 400, sprint_distance: 40, decelerations: 12 }, m);
    expect(lite).toMatchObject({ isMatch: false, estimated: false, values: { hsr: 400, sprint: 40, decel: 12 } });
  });
});
