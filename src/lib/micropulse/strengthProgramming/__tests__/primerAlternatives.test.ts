/**
 * The primer's other options (the coach's call, 2026-12-08): DB snatch, jump shrug and IMTP in the Yuri's place, as a
 * swap on the phone (with a primer dose, not the lift's own) and as "or" on the gym TV. The main lift's options on the
 * TV are the phone's own (team-list bound).
 */
import { describe, expect, it } from "vitest";
import { buildStrengthSession } from "..";
import { YURI_ID, primerAlternativeDose } from "../yuriPrimer";
import { itemDose, safeAlternativesFor, strengthSessionToTodayStructure, withAlternativeDose } from "../toTodayStructure";
import { displayBlocks } from "../goalDisplay";
import type { PaletteSlots } from "../palette";
import type { MdContext, PlayerStrengthSnapshot, StrengthSession } from "../types";

// The team list has IMTP but not the DB snatch or the jump shrug: the primer options need no list entry.
const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: [YURI_ID, "ex_box_jump", "ex_depth_jump"],
  bilateral_strength: ["ex_hip_thrust", "ex_back_squat", "ex_trap_bar_dl"],
  unilateral_strength: ["ex_bulgarian_ss"],
};

const snap = (over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: "2026-11-17", mdContext: "MD-3" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  teamPalette: PALETTE, seasonPhase: "inseason", ...over,
});
const yuriOf = (s: StrengthSession) => s.blocks.flatMap((b) => b.exercises).find((e) => e.exerciseId === YURI_ID)!;

describe("primer options", () => {
  it("doses: the Yuri's sets and small rep count, light; IMTP a 3 s pull at full effort", () => {
    const y = { sets: 2, reps: "3 each leg", rest: "30s" };
    expect(primerAlternativeDose("ex_db_snatch", y)).toEqual({ sets: 2, reps: "3 each side", intensity: "Light, fast", rest: "30s" });
    expect(primerAlternativeDose("ex_jump_shrug", y)).toEqual({ sets: 2, reps: "3", intensity: "30% 1RM (deadlift), fast", rest: "30s" });
    expect(primerAlternativeDose("ex_imtp_iso", y)).toEqual({ sets: 2, reps: "3s × 1", intensity: "100% MVC", rest: "90s" });
    // An acceleration goal's 3 × 4 carries over; a rest of "—" reads as 30 s.
    expect(primerAlternativeDose("ex_jump_shrug", { sets: 3, reps: "4 each leg", rest: "—" })).toMatchObject({ sets: 3, reps: "4", rest: "30s" });
    expect(primerAlternativeDose("ex_back_squat", y)).toBeNull();
  });

  it("the phone: the Yuri item offers the three, each with its primer dose, outside the team list", () => {
    const s = buildStrengthSession(snap())!;
    const card = strengthSessionToTodayStructure(s, "EN").flatMap((b) => b.items).find((i) => i.exerciseId === YURI_ID)!;
    expect(card.alternatives?.map((a) => a.id)).toEqual(["ex_db_snatch", "ex_jump_shrug", "ex_imtp_iso"]);
    const y = yuriOf(s).dose;
    expect(card.alternatives?.[0].dose).toEqual({ sets: y.sets, reps: "3 each side", rest: y.rest, method: "Light, fast" });
  });

  it("a safety rule still takes an option out", () => {
    const s = { ...buildStrengthSession(snap())!, blockedExerciseIds: ["ex_db_snatch"] };
    expect(safeAlternativesFor(s, yuriOf(s)).map((a) => a.id)).toEqual(["ex_jump_shrug", "ex_imtp_iso"]);
  });

  it("other lifts keep the team-list binding and carry no dose of their own", () => {
    const s = buildStrengthSession(snap())!;
    for (const ex of s.blocks.flatMap((b) => b.exercises).filter((e) => e.exerciseId !== YURI_ID)) {
      for (const a of safeAlternativesFor(s, ex)) {
        expect(Object.values(PALETTE).flat()).toContain(a.id);
        expect(a.dose).toBeUndefined();
      }
    }
  });

  it("the swap writes the option's dose, and swapping back restores the item's own", () => {
    const item = { name: "Yuri", exerciseId: YURI_ID, sets: 2, reps: "3 each leg", rest: "30s", method: "Light band, fast drive" };
    const imtp = withAlternativeDose(item, { sets: 2, reps: "3s × 1", rest: "90s", method: "100% MVC" });
    expect(imtp).toMatchObject({ sets: 2, reps: "3s × 1", rest: "90s", method: "100% MVC" });
    expect(withAlternativeDose(imtp, itemDose(item))).toEqual(item);
    expect(withAlternativeDose(item, undefined)).toBe(item);
  });

  it("the TV: the primer and the main lift list the phone's options; other lifts none", () => {
    const s = buildStrengthSession(snap())!;
    const items = displayBlocks(s, "EN").flatMap((b) => b.items);
    const primer = items.find((i) => i.primer)!;
    expect(primer.alternatives.map((a) => a.name)).toEqual(["DB snatch", "Jump shrug", "IMTP (Isometric Mid-Thigh Pull)"]);
    expect(primer.alternatives.every((a) => a.target === null)).toBe(true);
    const main = items.filter((i) => i.main);
    expect(main).toHaveLength(1);
    const mainEx = s.blocks.flatMap((b) => b.exercises).find((e) => e.category === "COMPOUND_STRENGTH")!;
    expect(main[0].name).toBe(mainEx.nameEN);
    expect(main[0].alternatives.map((a) => a.name)).toEqual(safeAlternativesFor(s, mainEx).map((a) => a.name));
    expect(items.filter((i) => !i.primer && !i.main).every((i) => i.alternatives.length === 0)).toBe(true);
  });
});
