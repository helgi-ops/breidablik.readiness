import { describe, it, expect } from "vitest";
import { normalizeCatapultPeriodStats } from "../normalize";

/** Five OpenField periods all called "SSG 10v10" (sets of one drill) must stay five drills, not one summed row. */
function row(athlete: string, name: string, periodId: string | null, start: number, mins = 4) {
  return {
    athlete_id: athlete,
    period_name: name,
    ...(periodId ? { period_id: periodId } : {}),
    start_time: start,
    end_time: start + mins * 60,
    total_player_load: 40,
    total_distance: 400,
  };
}

describe("normalizeCatapultPeriodStats — repeated period names", () => {
  it("numbers same-name sets in start-time order (by period_id)", () => {
    const payload = [
      row("a", "SSG 10v10", "p3", 3000), row("a", "SSG 10v10", "p1", 1000), row("a", "SSG 10v10", "p2", 2000),
      row("b", "SSG 10v10", "p1", 1000), row("a", "Warm Up", "w", 100),
    ];
    const out = normalizeCatapultPeriodStats({ payload });
    const names = out.filter((r) => r.athleteKey === "a").map((r) => r.periodName).sort();
    expect(names).toEqual(["SSG 10v10 1", "SSG 10v10 2", "SSG 10v10 3", "Warm Up"]);
    expect(out.find((r) => r.athleteKey === "b")!.periodName).toBe("SSG 10v10 1");
  });

  it("falls back to start_time when period_id is absent", () => {
    const out = normalizeCatapultPeriodStats({ payload: [row("a", "Rondo", null, 2000), row("a", "Rondo", null, 1000)] });
    expect(out.map((r) => r.periodName).sort()).toEqual(["Rondo 1", "Rondo 2"]);
  });

  it("leaves a name that occurs once untouched", () => {
    const out = normalizeCatapultPeriodStats({ payload: [row("a", "Passing Drill", "x", 1000), row("b", "Passing Drill", "x", 1000)] });
    expect(out.map((r) => r.periodName)).toEqual(["Passing Drill", "Passing Drill"]);
  });
});
