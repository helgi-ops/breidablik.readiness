/** Foster strain vs the week rule (the coach's call, 2026-12-06): the week rule's heavy reps hold. */
import { describe, expect, it } from "vitest";
import { applyAdaptationRules, newAdaptationTrace } from "../adaptationRules";
import type { MdContext, PlayerStrengthSnapshot, SessionBlock } from "../types";

const snap = (over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: "2026-12-07", mdContext: "MD-5" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: 9162, isCongestedWeek: false,
  seasonPhase: "preseason", ...over,
});
const lift = (sets: number, weekRule: boolean): SessionBlock[] => [{ id: "c", titleEN: "C", titleIS: "C", type: "FRENCH_CONTRAST", exercises: [
  { exerciseId: "ex_hip_thrust", nameEN: "Hip thrust (barbell)", nameIS: "Mjaðmaspark", category: "COMPOUND_STRENGTH", dose: { sets, reps: "3", intensity: "80% 1RM", rest: "30s", ...(weekRule ? { weekRule: true } : {}) } },
] }];

describe("Foster strain HIGH", () => {
  it("never cuts the week rule's heavy reps, and says so (Óli, 2026-12-07)", () => {
    const blocks = lift(2, true);
    const audit = applyAdaptationRules(blocks, snap(), newAdaptationTrace(), 6);
    expect(blocks[0].exercises[0].dose.sets).toBe(2);
    const line = audit.find((a) => a.ruleId === "FOSTER_STRAIN_VOLUME_CUT")!;
    expect(line.actionEN).toBe("No cut: the main lift carries the week rule's heavy reps, which hold.");
    expect(line.actionIS).toBe("Engin skerðing: aðallyftan ber þungar endurtekningar vikureglunnar, sem haldast.");
  });
  it("without the week rule: a third off, and the line gives the real numbers", () => {
    const blocks = lift(3, false);
    const audit = applyAdaptationRules(blocks, snap(), newAdaptationTrace(), null);
    expect(blocks[0].exercises[0].dose.sets).toBe(2);
    const line = audit.find((a) => a.ruleId === "FOSTER_STRAIN_VOLUME_CUT")!;
    expect(line.actionEN).toBe("Main lift: 3 → 2 sets (intensity kept).");
    expect(line.actionIS).toBe("Aðallyftan: 3 → 2 sett (ákefð haldið).");
  });
});
