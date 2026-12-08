/**
 * The Yuri primer (the coach's rule, 2026-12-06): on from the team's power list; first in the session for an
 * acceleration goal on MD-4 / MD-3 (pre-/off-season, 3 × 4) and for everyone else on every gym day but MD+1 (light
 * 2 × 3, since 2026-12-08). Never fills a spot, never a pick.
 */
import { describe, expect, it } from "vitest";
import { buildStrengthSession } from "..";
import { YURI_ID, YURI_PRIMER, applyYuriPrimer } from "../yuriPrimer";
import { NEW_EXERCISE_HELD } from "../newExercise";
import { pickPool, pickableSlots } from "../playerPicks";
import { exercisesForSlot, type PaletteSlots } from "../palette";
import { timeRoles } from "../dayRules";
import type { GoalPlanGym } from "../goalPlanGym";
import type { MdContext, PlayerStrengthSnapshot, StrengthSession } from "../types";

const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: ["ex_box_jump", "ex_depth_jump"],
  bilateral_strength: ["ex_hip_thrust", "ex_back_squat", "ex_trap_bar_dl"],
  unilateral_strength: ["ex_bulgarian_ss"],
};
const WITH_YURI: PaletteSlots = { ...PALETTE, power_explosive: [YURI_ID, "ex_box_jump", "ex_depth_jump"] };
const ACCEL: GoalPlanGym = { planId: "g1", quality: "acceleration", week: 2, weeksTotal: 8, labelEN: "Acceleration", labelIS: "Hröðun", lifts: [] };

const snap = (over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: "2026-11-17", mdContext: "MD-1" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  teamPalette: WITH_YURI, seasonPhase: "inseason", ...over,
});
const all = (s: StrengthSession | null) => (s?.blocks ?? []).flatMap((b) => b.exercises);
const yuri = (s: StrengthSession | null) => all(s).find((e) => e.exerciseId === YURI_ID);
const firstWorking = (s: StrengthSession | null) => (s?.blocks ?? []).find((b) => b.type !== "PREP");
const lines = (s: StrengthSession | null) => (s?.appliedAdaptations ?? []).filter((a) => a.ruleId === YURI_PRIMER);

describe("Yuri primer", () => {
  it("off when the team list does not have it: the session is unchanged", () => {
    const s = buildStrengthSession(snap({ teamPalette: PALETTE }));
    expect(yuri(s)).toBeUndefined();
    expect(lines(s)).toHaveLength(0);
  });

  it("MD-1, everyone: first after the warm-up, 2 × 3 each leg with a light band, nothing else changes", () => {
    const without = buildStrengthSession(snap({ teamPalette: PALETTE }))!;
    const s = buildStrengthSession(snap())!;
    const first = firstWorking(s)!;
    expect(first.id).toBe("yuri-primer");
    expect(first.exercises[0].dose).toMatchObject({ sets: 2, reps: "3 each leg", intensity: "Light band, fast drive", rest: "30s" });
    expect(all(s).filter((e) => e.exerciseId !== YURI_ID).map((e) => [e.exerciseId, e.dose.sets])).toEqual(all(without).map((e) => [e.exerciseId, e.dose.sets]));
    expect(lines(s)).toHaveLength(1);
    expect(lines(s)[0].actionEN).toMatch(/^Yuri first, 2 × 3 each leg with a light band: .*Not counted in the day's loaded reps\.$/);
    expect(lines(s)[0].actionIS).toMatch(/^Yuri fyrst, 2 × 3 á hvorn fót með léttri teygju/);
    expect(lines(s)[0].evidence).toMatch(/No study has tested the Yuri itself/);
    // Not counted against the day rule's caps: no day-rule line names it.
    expect((s.appliedAdaptations ?? []).some((a) => a.ruleId === "DAY_RULE_TRIM" && /Yuri/.test(a.actionEN))).toBe(false);
  });

  it("MD-1, yellow: one set; red / hold: none", () => {
    expect(yuri(buildStrengthSession(snap({ verdict: "MODIFIED" })))?.dose.sets).toBe(1);
    expect(yuri(buildStrengthSession(snap({ verdict: "RECOVERY" })))).toBeUndefined();
  });

  it("every other gym day, without an acceleration goal: the light 2 × 3 first after the warm-up (2026-12-08)", () => {
    for (const md of ["MD-5", "MD-4", "MD-3", "MD-2", "MD+2", "MD+3", "MD+4"] as MdContext[]) {
      for (const over of [{}, { goalPlanGym: { ...ACCEL, quality: "top_speed" as const } }]) {
        const s = buildStrengthSession(snap({ mdContext: md, seasonPhase: "preseason", ...over }));
        if (!s?.blocks.length) continue; // a day the template leaves empty
        expect(firstWorking(s)!.id, md).toBe("yuri-primer");
        expect(yuri(s)!.dose, md).toMatchObject({ sets: 2, reps: "3 each leg", intensity: "Light band, fast drive", rest: "30s" });
        expect(lines(s)[0].triggerEN).toBe(`${md}: the Yuri primer for everyone (the team list has it)`);
        expect(lines(s)[0].actionEN).toMatch(/^Yuri first, 2 × 3 each leg with a light band: the day's primer/);
      }
    }
  });

  it("MD+1 (the recovery day): none", () => {
    expect(yuri(buildStrengthSession(snap({ mdContext: "MD+1", seasonPhase: "preseason" })))).toBeUndefined();
    expect(yuri(buildStrengthSession(snap({ mdContext: "MD+1", seasonPhase: "preseason", goalPlanGym: ACCEL })))).toBeUndefined();
  });

  it("acceleration goal, pre-season, MD-4 and MD-3: first, 3 × 4 each leg with a band or cable", () => {
    for (const md of ["MD-4", "MD-3"] as MdContext[]) {
      const s = buildStrengthSession(snap({ mdContext: md, seasonPhase: "preseason", goalPlanGym: ACCEL }))!;
      expect(firstWorking(s)!.id).toBe("yuri-primer");
      expect(yuri(s)!.dose).toMatchObject({ sets: 3, reps: "4 each leg", intensity: "Band or cable, fast drive", rest: "60s" });
      expect(lines(s)[0].triggerEN).toBe(`8-week goal: acceleration, ${md} (the team list has the Yuri)`);
    }
  });

  it("acceleration goal in season (the plan pauses): the light 2 × 3 like everyone on MD-4, not the goal's 3 × 4", () => {
    expect(yuri(buildStrengthSession(snap({ mdContext: "MD-4", seasonPhase: "inseason", goalPlanGym: ACCEL })))!.dose).toMatchObject({ sets: 2, reps: "3 each leg" });
  });

  it("never fills another exercise's spot and is never a player pick", () => {
    const s = buildStrengthSession(snap({ mdContext: "MD-3", seasonPhase: "preseason" }))!;
    const without = buildStrengthSession(snap({ mdContext: "MD-3", seasonPhase: "preseason", teamPalette: PALETTE }))!;
    // Added as its own block: every other exercise is the same as without the Yuri.
    expect(all(s).filter((e) => e.exerciseId !== YURI_ID).map((e) => e.exerciseId).sort()).toEqual(all(without).map((e) => e.exerciseId).sort());
    expect(pickPool("power_explosive", WITH_YURI)).toEqual(["ex_box_jump", "ex_depth_jump"]);
    expect(pickableSlots({ power_explosive: [YURI_ID, "ex_box_jump"] })).not.toContain("power_explosive");
    // The coach finds it in the power list.
    expect(exercisesForSlot("power_explosive").map((e) => e.id)).toContain(YURI_ID);
  });

  it("a player who has never logged it does not get it on MD-1 (the new-exercise rule: learnt on MD-4 first)", () => {
    const s = buildStrengthSession(snap({ loggedExerciseIds: ["ex_box_jump", "ex_imtp_iso"] }))!;
    expect(yuri(s)).toBeUndefined();
    expect((s.appliedAdaptations ?? []).some((a) => a.ruleId === NEW_EXERCISE_HELD && /Yuri/.test(a.actionEN))).toBe(true);
  });

  it("a safety rule that rules it out: left out, with a line", () => {
    const blocks = buildStrengthSession(snap({ teamPalette: PALETTE }))!.blocks.map((b) => ({ ...b, exercises: [...b.exercises] }));
    const out = applyYuriPrimer(blocks, snap(), () => true);
    expect(blocks.some((b) => b.id === "yuri-primer")).toBe(false);
    expect(out[0].actionEN).toBe("The Yuri left out today: a safety rule (hamstring or groin) rules it out.");
  });

  it("is the day's first fast work for the time budget: role A, never trimmed", () => {
    const s = buildStrengthSession(snap())!;
    const roles = timeRoles(s.blocks);
    const bi = s.blocks.findIndex((b) => b.id === "yuri-primer");
    expect(roles[bi][0]).toBe("A");
  });
});
