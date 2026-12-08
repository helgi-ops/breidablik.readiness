import { describe, expect, it } from "vitest";
import { pctForZone, speedForPct, zoneDecidesIntensity, zoneForWrittenPct, ZONE_PCT_EQUATIONS } from "../zoneToPct";

describe("pctForZone: the % a speed zone stands for in the lift's own line", () => {
  it("trap-bar deadlift (Gantois 2023)", () => {
    expect(pctForZone("ex_trap_bar_dl", { min: 0.55, max: 0.8 })).toEqual({ lo: 65, hi: 80, ref: "Gantois 2023" });
    expect(pctForZone("ex_trap_bar_dl", { min: 0.8, max: 0.9 })).toMatchObject({ lo: 55, hi: 65 });
    expect(pctForZone("ex_trap_bar_dl", { min: 0.8, max: null })).toMatchObject({ lo: null, hi: 65 });
  });
  it("back squat (Sánchez-Medina 2017)", () => {
    expect(pctForZone("ex_back_squat", { min: 0.8, max: 0.9 })).toEqual({ lo: 65, hi: 70, ref: "Sánchez-Medina 2017" });
    expect(pctForZone("ex_back_squat", { min: 0.55, max: 0.65 })).toMatchObject({ lo: 80, hi: 85 });
  });
  it("front squat takes the back-squat line (Spitz 2019)", () => {
    expect(pctForZone("ex_front_squat", { min: 0.8, max: 0.9 })).toMatchObject({ lo: 65, hi: 70 });
    expect(pctForZone("ex_front_squat", { min: 0.55, max: 0.65 })!.ref).toContain("Spitz 2019");
  });
  it("Bulgarian split squat (Liao 2023) matches the day rule's 70–80%", () => {
    expect(pctForZone("ex_bulgarian_ss", { min: 0.41, max: 0.5 })).toMatchObject({ lo: 70, hi: 80 });
  });
  it("no line for the lift, or a zone outside the loads measured → null", () => {
    expect(pctForZone("ex_ssb_squat", { min: 0.8, max: 0.9 })).toBeNull();
    expect(pctForZone("ex_trap_bar_dl", { min: 1.3, max: 1.5 })).toBeNull();
  });
});

describe("zoneDecidesIntensity: the zone wins over a % that does not fit", () => {
  it("explosive trap bar: plan 80–85% against 0.80–0.90 m/s → ≈ 55–65%", () => {
    const c = zoneDecidesIntensity("ex_trap_bar_dl", "80–85% 1RM · 0.80–0.90 m/s", { min: 0.8, max: 0.9 })!;
    expect(c.intensity).toBe("≈ 55–65% 1RM · 0.80–0.90 m/s");
    expect(c.from).toBe("80–85% 1RM");
    expect(c.ref).toBe("Gantois 2023");
  });
  it("the team's trap bar on MD-4: 85% against 0.55–0.80 m/s → the zone is written in with its %", () => {
    const c = zoneDecidesIntensity("ex_trap_bar_dl", "85% 1RM / RPE 8", { min: 0.55, max: 0.8 })!;
    expect(c.intensity).toBe("0.55–0.8 m/s (≈ 65–80% 1RM) / RPE 8");
  });
  it("an open zone gives an upper end only", () => {
    expect(zoneDecidesIntensity("ex_trap_bar_dl", "80% 1RM", { min: 0.8, max: null })!.intensity).toBe("≥ 0.8 m/s (≤ 65% 1RM)");
  });
  it("a % that already fits is left alone", () => {
    expect(zoneDecidesIntensity("ex_back_squat", "80–85% 1RM · 0.55–0.65 m/s", { min: 0.55, max: 0.65 })).toBeNull();
    expect(zoneDecidesIntensity("ex_trap_bar_dl", "70% 1RM", { min: 0.55, max: 0.8 })).toBeNull();
  });
  it("no %, no zone or no line → null", () => {
    expect(zoneDecidesIntensity("ex_bulgarian_ss", "RPE 8", { min: 0.41, max: 0.5 })).toBeNull();
    expect(zoneDecidesIntensity("ex_trap_bar_dl", "85% 1RM", null)).toBeNull();
    expect(zoneDecidesIntensity("ex_ssb_squat", "75% 1RM / RPE 8", { min: 0.55, max: 0.8 })).toBeNull();
    // Front squat now has a line: 80–85% does not fit 0.80–0.90 m/s.
    expect(zoneDecidesIntensity("ex_front_squat", "80–85% 1RM · 0.8–0.9 m/s", { min: 0.8, max: 0.9 })!.intensity).toBe("≈ 65–70% 1RM · 0.8–0.9 m/s");
  });
});

describe("written % → speed zone (2026-12-08)", () => {
  it("reads the lift's equation backwards: 80% trap bar ≈ 0.565 m/s, and back again", () => {
    const v = speedForPct("ex_trap_bar_dl", 80)!;
    expect(v).toBeCloseTo((118.79 - 80) / 68.648, 3);
    expect(ZONE_PCT_EQUATIONS.ex_trap_bar_dl.pct(v)).toBeCloseTo(80, 0);
    expect(speedForPct("ex_bulgarian_ss", 75)).toBeCloseTo((127.6 - 75) / 115.1, 3);
  });

  it("outside the loads the study measured, or a lift with no equation → no speed", () => {
    expect(speedForPct("ex_trap_bar_dl", 20)).toBeNull();
    expect(speedForPct("ex_bb_bench_press", 80)).toBeNull();
    expect(zoneForWrittenPct("ex_bb_bench_press", "80% 1RM")).toBeNull();
    expect(zoneForWrittenPct("ex_trap_bar_dl", "20% 1RM")).toBeNull();
  });

  it("a single % is that % ± 2.5; a range is the range; the heavier end is the slower speed", () => {
    const one = zoneForWrittenPct("ex_trap_bar_dl", "80% 1RM · brace hard")!;
    expect(one.pctText).toBe("80%");
    expect(one.ref).toBe("Gantois 2023");
    expect(one.zone.min).toBeCloseTo((118.79 - 82.5) / 68.648, 2);
    expect(one.zone.max!).toBeCloseTo((118.79 - 77.5) / 68.648, 2);
    const range = zoneForWrittenPct("ex_bulgarian_ss", "70–80% 1RM")!;
    expect(range.pctText).toBe("70–80%");
    expect(range.zone).toEqual({ min: 0.41, max: 0.5 });
  });

  it("only a % of max counts: never a velocity loss, a % MVC or an RPE", () => {
    expect(zoneForWrittenPct("ex_trap_bar_dl", "VL 15% · RPE 7")).toBeNull();
    expect(zoneForWrittenPct("ex_trap_bar_dl", "80% MVC")).toBeNull();
    expect(zoneForWrittenPct("ex_trap_bar_dl", "RPE 8")).toBeNull();
    expect(zoneForWrittenPct("ex_trap_bar_dl", null)).toBeNull();
  });
});
