import { describe, it, expect } from "vitest";
import { cmjSquadCuts, cmjStrategy, goalOutcome, realChange, teFromPairs, typicalErrorPct, type CmjScore } from "../index";

describe("realChange", () => {
  it("jump height +10% is real; +2% is within noise (provisional TE 3.9%)", () => {
    expect(typicalErrorPct("cmj_jump_height").te).toBeCloseTo(3.9, 1);
    expect(realChange("cmj_jump_height", 40, 44).band).toBe("real_better");
    expect(realChange("cmj_jump_height", 40, 40.8).band).toBe("within_noise");
  });
  it("lower-is-better metrics read the right way round", () => {
    expect(realChange("sprint_10m", 1.80, 1.70).band).toBe("real_better");
    expect(realChange("sprint_10m", 1.70, 1.80).band).toBe("real_worse");
  });
  it("uses repeat pairs when there are enough", () => {
    const pairs: Array<[number, number]> = Array.from({ length: 12 }, (_, i) => [40, 40 + (i % 2 ? 0.4 : -0.4)]);
    const te = teFromPairs(pairs);
    expect(te).not.toBeNull();
    expect(typicalErrorPct("cmj_jump_height", pairs).source).toBe("repeat_pairs");
  });
});

describe("goalOutcome", () => {
  const base = { quality: "explosive" as const, startDate: "2026-12-14", today: "2027-02-10" };
  it("no retest yet → says so, and asks for one after 6 weeks", () => {
    const o = goalOutcome({ ...base, tests: [{ metric: "cmj_rsi_mod", date: "2026-12-02", value: 0.5 }] });
    expect(o.status).toBe("no_retest");
    expect(o.nextStep.en).toContain("retest");
  });
  it("RSImod +20% and DSI +12% after 7 weeks → achieved", () => {
    const o = goalOutcome({ ...base, tests: [
      { metric: "cmj_rsi_mod", date: "2026-12-02", value: 0.50 }, { metric: "cmj_rsi_mod", date: "2027-02-01", value: 0.60 },
      { metric: "dsi", date: "2026-12-04", value: 0.72 }, { metric: "dsi", date: "2027-02-01", value: 0.81 },
      { metric: "cmj_jump_height", date: "2026-12-02", value: 42 }, { metric: "cmj_jump_height", date: "2027-02-01", value: 43 },
    ] });
    expect(o.status).toBe("achieved");
    expect(o.weeks).toBe(7);
    expect(o.verdict.en).toContain("Goal worked");
  });
  it("retest after 2 weeks → too early", () => {
    const o = goalOutcome({ ...base, tests: [{ metric: "cmj_rsi_mod", date: "2026-12-02", value: 0.5 }, { metric: "cmj_rsi_mod", date: "2026-12-28", value: 0.6 }] });
    expect(o.status).toBe("too_early");
  });
  it("no baseline → asks for a test now", () => {
    expect(goalOutcome({ ...base, tests: [] }).status).toBe("no_baseline");
  });
});

describe("cmjStrategy", () => {
  const squad: CmjScore[] = Array.from({ length: 12 }, (_, i) => ({
    jumpHeightCm: 35 + i, timeToTakeoffMs: 700 + i * 20, eccentricMs: 400 + i * 10, concentricMs: 280, concentricImpulseNs: null, peakVelocity: null, rsiMod: null,
  }));
  const cuts = cmjSquadCuts(squad);
  it("high but slow → slow strategy, reactive focus", () => {
    const s = cmjStrategy({ jumpHeightCm: 46, timeToTakeoffMs: 930, eccentricMs: 520, concentricMs: 280, concentricImpulseNs: null, peakVelocity: null, rsiMod: null }, cuts);
    expect(s.type).toBe("slow_strategy");
    expect(s.trainingFocus.en).toContain("drop jumps");
  });
  it("quick but low → low output, strength focus", () => {
    const s = cmjStrategy({ jumpHeightCm: 35, timeToTakeoffMs: 690, eccentricMs: 380, concentricMs: 280, concentricImpulseNs: null, peakVelocity: null, rsiMod: null }, cuts);
    expect(s.type).toBe("low_output");
  });
  it("high and quick → efficient", () => {
    expect(cmjStrategy({ jumpHeightCm: 46, timeToTakeoffMs: 690, eccentricMs: 380, concentricMs: 280, concentricImpulseNs: null, peakVelocity: null, rsiMod: null }, cuts).type).toBe("efficient");
  });
});
