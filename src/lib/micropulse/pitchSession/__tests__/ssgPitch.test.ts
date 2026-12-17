import { describe, expect, test } from "vitest";
import { parseDrillFormat, pitchCheckForDay, pitchDims, pitchDoubt, pitchLabel, PITCH_UNCONFIRMED_MARK, suggestStimulusFromArea } from "../ssgPitch";

describe("pitchDims", () => {
  test("matches the SSG guide's pitch table (~1.4 : 1)", () => {
    // [outfield players, m²/player, guide length, guide width]
    const guide: Array<[number, number, number, number]> = [
      [10, 190, 52, 37], // 5v5+GK
      [20, 260, 85, 61], // 10v10+GK
      [16, 100, 47, 34], // 8v8
      [6, 100, 29, 21], // 3v3
      [8, 75, 29, 21], // 4v4
      [16, 320, 85, 60], // 8v8+GK
      [18, 320, 90, 64], // 9v9+GK
    ];
    for (const [n, a, l, w] of guide) expect(pitchDims(n, a), `${n}@${a}`).toEqual({ length: l, width: w });
  });
  test("10v10 at 320 m² lands on the guide's 95 × 67 m", () => {
    expect(pitchDims(20, 320)).toEqual({ length: 95, width: 67 });
  });
  test("never bigger than a full pitch; nothing for bad input", () => {
    expect(pitchDims(22, 400)).toBeNull();
    expect(pitchDims(0, 200)).toBeNull();
    expect(pitchDims(10, 0)).toBeNull();
  });
  test("label in both languages", () => {
    expect(pitchLabel(10, 260, { gk: true })).toBe("10v10+GK on 85 × 61 m");
    expect(pitchLabel(10, 260, { gk: true, lang: "is" })).toBe("10v10+GK á 85 × 61 m");
    expect(pitchLabel(6, 115, { floaters: 3 })).toBe("6v6+3 on 49 × 35 m");
  });
  test("possession is drawn ~1.2 : 1 and matches the possession guide's table", () => {
    // [players on the pitch, m²/player, guide length, guide width]
    const guide: Array<[number, number, number, number]> = [
      [10, 115, 37, 31], // 4v4+2
      [10, 165, 44, 38],
      [12, 90, 36, 30], // 5v5+2
      [14, 60, 32, 26], // 6v6+2
      [18, 165, 60, 50], // 8v8+2
      [22, 115, 55, 46], // 10v10+2
    ];
    for (const [n, a, l, w] of guide) expect(pitchDims(n, a, 1.2), `${n}@${a}`).toEqual({ length: l, width: w });
    expect(pitchLabel(4, 115, { floaters: 2, possession: true })).toBe("4v4+2 on 37 × 31 m");
  });
});

describe("parseDrillFormat", () => {
  test("reads the formats in the library", () => {
    expect(parseDrillFormat("5v5+GK")).toEqual({ perTeam: 5, teams: [5, 5], outfield: 10, floaters: 0, line: 0, gk: true });
    expect(parseDrillFormat(" 2v2+2")).toEqual({ perTeam: 2, teams: [2, 2], outfield: 6, floaters: 2, line: 0, gk: false });
    expect(parseDrillFormat("8v8 + 2 + GR")).toEqual({ perTeam: 8, teams: [8, 8], outfield: 18, floaters: 2, line: 0, gk: true });
    expect(parseDrillFormat("3v3v3+1")).toEqual({ perTeam: 3, teams: [3, 3, 3], outfield: 10, floaters: 1, line: 0, gk: false });
    expect(parseDrillFormat("6v3")).toEqual({ perTeam: 6, teams: [6, 3], outfield: 9, floaters: 0, line: 0, gk: false });
    expect(parseDrillFormat("11 v 11")?.outfield).toBe(22);
    expect(parseDrillFormat("4v4 / 2v2+2")?.outfield).toBe(8);
  });
  test("players on the line (+4L) are not counted; floaters on the pitch are (the possession guide)", () => {
    expect(parseDrillFormat("4v4+4L")).toMatchObject({ outfield: 8, floaters: 0, line: 4 });
    expect(parseDrillFormat("7v7+3+4L")).toMatchObject({ outfield: 17, floaters: 3, line: 4 });
    expect(parseDrillFormat("7v7 + 3 + 4 L")).toMatchObject({ outfield: 17, line: 4 });
  });
  test("nothing for formats it can't read", () => {
    expect(parseDrillFormat("GR+3x7")).toBeNull();
    expect(parseDrillFormat("")).toBeNull();
    expect(parseDrillFormat(null)).toBeNull();
  });
});

describe("suggestStimulusFromArea", () => {
  test("the guide's table", () => {
    expect(suggestStimulusFromArea({ category: "ssg", areaPerPlayer: 60 })?.type).toBe("mechanical");
    expect(suggestStimulusFromArea({ category: "ssg", areaPerPlayer: 150 })?.type).toBe("mixed");
    expect(suggestStimulusFromArea({ category: "ssg", areaPerPlayer: 199 })?.type).toBe("mixed");
    expect(suggestStimulusFromArea({ category: "ssg", areaPerPlayer: 200 })?.type).toBe("locomotive");
    expect(suggestStimulusFromArea({ category: "possession", areaPerPlayer: 150 })?.type).toBe("mixed");
    expect(suggestStimulusFromArea({ category: "possession", areaPerPlayer: 170 })?.type).toBe("locomotive");
    expect(suggestStimulusFromArea({ category: "possession", areaPerPlayer: 80 })?.type).toBe("mixed"); // no format: not read as 2v2–4v4
    // Possession with keepers counts as a game on goals.
    expect(suggestStimulusFromArea({ category: "possession", areaPerPlayer: 170, format: "8v8+GK" })?.type).toBe("mixed");
  });
  test("possession has its own cut-offs (the possession guide)", () => {
    const p = (area: number, format: string) => suggestStimulusFromArea({ category: "possession", areaPerPlayer: area, format })?.type;
    expect(p(55, "9v9+2")).toBe("mechanical"); // under 60 m² (Asian-Clemente 2024)
    expect(p(90, "3v3+4L")).toBe("mechanical"); // 2v2–4v4 on 70–125 m²: high heart rate (Köklü 2016)
    expect(p(90, "8v8+2")).toBe("mixed"); // bigger game on 60–165 m²
    expect(p(65, "4v4")).toBe("mixed"); // small game under the 70 m² heart-rate band
    expect(p(170, "8v8+2")).toBe("locomotive");
    expect(p(170, "6v3")).toBe("technical"); // big overload: low load at any size (Nunes 2020)
    expect(p(80, "4v3")).toBe("mechanical"); // 4v3 is not a big overload
  });
  test("no suggestion without a pitch size or for other drills", () => {
    expect(suggestStimulusFromArea({ category: "ssg", areaPerPlayer: null })).toBeNull();
    expect(suggestStimulusFromArea({ category: "transition", areaPerPlayer: 300 })).toBeNull();
  });
  test("the reason names the m² in both languages", () => {
    const s = suggestStimulusFromArea({ category: "ssg", areaPerPlayer: 82.4 })!;
    expect(s.why.en).toMatch(/^82 m²\/player/);
    expect(s.why.is).toMatch(/^82 m²\/leikm/);
  });
});

describe("pitchCheckForDay", () => {
  const game = (name: string, area: number | null, category = "ssg") => ({ name, category, areaPerPlayer: area });
  test("only a high-speed day is checked", () => {
    expect(pitchCheckForDay({ sessionType: "mechanical", mdDay: "MD-4", drills: [game("A", 60)] })).toBeNull();
    expect(pitchCheckForDay({ sessionType: "locomotive", mdDay: "MD-3", drills: [] })).toBeNull();
    expect(pitchCheckForDay({ sessionType: null, mdDay: "MD-3", drills: [game("A", 60)] })?.tone).toBe("warn");
  });
  test("warns when no game is big enough and there is no running", () => {
    const c = pitchCheckForDay({ sessionType: "locomotive", mdDay: "MD-3", drills: [game("A", 120), game("B", null)] })!;
    expect(c.tone).toBe("warn");
    expect(c.facts[0].en).toMatch(/Biggest game: 120 m²/);
    expect(c.facts.some((f) => /1 game has no pitch size/.test(f.en))).toBe(true);
  });
  test("a big enough game passes, with a sprint note under ~300 m²", () => {
    const c = pitchCheckForDay({ sessionType: "locomotive", mdDay: "MD-3", drills: [game("10v10", 262)] })!;
    expect(c.tone).toBe("ok");
    expect(c.facts.some((f) => /sprints fall short/.test(f.en))).toBe(true);
    expect(c.facts.some((f) => /Manzi 2026/.test(f.en))).toBe(true);
    const big = pitchCheckForDay({ sessionType: "locomotive", mdDay: "MD-3", drills: [game("10v10", 340)] })!;
    expect(big.facts.some((f) => /sprints fall short/.test(f.en))).toBe(false);
  });
  test("possession counts from ~165 m²; running carries the day otherwise", () => {
    expect(pitchCheckForDay({ sessionType: "locomotive", mdDay: null, drills: [game("Rondo", 170, "possession")] })?.tone).toBe("ok");
    expect(pitchCheckForDay({ sessionType: "locomotive", mdDay: null, drills: [game("A", 120), { name: "Runs", category: "running", areaPerPlayer: null, isRunning: true }] })?.tone).toBe("info");
  });
});

describe("pitchDoubt", () => {
  test("reads the guide's own word in brackets", () => {
    expect(pitchDoubt("7v7+GK Mechanical (estimated)")).toBe("estimated");
    expect(pitchDoubt("10v10+GK High-speed running (MicroPulse SSG guide; Riboli 2020; estimated)")).toBe("estimated");
  });
  test("reads the mark in the description, and is quiet otherwise", () => {
    expect(pitchDoubt("8v8 42x40", `${PITCH_UNCONFIRMED_MARK}: read from the drill's name.`)).toBe("unconfirmed");
    expect(pitchDoubt("SSG 11v11 60x38", "Breiðablik's own 11v11 game")).toBeNull();
    expect(pitchDoubt("6v6 No goalkeepers (Rampinini 2007)", null)).toBeNull();
    expect(pitchDoubt(null, null)).toBeNull();
  });
});
