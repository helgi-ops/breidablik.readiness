import { describe, it, expect } from "vitest";
import { weekOf, weekPlanMd } from "../weekPlanMd";

// Breiðablik's week of Mon 14 Dec 2026: friendly Sat 12 (week before), next match Sat 19.
const WEEK = ["FORCE_LIGHT", "FORCE", "NEURAL_VELOCITY", "ACTIVATION", "ACTIVATION", "GAME", "OFF"];
const GAMES = ["2026-12-12", "2026-12-19"];

describe("weekOf", () => {
  it("Monday start and weekday index", () => {
    expect(weekOf("2026-12-14")).toEqual({ weekStart: "2026-12-14", idx: 0 });
    expect(weekOf("2026-12-20")).toEqual({ weekStart: "2026-12-14", idx: 6 });
  });
});

describe("weekPlanMd", () => {
  it("Monday after a Saturday match, next match Saturday: MD-5 as the week plan shows", () => {
    expect(weekPlanMd("2026-12-14", WEEK, GAMES)).toBe("MD-5");
  });

  it("the other training days follow the calendar distance to this week's match", () => {
    expect(weekPlanMd("2026-12-15", WEEK, GAMES)).toBe("MD-4");
    expect(weekPlanMd("2026-12-16", WEEK, GAMES)).toBe("MD-3");
    expect(weekPlanMd("2026-12-18", WEEK, GAMES)).toBe("MD-1");
  });

  it("GAME / OFF / nothing set → the engine decides", () => {
    expect(weekPlanMd("2026-12-19", WEEK, GAMES)).toBeNull();
    expect(weekPlanMd("2026-12-20", WEEK, GAMES)).toBeNull();
    expect(weekPlanMd("2026-12-14", null, GAMES)).toBeNull();
    expect(weekPlanMd("2026-12-14", ["FORCE"], GAMES)).toBeNull();
  });

  it("a week without a match → the engine (no-match week rule) decides", () => {
    expect(weekPlanMd("2026-12-14", WEEK, ["2026-12-12"])).toBeNull();
  });

  it("a label the strength engine has no day for (MD-6) → the engine decides", () => {
    expect(weekPlanMd("2026-12-14", WEEK, ["2026-12-20"])).toBeNull();
  });
});
