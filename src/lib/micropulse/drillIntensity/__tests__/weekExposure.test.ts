import { describe, it, expect } from "vitest";
import { playerWeekExposure, teamWeekExposure, type ExposureDay, type MatchPer90 } from "../weekExposure";

const rate: MatchPer90 = { hsr90: 800, ima90: 120, matches: 10 };
const day = (p: string, date: string, hsr: number, ima: number, match = false, mins: number | null = null): ExposureDay =>
  ({ player_id: p, date, hsr, hardIma: ima, isMatch: match, matchMinutes: mins });

describe("playerWeekExposure", () => {
  it("reads training in match-equivalents and keeps the match apart", () => {
    const days = [day("a", "2026-10-12", 100, 60), day("a", "2026-10-13", 150, 90), day("a", "2026-10-15", 50, 30), day("a", "2026-10-17", 800, 120, true, 90)];
    const r = playerWeekExposure(days, rate, "a");
    expect(r.run.training).toBe(0.38);
    expect(r.move.training).toBe(1.5);
    expect(r.run.match).toBe(1);
    expect(r.status).toBe("short_on_running");
    expect(r.missingHsrM).toBe(100);
  });
  it("a player who did not play the match needs a full match of running in training", () => {
    const days = [day("b", "2026-10-12", 300, 60), day("b", "2026-10-13", 300, 60)];
    const r = playerWeekExposure(days, rate, "b");
    expect(r.run.training).toBe(0.75);
    expect(r.status).toBe("short_on_running");
  });
  it("too few sessions or no match history → not judged", () => {
    expect(playerWeekExposure([day("c", "2026-10-12", 50, 10)], rate, "c").status).toBe("not_judged");
    expect(playerWeekExposure([day("c", "2026-10-12", 50, 10), day("c", "2026-10-13", 50, 10)], { ...rate, matches: 1 }, "c").status).toBe("not_judged");
  });
});

describe("teamWeekExposure", () => {
  it("names the running gap when movement is covered", () => {
    const days: ExposureDay[] = [];
    for (const p of ["a", "b", "c", "d"]) days.push(day(p, "2026-10-12", 100, 120), day(p, "2026-10-13", 100, 120), day(p, "2026-10-17", 800, 120, true, 90));
    const rates = new Map(["a", "b", "c", "d"].map((p) => [p, rate]));
    const t = teamWeekExposure("2026-10-12", days, rates);
    expect(t.shortCount).toBe(4);
    expect(t.verdict.en).toContain("short on running");
    expect(t.facts.some((f) => f.en.includes("running is the gap"))).toBe(true);
    expect(t.counterfactual?.en).toContain("m more high-speed running");
  });
});
