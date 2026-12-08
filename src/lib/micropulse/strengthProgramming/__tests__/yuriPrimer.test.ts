/**
 * The day's primer (the coach's rules: the Yuri 2026-12-06; IMTP the main primer since 2026-12-08): on from the team's
 * power list; IMTP first after the warm-up on every gym day but MD+1 (2 × 3 s, an acceleration goal's MD-4 / MD-3 in
 * pre-/off-season 3 × 3 s); the Yuri when IMTP is already in the session as a goal lift or ruled out. On MD-2 / MD-1
 * the template's own isometric IMTP is the primer. Never fills a spot, never a pick.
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

const primerEx = (s: StrengthSession | null) => all(s).find((e) => !!e.primer);
const IMTP = "ex_imtp_iso";

describe("the day's primer", () => {
  it("off when the team list does not have the Yuri: the session is unchanged", () => {
    const s = buildStrengthSession(snap({ teamPalette: PALETTE }));
    expect(primerEx(s)).toBeUndefined();
    expect(lines(s)).toHaveLength(0);
  });

  it("MD-4 / MD-3, everyone: IMTP first after the warm-up, 2 × 3 s at full effort, 90 s rest", () => {
    for (const md of ["MD-4", "MD-3"] as MdContext[]) {
      const s = buildStrengthSession(snap({ mdContext: md }))!;
      const first = firstWorking(s)!;
      expect(first.id, md).toBe("yuri-primer");
      expect(first.exercises[0].exerciseId, md).toBe(IMTP);
      expect(first.exercises[0].primer, md).toBe("light");
      expect(first.exercises[0].dose, md).toMatchObject({ sets: 2, reps: "3s × 1", intensity: "100% MVC", rest: "90s" });
      expect(yuri(s), md).toBeUndefined();
      expect(lines(s)).toHaveLength(1);
      expect(lines(s)[0].triggerEN).toBe(`${md}: the primer for everyone (the team list has the Yuri: the primer rule is on)`);
      expect(lines(s)[0].actionEN).toMatch(/^IMTP first, 2 × 3 s at full effort: the day's primer, before the jumps and the lifts\. The Yuri, DB snatch or jump shrug can take its place\.$/);
      expect(lines(s)[0].actionIS).toMatch(/^IMTP fyrst, 2 × 3 s á fullu/);
      expect(lines(s)[0].evidence).toMatch(/Lum & Barbosa 2019/);
    }
  });

  it("MD-2 / MD-1: the template's own isometric IMTP is the primer, first after the warm-up, nothing added", () => {
    for (const md of ["MD-2", "MD-1"] as MdContext[]) {
      const without = buildStrengthSession(snap({ mdContext: md, teamPalette: PALETTE }))!;
      const s = buildStrengthSession(snap({ mdContext: md }))!;
      expect(firstWorking(s)!.id, md).toBe("yuri-primer");
      expect(firstWorking(s)!.exercises.map((e) => e.exerciseId), md).toEqual([IMTP]);
      // Same exercises and doses as without the rule: only marked and moved first.
      const key = (x: StrengthSession) => all(x).map((e) => `${e.exerciseId} ${e.dose.sets}×${e.dose.reps}`).sort();
      expect(key(s), md).toEqual(key(without));
      expect(lines(s)[0].actionEN, md).toMatch(/^IMTP first, .*\(the day's isometric primer\)/);
    }
    expect(lines(buildStrengthSession(snap({ mdContext: "MD-1" })))[0].actionEN).toMatch(/before the pitch session/);
  });

  it("yellow: one set less; red / hold: none", () => {
    expect(primerEx(buildStrengthSession(snap({ mdContext: "MD-4", verdict: "MODIFIED" })))?.dose.sets).toBe(1);
    expect(lines(buildStrengthSession(snap({ mdContext: "MD-4", verdict: "MODIFIED" })))[0].actionEN).toMatch(/yellow day: one set less/);
    expect(lines(buildStrengthSession(snap({ mdContext: "MD-4", verdict: "RECOVERY" })))).toHaveLength(0);
  });

  it("every other gym day: the primer first after the warm-up (2026-12-08)", () => {
    for (const md of ["MD-5", "MD-4", "MD-3", "MD-2", "MD-1", "MD+2", "MD+3", "MD+4"] as MdContext[]) {
      for (const over of [{}, { goalPlanGym: { ...ACCEL, quality: "top_speed" as const } }]) {
        const s = buildStrengthSession(snap({ mdContext: md, seasonPhase: "preseason", ...over }));
        if (!s?.blocks.length) continue; // a day the template leaves empty
        expect(firstWorking(s)!.id, md).toBe("yuri-primer");
        expect(primerEx(s)!.exerciseId, md).toBe(IMTP);
      }
    }
  });

  it("MD+1 (the recovery day): none", () => {
    expect(lines(buildStrengthSession(snap({ mdContext: "MD+1", seasonPhase: "preseason" })))).toHaveLength(0);
    expect(lines(buildStrengthSession(snap({ mdContext: "MD+1", seasonPhase: "preseason", goalPlanGym: ACCEL })))).toHaveLength(0);
  });

  it("acceleration goal, pre-season, MD-4 and MD-3: IMTP too (the coach's call), 3 sets", () => {
    for (const md of ["MD-4", "MD-3"] as MdContext[]) {
      const s = buildStrengthSession(snap({ mdContext: md, seasonPhase: "preseason", goalPlanGym: ACCEL }))!;
      expect(firstWorking(s)!.id).toBe("yuri-primer");
      expect(primerEx(s)!.exerciseId).toBe(IMTP);
      expect(primerEx(s)!.primer).toBe("accel");
      expect(primerEx(s)!.dose).toMatchObject({ sets: 3, reps: "3s × 1" });
      expect(lines(s)[0].triggerEN).toBe(`8-week goal: acceleration, ${md} (the team list has the Yuri: the primer rule is on)`);
    }
  });

  it("acceleration goal in season (the plan pauses): 2 sets like everyone", () => {
    expect(primerEx(buildStrengthSession(snap({ mdContext: "MD-4", seasonPhase: "inseason", goalPlanGym: ACCEL })))!.dose.sets).toBe(2);
  });

  it("IMTP already in the session as a working lift: the Yuri is the primer that day, the IMTP stays where it is", () => {
    const blocks = buildStrengthSession(snap({ mdContext: "MD-4", teamPalette: PALETTE }))!.blocks.map((b) => ({ ...b, exercises: [...b.exercises] }));
    const goalImtp = { exerciseId: IMTP, nameEN: "IMTP", nameIS: "IMTP", category: "ISOMETRIC_MAX" as const, dose: { sets: 2, reps: "3s × 1", intensity: "100% MVC", rest: "2 min" } };
    blocks.push({ id: "goal", titleEN: "Goal", titleIS: "Markmið", type: "COMPOUND", exercises: [goalImtp] });
    const out = applyYuriPrimer(blocks, snap({ mdContext: "MD-4" }), () => false);
    expect(blocks.find((b) => b.id === "yuri-primer")!.exercises[0]).toMatchObject({ exerciseId: YURI_ID, primer: "light", dose: { sets: 2, reps: "3 each leg", intensity: "Light band, fast drive", rest: "30s" } });
    expect(blocks.find((b) => b.id === "goal")!.exercises).toEqual([goalImtp]);
    expect(out[0].actionEN).toMatch(/^Yuri first, 2 × 3 each leg with a light band: .*\(IMTP is already in today's session\)\. Not counted in the day's loaded reps\.$/);
    expect(out[0].actionIS).toMatch(/^Yuri fyrst, 2 × 3 á hvorn fót með léttri teygju/);
  });

  it("never fills another exercise's spot and the Yuri is never a player pick", () => {
    const s = buildStrengthSession(snap({ mdContext: "MD-3", seasonPhase: "preseason" }))!;
    const without = buildStrengthSession(snap({ mdContext: "MD-3", seasonPhase: "preseason", teamPalette: PALETTE }))!;
    // Added as its own block: every other exercise is the same as without the rule (the time budget may take the
    // upper-body filler, the first thing it cuts).
    const others = (x: StrengthSession) => all(x).filter((e) => !e.primer && e.category !== "UPPER_BODY").map((e) => e.exerciseId).sort();
    expect(others(s)).toEqual(others(without));
    expect(pickPool("power_explosive", WITH_YURI)).toEqual(["ex_box_jump", "ex_depth_jump"]);
    expect(pickableSlots({ power_explosive: [YURI_ID, "ex_box_jump"] })).not.toContain("power_explosive");
    // The coach finds it in the power list.
    expect(exercisesForSlot("power_explosive").map((e) => e.id)).toContain(YURI_ID);
  });

  it("a player who has never logged IMTP learns it first (the new-exercise rule: held on MD-3, learnt on MD-4)", () => {
    const s = buildStrengthSession(snap({ mdContext: "MD-3", loggedExerciseIds: ["ex_box_jump", "ex_yuri"] }))!;
    expect(all(s).some((e) => e.exerciseId === IMTP)).toBe(false);
    expect((s.appliedAdaptations ?? []).some((a) => a.ruleId === NEW_EXERCISE_HELD && /^IMTP/.test(a.actionEN))).toBe(true);
  });

  it("safety rules: IMTP ruled out → the Yuri; both ruled out → none, with a line", () => {
    const base = () => buildStrengthSession(snap({ mdContext: "MD-4", teamPalette: PALETTE }))!.blocks.map((b) => ({ ...b, exercises: [...b.exercises] }));
    const b1 = base();
    const o1 = applyYuriPrimer(b1, snap({ mdContext: "MD-4" }), (id) => id === IMTP);
    expect(b1.find((b) => b.id === "yuri-primer")!.exercises[0].exerciseId).toBe(YURI_ID);
    expect(o1[0].actionEN).toMatch(/a safety rule rules IMTP out/);
    const b2 = base();
    const o2 = applyYuriPrimer(b2, snap({ mdContext: "MD-4" }), () => true);
    expect(b2.some((b) => b.id === "yuri-primer")).toBe(false);
    expect(o2[0].actionEN).toBe("No primer today: a safety rule rules IMTP out, and a safety rule (hamstring or groin) rules the Yuri out.");
  });

  it("is the day's first fast work for the time budget: role A, never trimmed", () => {
    for (const md of ["MD-4", "MD-1"] as MdContext[]) {
      const s = buildStrengthSession(snap({ mdContext: md }))!;
      const roles = timeRoles(s.blocks);
      const bi = s.blocks.findIndex((b) => b.id === "yuri-primer");
      expect(roles[bi][0], md).toBe("A");
    }
  });
});
