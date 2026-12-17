import { describe, it, expect } from "vitest";
import {
  cardSpec, codeFor, drillPlayers, drillRow, findKeeperTwin, findSameDrill, periodBase, readPeriodName, setNames, setNumbers, specArea, specFromPeriodName,
  specKey, specLetter, specName, specProblem, type DrillSpec, type LibraryCard,
} from "../drillSpec";

const spec = (kind: DrillSpec["kind"], format: string, lengthM: number, widthM: number): DrillSpec => ({ kind, format, lengthM, widthM });
const card = (id: string, code: string | null, category: string, format: string, l: number, w: number): LibraryCard => ({ id, drill_code: code, drill_name: id, category, drill_format: format, field_length_m: l, field_width_m: w });

describe("period name → drill definition", () => {
  it("reads the coach's own names", () => {
    expect(specFromPeriodName("SSG 6v6 40x30 L1")).toEqual({ spec: spec("ssg", "6v6", 40, 30), code: null });
    expect(specFromPeriodName("P11 Possession 10v7+1 40x30 L1")).toEqual({ spec: spec("possession", "10v7+1", 40, 30), code: "P11" });
    expect(specFromPeriodName("S12 SSG 5V5 25X30 L1")).toEqual({ spec: spec("ssg", "5v5", 25, 30), code: "S12" });
    expect(specFromPeriodName("P08 9v9+3 38x38 L1")).toEqual({ spec: spec("possession", "9v9+3", 38, 38), code: "P08" });
    expect(specFromPeriodName("11v11 Full Pitch L1")).toEqual({ spec: { ...spec("ssg", "11v11", 105, 68), fullPitch: true }, code: null });
    expect(specFromPeriodName("11v11 60x66 3")?.spec).toEqual(spec("ssg", "11v11", 60, 66));
    expect(specFromPeriodName("SSG 5v5+GK 40x30")?.spec.format).toBe("5v5+GK");
  });
  it("makes nothing when a part is missing, unclear, or more is written", () => {
    for (const n of ["SSG 7v7", "SSG 6v6 1", "7v3 Rondo 2", "SSG 10v10+1 1", "Warm Up", "6v6 40x30", "9v9+3 38x38", "Build up 8v8 60x40", "SSG 6v6 40x30 finishing", "Session", "", "SSG 6v6 4x3"])
      expect(specFromPeriodName(n), n).toBeNull();
  });
  it("still prefills what it could read", () => {
    expect(readPeriodName("SSG 6v6 3")).toMatchObject({ kind: "ssg", format: "6v6", lengthM: null, widthM: null });
    expect(readPeriodName("6v6 40x30")).toMatchObject({ kind: null, format: "6v6", lengthM: 40, widthM: 30 });
    expect(periodBase("S14 SSG 6v6 L1")).toBe(periodBase("SSG 6v6 3"));
  });
});

describe("players, area and letter", () => {
  it("11v11 in a game is ten outfield players and a keeper a side", () => {
    expect(drillPlayers("ssg", "11v11")).toEqual({ teams: [10, 10], outfield: 20, floaters: 0, goalkeepers: 2 });
    expect(drillPlayers("possession", "11v11")).toMatchObject({ outfield: 22, goalkeepers: 0 });
    expect(specArea(spec("ssg", "11v11", 105, 68))).toBe(357);
  });
  it("gives the letter the pitch gives (Herzig 2026)", () => {
    expect(specLetter(spec("ssg", "6v6", 40, 25))).toBe("S");
    expect(specLetter(spec("ssg", "6v6", 40, 30))).toBe("M");
    expect(specLetter(spec("ssg", "11v11", 60, 66))).toBe("M");
    expect(specLetter(spec("ssg", "11v11", 105, 68))).toBe("L");
    expect(specLetter(spec("possession", "10v7+1", 40, 30))).toBe("P");
    expect(specLetter(spec("transition", "6v6", 40, 30))).toBe("T");
  });
  it("says what is wrong", () => {
    expect(specProblem(spec("ssg", "6v6", 40, 30))).toBeNull();
    expect(specProblem(spec("ssg", "six", 40, 30))?.en).toContain("6v6");
    expect(specProblem(spec("ssg", "6v6", 400, 30))?.en).toContain("pitch");
    expect(specProblem(spec("ssg", "2v2", 105, 68))?.en).toContain("per player");
  });
});

describe("finding the same drill", () => {
  const cards = [card("a", "S14", "ssg", "6v6", 25, 30), card("b", "P11", "possession", "10v7+1", 40, 30), card("c", "M24", "ssg", "10v10+GK", 60, 38), card("d", null, "ssg", "6v6", 25, 30)];
  it("either way round, 11v11 = 10v10+GK, coded first", () => {
    expect(findSameDrill(spec("ssg", "6V6", 30, 25), cards)?.id).toBe("a");
    expect(findSameDrill(spec("ssg", "11v11", 38, 60), cards)?.id).toBe("c");
    expect(findSameDrill(spec("possession", "7v10+1", 30, 40), cards)?.id).toBe("b");
  });
  it("not another kind, pitch or keepers", () => {
    expect(findSameDrill(spec("possession", "6v6", 25, 30), cards)).toBeNull();
    expect(findSameDrill(spec("ssg", "6v6", 40, 30), cards)).toBeNull();
    expect(findSameDrill(spec("ssg", "6v6+GK", 25, 30), cards)).toBeNull();
    expect(findKeeperTwin(spec("ssg", "6v6+GK", 25, 30), cards)?.id).toBe("a");
  });
  it("a card without a pitch is never a match", () => {
    expect(cardSpec({ ...cards[0], field_length_m: null })).toBeNull();
    expect(specKey(spec("ssg", "nonsense", 40, 30))).toBeNull();
  });
});

describe("codes, names and sets", () => {
  it("next free code, or the one written when it fits and is free", () => {
    const s = spec("ssg", "6v6", 40, 25);
    expect(codeFor(s, ["S13", "S14", "M25"])).toBe("S15");
    expect(codeFor(s, ["S13", "S14"], "S20")).toBe("S20");
    expect(codeFor(s, ["S13", "S14"], "S14")).toBe("S15");
    expect(codeFor(s, ["S13", "S14"], "L20")).toBe("S15");
  });
  it("names the sets so that they read back as the same drill", () => {
    const s = spec("ssg", "6v6", 40, 25);
    const names = setNames("S15", specName(s), 3);
    expect(names).toEqual(["S15 SSG 6v6 40x25 L1", "S15 SSG 6v6 40x25 L2", "S15 SSG 6v6 40x25 L3"]);
    for (const n of names) expect(specFromPeriodName(n)).toEqual({ spec: s, code: "S15" });
  });
  it("set numbers, also with one period without a number", () => {
    expect(setNumbers(["SSG 6v6 40x30 L1", "SSG 6v6 40x30 L2"])).toEqual([1, 2]);
    expect(setNumbers(["11v11 60x66", "11v11 60x66 1", "11v11 60x66 2"])).toEqual([1, 2, 3]);
    expect(setNumbers(["SSG 6v6", "SSG 6v6 L1"])).toEqual([null, 1]);
    expect(setNumbers(["SSG 6v6"])).toEqual([null]);
  });
  it("the row leaves the generated columns alone", () => {
    const r = drillRow(spec("ssg", "11v11", 60, 66), "M25", 5);
    expect(r).toMatchObject({ drill_code: "M25", category_code: "M", outfield_players: 20, goalkeepers: 2, neutrals: 0, reps: "5 sets", drill_name: "SSG 11v11 60x66" });
    expect(Object.keys(r)).not.toContain("field_area_m2");
    expect(Object.keys(r)).not.toContain("area_per_player_m2");
  });
});
