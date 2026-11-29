import { describe, it, expect } from "vitest";
import { buildSquadAsr, squadAsrPool, type SquadAsrInput } from "../squadAsr";
import { computeAnaerobicSpeedReserve } from "../criticalSpeed";
import type { MasRunCandidate } from "../masFromRuns";

const run = (masKmh: number, source: MasRunCandidate["source"], date: string): MasRunCandidate => ({ masKmh, source, date });

function input(over: Partial<SquadAsrInput> = {}): SquadAsrInput {
  return {
    masRunsByPlayer: new Map([
      ["a", [run(16, "run_4min", "2026-08-17")]],
      ["b", [run(15, "run_4min", "2026-08-17"), run(17.1, "tt_1000_shuttle", "2027-01-10")]], // newest wins
      ["c", [run(16.5, "run_4min", "2026-08-17")]],
      ["e", [run(17, "run_4min", "2026-08-17")]],
    ]),
    mssByPlayer: new Map([["a", 32], ["b", 31], ["c", 30], ["d", 33], ["e", 16]]),
    mssFromSprintTest: new Set(["c"]),
    gpsSessionsByPlayer: new Map([["a", 40], ["b", 2], ["d", 30], ["e", 30]]),
    ...over,
  };
}
const PLAYERS = [
  { id: "a", name: "Anna" }, { id: "b", name: "Bea" }, { id: "c", name: "Cara" },
  { id: "d", name: "Dóra" }, { id: "e", name: "Edda" }, { id: "f", name: "Fía" },
];

describe("buildSquadAsr", () => {
  const read = buildSquadAsr(PLAYERS, input());

  it("gives each player the same reserve as their own card (same routine, same squad pool)", () => {
    const pool = squadAsrPool(input());
    const a = read.rows.find((r) => r.playerId === "a")!;
    const own = computeAnaerobicSpeedReserve({ masKmh: 16, mssKmh: 32, squadAsr: pool })!;
    expect(a.asrKmh).toBe(own.asrKmh);
    expect(a.percentile).toBe(own.percentile);
    expect([a.at25, a.at50, a.at75]).toEqual([20, 24, 28]);
  });

  it("the newest MAS test wins, and the 1000 m shuttle is marked as an estimate", () => {
    const b = read.rows.find((r) => r.playerId === "b")!;
    expect(b.masKmh).toBe(17.1);
    expect(b.masSource).toBe("tt_1000_shuttle");
    expect(b.masEstimated).toBe(true);
    expect(b.asrKmh).toBe(13.9);
  });

  it("names why a player has no number, never estimates one", () => {
    const by = Object.fromEntries(read.rows.map((r) => [r.playerId, r]));
    expect(by.d.missing).toBe("no_mas");
    expect(by.e.missing).toBe("mss_not_above_mas");
    expect(by.f.missing).toBe("no_mas");
    expect(by.d.asrKmh).toBeNull();
    expect(read.summary.missing).toEqual({ no_mas: ["Dóra", "Fía"], no_mss: [], mss_not_above_mas: ["Edda"] });
  });

  it("no top speed is its own reason", () => {
    const r = buildSquadAsr([{ id: "a", name: "Anna" }], input({ mssByPlayer: new Map() }));
    expect(r.rows[0].missing).toBe("no_mss");
  });

  it("sorts by reserve (largest first), the players without one last, and sums up the squad", () => {
    expect(read.rows.map((r) => r.playerId)).toEqual(["a", "b", "c", "d", "e", "f"]); // no reserve → by name
    expect(read.summary).toMatchObject({ players: 6, withAsr: 3, medianAsr: 13.9, minAsr: 13.5, maxAsr: 16 });
    expect(read.summary.largest).toEqual({ name: "Anna", asrKmh: 16 });
    expect(read.summary.smallest).toEqual({ name: "Cara", asrKmh: 13.5 });
  });

  it("confidence follows the speed-zone grade: sprint test + direct MAS high, short GPS exposure low, shuttle medium", () => {
    const by = Object.fromEntries(read.rows.map((r) => [r.playerId, r]));
    expect(by.a.confidence).toBe("high");  // 4-min run + 40 GPS sessions
    expect(by.b.confidence).toBe("low");   // only 2 GPS sessions behind the top speed
    expect(by.c.confidence).toBe("high");  // sprint test
    expect(by.c.mssSource).toBe("sprint_test");
  });

  it("lists where the MAS values came from, most used first", () => {
    expect(read.summary.masTests.map((m) => [m.source, m.n, m.latestDate])).toEqual([
      ["run_4min", 3, "2026-08-17"],
      ["tt_1000_shuttle", 1, "2027-01-10"],
    ]);
    expect(read.summary.mssSprintTests).toBe(1);
    expect(read.summary.mssGps).toBe(4); // every player with a GPS top speed, tested or not
  });

  it("an empty team reads honestly", () => {
    const r = buildSquadAsr([], input());
    expect(r.summary).toMatchObject({ players: 0, withAsr: 0, medianAsr: null, largest: null, smallest: null });
    expect(r.citation).toMatch(/Sandford 2019/);
  });
});
