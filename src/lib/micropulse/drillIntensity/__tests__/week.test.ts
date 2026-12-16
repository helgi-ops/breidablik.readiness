import { describe, expect, it } from "vitest";
import { buildDrillWeeks, mondayOf, type WeekDayInput } from "../week";
import type { IntensityDrill } from "../index";

const read = (type: "mechanical" | "mixed" | "locomotive" | "light", hsrPct = 40) => ({ type, hsrPct, imaPct: 150, players: 10, missing: 0, matches: 5, why: null } as never);
const drill = (id: string, planned: string | null, runs: Array<[string, "mechanical" | "mixed" | "locomotive" | "light", number, number?]>, extra: Partial<IntensityDrill> = {}): IntensityDrill => ({
  id, name: `Drill ${id}`, code: id, category: "ssg", kind: "ssg", lengthM: null, widthM: null, areaPerPlayer: null, diagramUrl: null,
  runs: runs.map(([date, t, min, hsr]) => ({ date, min, players: 10, sets: 1, pm: {} as never, stimulus: read(t, hsr) })),
  lastDate: runs[0]?.[0] ?? "", minPerRun: null, players: null, avg: {} as never, plRange: null, peakAvg: null,
  planned: planned ? { type: planned as never, source: "library", why: null } : null, measured: null, stimulusRead: null, hitRate: null,
  // The drill's mean sits on plan: the week must read the pitch from the day's own run.
  pitchFix: null, ...extra,
});
const day = (date: string, goal: WeekDayInput["goal"], mdLabel: string | null = null, match = false): WeekDayInput => ({ date, mdLabel, goal, goalSource: goal ? "week_setup" : null, match });

describe("drill week", () => {
  it("Monday of a date", () => {
    expect(mondayOf("2026-12-09")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  });

  it("tells a drill that missed its type from a drill picked for another type, and adds the days of a goal up", () => {
    const weeks = buildDrillWeeks(
      [
        drill("M24", "mixed", [["2026-12-07", "mechanical", 22, 25], ["2026-12-08", "mixed", 20]], { lengthM: 60, widthM: 38, areaPerPlayer: 114, drillFormat: "10v10" }),
        drill("P01", "mixed", [["2026-12-07", "mixed", 19]]),
        drill("L11", "locomotive", [["2026-12-09", "locomotive", 28]]),
        drill("S12", "mechanical", [["2026-12-09", "mechanical", 10], ["2026-12-11", "mechanical", 10]]),
        drill("W01", null, [["2026-12-07", "light", 12]], { kind: "warmup" }),
        drill("T01", "technical", [["2026-12-07", "light", 8]], { category: "technical", kind: "other" }),
      ],
      [day("2026-12-07", "mixed", "MD-5"), day("2026-12-08", "mixed", "MD-4"), day("2026-12-09", "locomotive", "MD-3"), day("2026-12-11", "activation", "MD-1")],
    );
    expect(weeks).toHaveLength(1);
    const w = weeks[0];
    expect(w.weekStart).toBe("2026-12-07");
    expect(w.verdict.en).toBe("3 of 5 drills gave the type their day was planned for (locomotive day 1 of 2, mixed days 2 of 3).");
    const mon = w.days[0];
    expect(mon.line.en).toBe("MD-5 · mixed day: 1 of 2 drills gave it (19 of 41 min).");
    expect(mon.drills.map((x) => [x.code, x.status])).toEqual([["M24", "missed"], ["P01", "on"], ["T01", "light"]]);
    expect(mon.drills[0].pitchFix?.en).toMatch(/^To make it mixed: about 145 m² per player \(now 114\)/);
    const wed = w.days.find((d) => d.date === "2026-12-09")!;
    expect(wed.drills.find((x) => x.code === "S12")?.status).toBe("other_plan");
    expect(w.facts[0].en).toMatch(/^Meant to give the day's type and did not: M24/);
    expect(w.facts[1].en).toMatch(/^Picked for another type: S12 \(e\.g\. S12 is planned mechanical\)/);
    expect(w.facts[2].en).toBe("Shown, not judged: Fri 11.12 (activation, top-up, match or no goal).");
    const fri = w.days.find((d) => d.date === "2026-12-11")!;
    expect(fri.judged).toBe(false);
    expect(fri.drills[0].status).toBe("not_judged");
  });

  it("no goal set → asks for Week setup; singular wording", () => {
    const none = buildDrillWeeks([drill("M24", "mixed", [["2026-12-14", "mixed", 23]])], [day("2026-12-14", null)]);
    expect(none[0].verdict.en).toMatch(/set the days' goals in Week setup/);
    const one = buildDrillWeeks([drill("M24", "mixed", [["2026-12-14", "mixed", 23]])], [day("2026-12-14", "mixed")]);
    expect(one[0].verdict.is).toBe("1 af 1 drilli gaf gerðina sem dagurinn var skipulagður fyrir (blandaður dagur 1 af 1).");
  });
});
