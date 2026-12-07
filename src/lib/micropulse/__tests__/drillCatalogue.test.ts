import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOGUE_EVIDENCE_KEYS,
  DEFAULT_EVIDENCE,
  actualAreaPerPlayer,
  sanitizeActualSpec,
  setsSummary,
  areaPerPlayer,
  codeFitsCategory,
  deriveCategoryCode,
  nextFreeCode,
  parseNamedSet,
  parsePeriodCode,
  periodBoutNo,
  playersFromFormat,
  sizeClass,
} from "../drillCatalogue";
import { REGISTRIES, findRefByKey, refsForKeys } from "../references/byKey";
import { findRefByShort } from "../references/ruleRefs";

const ROOT = join(__dirname, "../../../..");
const REFS_DOC = readFileSync(join(ROOT, "docs/heimildir-aefingakerfis.md"), "utf8");

describe("size class (Herzig 2026)", () => {
  it("is small under 100, medium 100–200, large over 200 m² per player", () => {
    expect(sizeClass(99.9)).toBe("S");
    expect(sizeClass(100)).toBe("M");
    expect(sizeClass(200)).toBe("M");
    expect(sizeClass(200.1)).toBe("L");
    expect(sizeClass(null)).toBeNull();
    expect(sizeClass(0)).toBeNull();
  });

  it("sets the code for games on goals and fixes the rest by category", () => {
    expect(deriveCategoryCode("ssg", 94)).toBe("S");
    expect(deriveCategoryCode("ssg", 150)).toBe("M");
    expect(deriveCategoryCode("ssg", 260)).toBe("L");
    expect(deriveCategoryCode("ssg", null)).toBeNull();
    expect(deriveCategoryCode("possession", 60)).toBe("P");
    expect(deriveCategoryCode("transition", null)).toBe("T");
    expect(deriveCategoryCode("finishing", null)).toBe("F");
    expect(deriveCategoryCode("running", null)).toBe("H");
    expect(deriveCategoryCode("warmup", null)).toBe("W");
    expect(deriveCategoryCode("other", null)).toBeNull();
  });
});

describe("area per player", () => {
  it("counts outfield players and neutrals, never keepers", () => {
    // 4v4+2 on 30×25: 750 m² ÷ 10 = 75.
    expect(areaPerPlayer(30, 25, 8, 2)).toBe(75);
    expect(areaPerPlayer(30, 25, 8, null)).toBeCloseTo(93.75);
    expect(areaPerPlayer(30, 25, null, 2)).toBeNull();
    expect(areaPerPlayer(null, 25, 8, 2)).toBeNull();
  });

  it("reads the players from the drill format", () => {
    expect(playersFromFormat("4v4+2", "ssg")).toEqual({ outfield: 8, neutrals: 2, goalkeepers: null });
    expect(playersFromFormat("10v10+GK", "ssg")).toEqual({ outfield: 20, neutrals: 0, goalkeepers: 2 });
    expect(playersFromFormat("6v3", "possession")).toEqual({ outfield: 9, neutrals: 0, goalkeepers: 0 });
    expect(playersFromFormat("3v3+4L", "possession")).toEqual({ outfield: 6, neutrals: 0, goalkeepers: 0 });
    expect(playersFromFormat("rondo", "possession")).toBeNull();
  });
});

describe("drill codes", () => {
  it("reads the code and bout from a period name", () => {
    expect(parsePeriodCode("S04 4v4+2 30x25 L2")).toEqual({ code: "S04", bout: 2 });
    expect(parsePeriodCode("S04 4v4+2 30x25")).toEqual({ code: "S04", bout: null });
    expect(parsePeriodCode("L02 10v10 105x65 L1")).toEqual({ code: "L02", bout: 1 });
    expect(parsePeriodCode("R107 5v2")).toEqual({ code: "R107", bout: null });
    expect(parsePeriodCode("s04 4v4 l3")).toEqual({ code: "S04", bout: 3 });
  });

  it("is not fooled by names that only look like codes", () => {
    expect(parsePeriodCode("period 1")).toBeNull();
    expect(parsePeriodCode("quarter 5")).toBeNull();
    expect(parsePeriodCode("U19 game")).toBeNull();
    expect(parsePeriodCode("S4 4v4")).toBeNull();
    expect(parsePeriodCode("S0412 4v4")).toBeNull();
    expect(parsePeriodCode("autocreatedperiod")).toBeNull();
    expect(parsePeriodCode("")).toBeNull();
  });

  it("suggests the next free number for a letter", () => {
    expect(nextFreeCode([], "S")).toBe("S01");
    expect(nextFreeCode(["S01", "S04", "M07", null, "bad"], "S")).toBe("S05");
    expect(nextFreeCode(["S99"], "S")).toBe("S100");
  });

  it("needs the code's letter to match the category", () => {
    expect(codeFitsCategory("S04", "S")).toBe(true);
    expect(codeFitsCategory("S04", "M")).toBe(false);
    expect(codeFitsCategory("S4", "S")).toBe(false);
    expect(codeFitsCategory(null, "S")).toBe(true);
  });
});

describe("drill evidence", () => {
  it("every catalogue key resolves and is listed in full in the references doc", () => {
    for (const k of CATALOGUE_EVIDENCE_KEYS) {
      const r = findRefByKey(k);
      expect(r, k).not.toBeNull();
      expect(REFS_DOC.includes(r!.cite), k).toBe(true);
    }
  });

  it("defaults come from the catalogue list, and rondos, passing and finishing get none", () => {
    const all = new Set<string>(CATALOGUE_EVIDENCE_KEYS);
    for (const keys of Object.values(DEFAULT_EVIDENCE)) for (const k of keys ?? []) expect(all.has(k), k).toBe(true);
    expect(DEFAULT_EVIDENCE.R).toBeUndefined();
    expect(DEFAULT_EVIDENCE.D).toBeUndefined();
    expect(DEFAULT_EVIDENCE.F).toBeUndefined();
  });

  it("finds every registry reference by key, and catalogue keys by their short too", () => {
    for (const reg of REGISTRIES) {
      for (const r of Object.values(reg)) expect(findRefByKey(r.key)?.key, r.key).toBe(r.key);
    }
    for (const k of CATALOGUE_EVIDENCE_KEYS) expect(findRefByShort(findRefByKey(k)!.short)?.key, k).toBe(k);
    expect(refsForKeys(["riboli2020", "nope", "herzig2026"]).map((r) => r.key)).toEqual(["riboli2020", "herzig2026"]);
  });
});

describe("ran differently (actual_spec)", () => {
  it("keeps only valid values that were set", () => {
    expect(sanitizeActualSpec({ field_length_m: "35", field_width_m: 25, outfield_players: 8, neutrals: "", surface: "grass", note: "  wind  " }))
      .toEqual({ field_length_m: 35, field_width_m: 25, outfield_players: 8, surface: "grass", note: "wind" });
    expect(sanitizeActualSpec({ outfield_players: 8.5, goalkeepers: 3, surface: "sand" })).toBeNull();
    expect(sanitizeActualSpec(null)).toBeNull();
  });

  it("area per player as run fills the rest from the drill", () => {
    const drill = { field_length_m: 30, field_width_m: 25, outfield_players: 8, neutrals: 2, total_players: 10 };
    expect(actualAreaPerPlayer({ field_length_m: 35 }, drill)).toBe(87.5);
    expect(actualAreaPerPlayer({ outfield_players: 10 }, drill)).toBe(75); // 750 ÷ 10, neutrals as run not given → 0
    expect(actualAreaPerPlayer(null, drill)).toBeNull();
  });
});


describe("sets as run (setsSummary)", () => {
  const drill = { duration_min: 4, rest_between_reps_s: 120 };
  const read = { matched_by: "code", bouts: 4, bout_minutes: [4.2, 3.9, 4.0, 4.0], duration_min: 16.1 };

  it("reads sets and set length from the periods, rest from the definition", () => {
    const s = setsSummary(read, null, drill, 4)!;
    expect(s).toMatchObject({ sets: 4, setMinutes: 4, perSet: [4.2, 3.9, 4, 4], restS: 120, restFrom: "definition", plannedSets: 4, plannedSetMinutes: 4, source: "periods", setsDiffer: false });
  });

  it("flags fewer sets than planned", () => {
    const s = setsSummary({ ...read, bouts: 3, bout_minutes: [4, 4, 4] }, null, drill, 4)!;
    expect(s.sets).toBe(3);
    expect(s.setsDiffer).toBe(true);
  });

  it("lets the coach's correction win over what was read", () => {
    const s = setsSummary(read, { sets: 5, set_minutes: 3.5, rest_between_sets_s: 90 }, drill, 4)!;
    expect(s).toMatchObject({ sets: 5, setMinutes: 3.5, perSet: [], restS: 90, restFrom: "coach", source: "coach", setsDiffer: true });
  });

  it("splits the total time on an older actual without per-set lengths", () => {
    const s = setsSummary({ matched_by: "code", bouts: 4, duration_min: 16 }, null, drill, 4)!;
    expect(s.setMinutes).toBe(4);
    expect(s.perSet).toEqual([]);
  });

  it("stays silent for one unsplit period unless the coach enters sets", () => {
    expect(setsSummary({ matched_by: "name", duration_min: 12 }, null, drill, 3)).toBeNull();
    expect(setsSummary(null, null, drill, 3)).toBeNull();
    expect(setsSummary({ matched_by: "name", duration_min: 12 }, { sets: 3, set_minutes: 4 }, drill, 3)!.source).toBe("coach");
  });

  it("sanitizes the set fields", () => {
    expect(sanitizeActualSpec({ sets: "4", set_minutes: "3.5", rest_between_sets_s: "90" })).toEqual({ sets: 4, set_minutes: 3.5, rest_between_sets_s: 90 });
    expect(sanitizeActualSpec({ sets: 0, set_minutes: 0.2, rest_between_sets_s: 2000 })).toBeNull();
    expect(sanitizeActualSpec({ sets: 2.5 })).toBeNull();
  });
});

describe("parseNamedSet / periodBoutNo", () => {
  it("reads the drill name plus a set number", () => {
    expect(parseNamedSet("SSG 11v11 3")).toEqual({ base: "SSG 11v11", set: 3 });
    expect(parseNamedSet("Build-up center 12")).toEqual({ base: "Build-up center", set: 12 });
  });
  it("is not a set: no trailing number, no letter in the base, 0, or three digits", () => {
    expect(parseNamedSet("SSG 11v11")).toBeNull();
    expect(parseNamedSet("4v4")).toBeNull();
    expect(parseNamedSet("10 2")).toBeNull();
    expect(parseNamedSet("Rondo 0")).toBeNull();
    expect(parseNamedSet("Run 400")).toBeNull();
    expect(parseNamedSet("3 Short,  1 long game")).toBeNull();
  });
  it("periodBoutNo: a code bout first, then a named set", () => {
    expect(periodBoutNo("S04 4v4+2 L2")).toBe(2);
    expect(periodBoutNo("SSG 11v11 5")).toBe(5);
    expect(periodBoutNo("Warm Up")).toBeNull();
  });
  it("setsSummary reads named sets like coded ones", () => {
    const s = setsSummary({ matched_by: "name", bouts: 3, bout_minutes: [6, 6, 6], duration_min: 18 }, null, null, 3);
    expect(s).not.toBeNull();
  });
});
