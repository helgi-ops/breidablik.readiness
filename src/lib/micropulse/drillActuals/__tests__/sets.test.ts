import { describe, it, expect } from "vitest";
import { aggregatePeriodsPerPlayer, codeActual, csvRowsToPeriodRows, matchPeriodsToItems } from "../index";

// One set of a coded drill for one player: Player Load, distance and minutes.
function set(period: string, athlete: string, pl: number, min: number) {
  return { periodName: period, athleteId: athlete, athleteName: athlete, raw: { playerLoad: String(pl), totalDistance: String(pl * 8), durationMinutes: String(min) } };
}

describe("sets cut into their own periods (L1…Ln)", () => {
  it("keeps each set's length in set order, even when the periods arrive out of order", () => {
    const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([
      set("S04 4v4+2 30x25 L3", "A", 40, 4.0), set("S04 4v4+2 30x25 L3", "B", 44, 4.0),
      set("S04 4v4+2 30x25 L1", "A", 42, 4.2), set("S04 4v4+2 30x25 L1", "B", 46, 4.2),
      set("S04 4v4+2 30x25 L2", "A", 38, 3.9), set("S04 4v4+2 30x25 L2", "B", 40, 3.9),
      set("S04 4v4+2 30x25 L4", "A", 41, 4.0), set("S04 4v4+2 30x25 L4", "B", 43, 4.0),
    ]));
    const a = codeActual(groups, "S04");
    expect(a.bouts).toBe(4);
    expect(a.bout_minutes).toEqual([4.2, 3.9, 4.0, 4.0]);
    expect(a.duration_min).toBeCloseTo(16.1, 5);
    expect(a.player_load).toBe(167); // 44 + 39 + 42 + 42, summed per player
    expect(a.period_name).toBe("S04 4v4+2 30x25 L1");
  });

  it("lands on the session item through the code pass", () => {
    const groups = aggregatePeriodsPerPlayer(csvRowsToPeriodRows([
      set("S04 4v4+2 L1", "A", 40, 4), set("S04 4v4+2 L2", "A", 40, 4.5),
    ]));
    const { items } = matchPeriodsToItems([{ drill_id: "d1", drill_name: "4v4+2", sets: 3 }], groups, new Map([["S04", "d1"]]));
    expect(items[0].actual?.bouts).toBe(2);
    expect(items[0].actual?.bout_minutes).toEqual([4, 4.5]);
  });
});
