import { describe, expect, test } from "vitest";
import { parseDrillFormat, pitchCheckForDay, pitchDims, pitchLabel, suggestStimulusFromArea } from "../ssgPitch";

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
  test("10v10 at 320 m² lands on a full pitch's width (guide: 95 × 67)", () => {
    const d = pitchDims(20, 320)!;
    expect(d.length).toBe(95);
    expect(Math.abs(d.width - 67)).toBeLessThanOrEqual(1);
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
});

describe("parseDrillFormat", () => {
  test("reads the formats in the library", () => {
    expect(parseDrillFormat("5v5+GK")).toEqual({ perTeam: 5, outfield: 10, floaters: 0, gk: true });
    expect(parseDrillFormat(" 2v2+2")).toEqual({ perTeam: 2, outfield: 6, floaters: 2, gk: false });
    expect(parseDrillFormat("8v8 + 2 + GR")).toEqual({ perTeam: 8, outfield: 18, floaters: 2, gk: true });
    expect(parseDrillFormat("3v3v3+1")).toEqual({ perTeam: 3, outfield: 10, floaters: 1, gk: false });
    expect(parseDrillFormat("6v3")).toEqual({ perTeam: 6, outfield: 9, floaters: 0, gk: false });
    expect(parseDrillFormat("11 v 11")?.outfield).toBe(22);
    expect(parseDrillFormat("4v4 / 2v2+2")?.outfield).toBe(8);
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
    // Possession with keepers counts as a game on goals.
    expect(suggestStimulusFromArea({ category: "possession", areaPerPlayer: 170, format: "8v8+GK" })?.type).toBe("mixed");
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
