import { describe, it, expect } from "vitest";
import { teamWeekExposure, type ExposureDay, type MatchPer90 } from "../weekExposure";
import { exposureOrder, soFarRead, weekStarts } from "../weekExposureRead";

const rate: MatchPer90 = { hsr90: 800, ima90: 120, matches: 10 };
const day = (p: string, date: string, hsr: number, ima: number, match = false, mins: number | null = null): ExposureDay =>
  ({ player_id: p, date, hsr, hardIma: ima, isMatch: match, matchMinutes: mins });

describe("soFarRead", () => {
  // Mon + Tue + Wed done, match on Saturday 19 Dec.
  const days = [
    day("a", "2026-12-14", 100, 60), day("a", "2026-12-15", 100, 60), day("a", "2026-12-16", 50, 30), // 250 m = 0.31
    day("b", "2026-12-14", 300, 60), day("b", "2026-12-15", 200, 60), // 500 m = 0.63
    day("c", "2026-12-14", 50, 10), // one session: not read
  ];
  const team = teamWeekExposure("2026-12-14", days, new Map([["a", rate], ["b", rate], ["c", rate]]));
  const r = soFarRead(team, { through: "2026-12-16", today: "2026-12-16", nextMatch: "2026-12-19", hsr90: new Map([["a", 800], ["b", 800], ["c", 800]]) });

  it("holds everyone to half a match before the match is played (not the non-starter bar)", () => {
    // The engine alone would call b short too (no match minutes yet → 1.0 bar).
    expect(team.players.find((p) => p.player_id === "b")?.status).toBe("short_on_running");
    expect(r.under).toEqual(["a"]);
    expect(r.verdict.en).toBe("So far this week: 1 of 2 players under half a match of high-speed running — 3 days left before the match (Sat 19.12).");
    expect(r.daysLeft).toBe(3);
  });
  it("points to the MD-3/MD-2 day with the metres missing", () => {
    expect(r.facts.some((f) => /MD-3\/MD-2.*about 150 m more/.test(f.en))).toBe(true);
    expect(r.facts[0].en).toMatch(/^Training so far \(to Wed 16\.12\)/);
  });
  it("close to the match, says the metres and the top-up instead of MD-3/MD-2", () => {
    const late = soFarRead(team, { through: "2026-12-17", today: "2026-12-18", nextMatch: "2026-12-19", hsr90: new Map([["a", 800], ["b", 800]]) });
    expect(late.daysLeft).toBe(1);
    expect(late.facts.some((f) => /^About 150 m more.*top-up after the match/.test(f.en))).toBe(true);
  });
  it("says so when it is too early", () => {
    const early = teamWeekExposure("2026-12-14", [day("a", "2026-12-14", 100, 60)], new Map([["a", rate]]));
    expect(soFarRead(early, { through: "2026-12-14", today: "2026-12-14", nextMatch: null, hsr90: new Map() }).verdict.en).toMatch(/^Too early/);
  });
});

describe("exposureOrder and weekStarts", () => {
  it("puts players who did not play first, then the least running; not read last", () => {
    const days = [
      day("starter", "2026-10-12", 100, 60), day("starter", "2026-10-13", 100, 60), day("starter", "2026-10-17", 800, 120, true, 90),
      day("bench", "2026-10-12", 400, 60), day("bench", "2026-10-13", 400, 60),
      day("away", "2026-10-12", 50, 10),
    ];
    const team = teamWeekExposure("2026-10-12", days, new Map([["starter", rate], ["bench", rate], ["away", rate]]));
    expect(exposureOrder(team.players).map((p) => p.player_id)).toEqual(["bench", "starter", "away"]);
  });
  it("lists every week with drills or a week read, newest first", () => {
    expect(weekStarts([{ weekStart: "2026-12-08" }], [{ weekStart: "2026-12-15" } as never, { weekStart: "2026-12-08" } as never])).toEqual(["2026-12-15", "2026-12-08"]);
  });
});
