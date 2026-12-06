/** Acceleration from the team's 10 m test (2026-12-06): the test, not the GPS count, when half the team has one. */
import { describe, expect, it } from "vitest";
import {
  coachPriorityText,
  freshSprint10,
  goalPriority,
  priorityReads,
  priorityValues,
  prioritySnapshot,
  teamAccelSource,
  type PriorityPlayerRaw,
  type PriorityTeam,
} from "../priority";

const TODAY = "2026-12-08";
const raw = (id: string, s10: number | null, date = "2026-12-07"): PriorityPlayerRaw => ({
  playerId: id, position: "CB", gps: [], sprintTestKmh: null, jumps: [],
  sprint10: s10 == null ? [] : [{ date, s: s10 }],
});

describe("freshSprint10 / teamAccelSource", () => {
  it("newest test within 6 months, plausible times only", () => {
    expect(freshSprint10({ sprint10: [{ date: "2026-12-07", s: 1.78 }, { date: "2026-09-01", s: 1.7 }] }, TODAY)).toEqual({ date: "2026-12-07", s: 1.78 });
    expect(freshSprint10({ sprint10: [{ date: "2026-05-01", s: 1.7 }] }, TODAY)).toBeNull(); // older than 6 months
    expect(freshSprint10({ sprint10: [{ date: "2026-12-07", s: 0.9 }] }, TODAY)).toBeNull(); // not a 10 m time
  });
  it("the test when at least half the team and 4 players have one, else GPS", () => {
    const tested = (n: number, of: number) => Array.from({ length: of }, (_, i) => raw(`p${i}`, i < n ? 1.8 : null));
    expect(teamAccelSource(tested(5, 10), TODAY)).toBe("test10");
    expect(teamAccelSource(tested(4, 10), TODAY)).toBe("gps");
    expect(teamAccelSource(tested(3, 4), TODAY)).toBe("gps"); // fewer than 4
  });
});

describe("acceleration ranked on the 10 m time", () => {
  // 8 team-mates 1.70–2.05 s; "me" is the slowest at 2.10 s; GPS counts say nothing (no GPS rows).
  const players = [...Array.from({ length: 8 }, (_, i) => raw(`p${i}`, 1.7 + i * 0.05)), raw("me", 2.1)];
  const team: PriorityTeam = {
    sport: "football", metric: "band3", accel: "test10",
    players: players.map((p) => ({ playerId: p.playerId, position: p.position, values: { ...priorityValues(p, TODAY, "band3", "test10"), top_speed: { value: 34, unit: "km/h", source: "GPS", date: TODAY, sampleSize: 20 } } })),
  };
  // "me" fastest in top speed, slowest over 10 m.
  team.players.forEach((p, i) => { if (p.playerId !== "me") p.values.top_speed = { value: 30 + i * 0.3, unit: "km/h", source: "GPS", date: TODAY, sampleSize: 20 }; });

  it("lower time = better: the slowest 10 m is the clear weakness, and the words say test", () => {
    const reads = priorityReads(team, "me")!;
    const acc = reads.find((r) => r.quality === "acceleration")!;
    expect(acc.value).toBe(2.1);
    expect(acc.pctl).toBeLessThanOrEqual(30);
    expect(acc.confidence).not.toBe("low");
    const p = goalPriority(reads, "top_speed", "band3", "test10");
    expect(p.suggested).toBe("acceleration");
    expect(p.view!.facts[0].en).toBe("10 m sprint: 2.10 s, in the bottom third of players in your position.");
    expect(p.view!.facts[0].is).toBe("10 m sprettur: 2,10 s, í neðsta þriðjungi leikmanna í þinni stöðu.");
    expect(p.view!.details[0].en).toMatch(/^10 m sprint: your time on the team's test day \(2026-12-07\)/);
  });

  it("the stored snapshot keeps the source, and the coach's text reads it", () => {
    const reads = priorityReads(team, "me")!;
    const snap = prioritySnapshot(reads, "band3", "top_speed", null, "test10")!;
    expect(snap.accel).toBe("test10");
    const text = coachPriorityText(snap);
    expect(text.details.find((d) => d.en.startsWith("10 m sprint"))!.en).toMatch(/^10 m sprint: 2\.10 s/);
    expect(text.details.at(-1)!.en).toMatch(/Acceleration is the 10 m sprint from the team's test day/);
  });

  it("a GPS team never gets a 10 m value, and a test team never a GPS count", () => {
    const p = raw("x", 1.8);
    expect(priorityValues(p, TODAY, "band3", "gps").acceleration).toBeUndefined();
    expect(priorityValues({ ...p, sprint10: [] }, TODAY, "band3", "test10").acceleration).toBeUndefined();
  });
});
