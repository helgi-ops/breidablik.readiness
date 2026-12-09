import { describe, it, expect } from "vitest";
import { deriveFitnessTest, isFitnessTestType, FITNESS_TEST_TYPES, FITNESS_TESTS, bellengerFactor, parseFitnessResult, formatFitnessResult, masRunEffort, MAS_RUN_TYPES } from "../fitnessTests";

describe("fitnessTests derivations", () => {
  it("6-min run → MAS = distance/6 in km/h", () => {
    // 1600 m / 6 = 266.7 m/min → ×0.06 = 16.0 km/h
    expect(deriveFitnessTest("mas_run_6min", 1600).masKmh).toBeCloseTo(16.0, 1);
    expect(deriveFitnessTest("mas_run_6min", 1600).vo2maxEst).toBeNull();
  });

  it("the 4-min run is offered again (MAS = distance/4)", () => {
    // 1015 m / 4 = 253.75 m/min → ×0.06 = 15.2 km/h
    expect(deriveFitnessTest("mas_run_4min", 1015).masKmh).toBeCloseTo(15.2, 1);
    expect(FITNESS_TESTS.mas_run_4min.legacy).toBeFalsy();
    expect(FITNESS_TESTS.mas_run_4min.label.en).toBe("4-min max run");
    expect(FITNESS_TEST_TYPES).toContain("mas_run_4min");
    expect(FITNESS_TEST_TYPES).toContain("mas_run_6min");
  });

  it("5-min run → MAS = distance/5 (Berthon 1997)", () => {
    // 1350 m / 5 = 270 m/min → 16.2 km/h
    expect(deriveFitnessTest("mas_run_5min", 1350).masKmh).toBe(16.2);
  });

  it("1000 m shuttle (10 × 100 m) → MAS ≈ average speed, flagged as an approximation", () => {
    // 1000 m in 3:30 = 210 s → 17.14 km/h
    expect(deriveFitnessTest("mas_tt_1000_shuttle", 210).masKmh).toBe(17.1);
    expect(FITNESS_TESTS.mas_tt_1000_shuttle.approx).toBe(true);
    expect(FITNESS_TESTS.mas_tt_1000_shuttle.unit).toBe("s");
  });

  it("straight time trials → Bellenger 2015: average speed × (0.766 + 0.117 × km)", () => {
    expect(bellengerFactor(1200)).toBeCloseTo(0.9064, 4);
    expect(bellengerFactor(1600)).toBeCloseTo(0.9532, 4);
    expect(bellengerFactor(2000)).toBeCloseTo(1.0, 4);
    // 1200 m in 4:20 → 16.62 km/h × 0.9064 = 15.06
    expect(deriveFitnessTest("mas_tt_1200", 260).masKmh).toBe(15.1);
    // 1600 m in 6:00 → 16.0 km/h × 0.9532 = 15.25
    expect(deriveFitnessTest("mas_tt_1600", 360).masKmh).toBeCloseTo(15.3, 1);
    // 2000 m in 7:30 → 16.0 km/h × 1.000
    expect(deriveFitnessTest("mas_tt_2000", 450).masKmh).toBe(16.0);
    expect(deriveFitnessTest("mas_tt_2000", 0).masKmh).toBeNull();
  });

  it("time trials are typed as min:sec or seconds, and shown as min:sec", () => {
    expect(parseFitnessResult("mas_tt_1000_shuttle", "3:30")).toBe(210);
    expect(parseFitnessResult("mas_tt_1000_shuttle", " 210 ")).toBe(210);
    expect(parseFitnessResult("mas_tt_2000", "7:05,5")).toBe(425.5);
    expect(parseFitnessResult("mas_tt_2000", "7:75")).toBeNull();
    expect(parseFitnessResult("mas_tt_2000", "abc")).toBeNull();
    expect(parseFitnessResult("mas_run_4min", "1015")).toBe(1015);
    expect(parseFitnessResult("msft_beep", "12,5")).toBe(12.5);
    expect(formatFitnessResult("mas_tt_1200", 260)).toBe("4:20");
    expect(formatFitnessResult("mas_tt_2000", 425.5)).toBe("7:06");
    expect(formatFitnessResult("mas_run_4min", 1015)).toBe("1015");
  });

  it("a MAS run gives a Critical Speed effort, except the shuttle (turns break the distance–time line)", () => {
    expect(masRunEffort("mas_run_4min", 1015)).toEqual({ durationMin: 4, distanceM: 1015 });
    expect(masRunEffort("mas_tt_2000", 450)).toEqual({ durationMin: 7.5, distanceM: 2000 });
    expect(masRunEffort("mas_tt_1000_shuttle", 210)).toBeNull();
    expect(masRunEffort("mas_tt_1200_shuttle", 270)).toBeNull();
    expect(masRunEffort("mas_tt_1400", 300)).toEqual({ durationMin: 5, distanceM: 1400 });
    expect(masRunEffort("yo_yo_ir1", 2000)).toBeNull();
    expect(MAS_RUN_TYPES).toEqual(["mas_run_4min", "mas_run_5min", "mas_run_6min", "mas_tt_1000_shuttle", "mas_tt_1200_shuttle", "mas_tt_1200", "mas_tt_1400", "mas_tt_1600", "mas_tt_2000"]);
  });

  it("Yo-Yo IR1 distance → VO₂max (Bangsbo), no MAS", () => {
    // 0.0084×2000 + 36.4 = 53.2
    const d = deriveFitnessTest("yo_yo_ir1", 2000);
    expect(d.vo2maxEst).toBeCloseTo(53.2, 1);
    expect(d.masKmh).toBeNull();
  });

  it("Yo-Yo IR2 uses its own regression", () => {
    // 0.0136×1000 + 45.3 = 58.9
    expect(deriveFitnessTest("yo_yo_ir2", 1000).vo2maxEst).toBeCloseTo(58.9, 1);
  });

  it("beep level → MAS from final running speed 8 + 0.5·(L−1)", () => {
    // level 12.5 → floor 12 → 8 + 0.5×11 = 13.5 km/h
    expect(deriveFitnessTest("msft_beep", 12.5).masKmh).toBeCloseTo(13.5, 1);
    expect(deriveFitnessTest("msft_beep", 12.5).vo2maxEst).toBeNull(); // needs age
  });

  it("VAMEVAL result IS MAS", () => {
    expect(deriveFitnessTest("mas_vameval", 16.5).masKmh).toBe(16.5);
  });

  it("30-15 IFT, line drill, 17s, sprint → no fabricated MAS/VO₂max", () => {
    for (const t of ["ift_30_15", "line_drill", "suicide_17s", "sprint_max", "sprint_10m", "sprint_30m", "cod_505_left", "cod_505_right"] as const) {
      expect(deriveFitnessTest(t, 20)).toEqual({ masKmh: null, vo2maxEst: null });
    }
  });

  it("unknown type or bad result → nulls, and the type guard works", () => {
    expect(isFitnessTestType("mas_run_4min")).toBe(true);
    expect(isFitnessTestType("nope")).toBe(false);
    expect(deriveFitnessTest("nope", 1000)).toEqual({ masKmh: null, vo2maxEst: null });
    expect(deriveFitnessTest("mas_run_4min", NaN)).toEqual({ masKmh: null, vo2maxEst: null });
  });

  it("every registered type has a unit and bilingual labels", () => {
    expect(FITNESS_TEST_TYPES.length).toBe(21);
    for (const t of FITNESS_TEST_TYPES) {
      const def = FITNESS_TESTS[t];
      expect(def.unit).toBeTruthy();
      expect(def.label.en && def.label.is).toBeTruthy();
      expect(def.resultLabel.en && def.resultLabel.is).toBeTruthy();
    }
  });

  it("sprints keep three decimals, 505 two (never rounded to whole seconds)", () => {
    expect(formatFitnessResult("sprint_10m", 1.734)).toBe("1.734");
    expect(formatFitnessResult("sprint_30m", 4.1)).toBe("4.100");
    expect(formatFitnessResult("cod_505_left", 2.3)).toBe("2.30");
  });

  it("505 left and right are one pair: left carries the pair, right is the secondary", () => {
    expect(FITNESS_TESTS.cod_505_left.pairedWith).toBe("cod_505_right");
    expect(FITNESS_TESTS.cod_505_right.pairSecondary).toBe(true);
    expect(FITNESS_TESTS.sprint_10m.pairedWith).toBeUndefined();
  });
});
