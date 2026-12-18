import { describe, expect, it } from "vitest";
import { buildSeasonRead, gradeDay, sessionPlayed } from "../planVsPlayed";
import type { DrillWeek, WeekDay, WeekDrill } from "../week";
import type { MeasuredStimulus } from "../stimulus";

const drill = (code: string, played: MeasuredStimulus | null, min: number | null, status: WeekDrill["status"] = "on"): WeekDrill =>
  ({ id: code, name: code, code, planned: null, played, min, status, pitchFix: null });
const day = (date: string, goal: WeekDay["goal"], drills: WeekDrill[], over: Partial<WeekDay> = {}): WeekDay => ({
  date, mdLabel: "MD-4", goal, goalSource: "md", match: false, judged: goal === "mechanical" || goal === "locomotive" || goal === "mixed",
  drills, counted: drills.length, on: 0, minCounted: 0, minOn: 0, line: { en: "", is: "" }, ...over,
});
const week = (days: WeekDay[]): DrillWeek => ({ weekStart: days[0].date, days, verdict: { en: "", is: "" }, facts: [], confidence: { en: "", is: "" } });

describe("planned against played", () => {
  it("the session's type = more than half of its counted minutes; otherwise split", () => {
    expect(sessionPlayed([drill("S12", "mechanical", 20), drill("P11", "mixed", 12, "missed")])?.played).toBe("mechanical");
    expect(sessionPlayed([drill("S12", "mechanical", 10), drill("P11", "mixed", 10, "missed")])?.played).toBe("split");
    // Warm-ups and light technical drills never count.
    expect(sessionPlayed([drill("W", "light", 30, "light"), drill("S12", "mechanical", 8)])).toMatchObject({ played: "mechanical", share: 8, total: 8 });
    // No minutes at all: counted by drills.
    expect(sessionPlayed([drill("A", "mixed", null, "missed"), drill("B", "mixed", null, "missed"), drill("C", "mechanical", null)])).toMatchObject({ played: "mixed", byMinutes: false });
    expect(sessionPlayed([drill("A", null, 10, "untyped")])).toBeNull();
  });

  it("one line per judged day, naming the drill that pulled it off plan", () => {
    const g = gradeDay(day("2026-12-09", "mechanical", [drill("S12", "mechanical", 8), drill("P11", "mixed", 20, "missed")]));
    expect(g).toMatchObject({ played: "mixed", asPlanned: false });
    expect(g?.line.en).toBe("MD-4 · Planned mechanical, played mixed (20 of 28 min); most of it: P11, 20 min.");
    expect(gradeDay(day("2026-12-10", "activation", [drill("S12", "mechanical", 8)]))).toBeNull();
    expect(gradeDay(day("2026-12-11", "mechanical", [drill("S12", "mechanical", 8)], { match: true, judged: false }))).toBeNull();
  });

  it("adds up the season by goal, MD day and month; unread days are counted, not guessed", () => {
    const r = buildSeasonRead([
      week([day("2026-11-03", "mechanical", [drill("S12", "mechanical", 20)]), day("2026-11-04", "locomotive", [drill("L11", "locomotive", 15)], { mdLabel: "MD-3" })]),
      week([day("2026-12-08", "mechanical", [drill("P11", "mixed", 20, "missed")]), day("2026-12-09", "mechanical", [])]),
    ]);
    expect(r.sessions).toHaveLength(3);
    expect(r.unread).toBe(1);
    expect(r.verdict.en).toBe("2 of 3 training sessions played as planned (mechanical days 1 of 2, locomotive days 1 of 1).");
    expect(r.byGoal[0]).toMatchObject({ key: "mechanical", sessions: 2, asPlanned: 1, played: { mechanical: 1, mixed: 1 } });
    expect(r.byMd.map((x) => x.key)).toEqual(["MD-4", "MD-3"]);
    expect(r.byMonth.map((x) => x.key)).toEqual(["2026-11", "2026-12"]);
    expect(r.facts[0].en).toBe("Mechanical days: 1 of 2 played as something else — most often mixed (1).");
    expect(r.sessions[0].date).toBe("2026-12-08");
  });

  it("nothing to read says why", () => {
    expect(buildSeasonRead([week([day("2026-12-09", "mechanical", [])])]).verdict.en).toBe("No session to read yet: 1 planned day had no drill with a type to read.");
  });
});
