/**
 * One-leg swap options on the main two-leg lift (the coach's call, 2026-12-08): the main lift stays the team's two-leg
 * lift; the player may swap it that day for a one-leg lift from the team's list, checked against the day rules. The week
 * rule's reps carry to it on each side (the coach's call, 2026-12-08). On the phone as swap options, on the gym TV as
 * "or one leg".
 */
import { describe, expect, it } from "vitest";
import { buildStrengthSession } from "..";
import { ONE_LEG_SWAP_MAX, goalPctText, mainTwoLegLift, oneLegOptionsFor } from "../oneLegSwap";
import { alternativesAfterSwap, strengthSessionToTodayStructure, withAlternativeDose, type TodayStructureItem } from "../toTodayStructure";
import { displayBlocks } from "../goalDisplay";
import { enforceDayRules } from "../dayRules";
import type { PaletteSlots } from "../palette";
import type { MdContext, PlayerStrengthSnapshot, PrescribedExercise, StrengthSession } from "../types";

const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: ["ex_box_jump", "ex_trap_bar_jump_squat"],
  bilateral_strength: ["ex_trap_bar_dl", "ex_hip_thrust", "ex_back_squat", "ex_front_squat"],
  unilateral_strength: ["ex_bulgarian_ss", "ex_b_stance_rdl", "ex_single_leg_rdl", "ex_reverse_lunge", "ex_split_squat"],
};

const snap = (over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: "2026-11-17", mdContext: "MD-4" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  teamPalette: PALETTE, seasonPhase: "inseason", ...over,
});
const md4 = (over: Partial<PlayerStrengthSnapshot> = {}) => buildStrengthSession(snap(over))!;
const mainOf = (s: StrengthSession) => mainTwoLegLift(s)!.ex;
const withMain = (s: StrengthSession, f: (ex: PrescribedExercise) => PrescribedExercise): StrengthSession => {
  const at = mainTwoLegLift(s)!;
  return { ...s, blocks: s.blocks.map((b, bi) => (bi !== at.b ? b : { ...b, exercises: b.exercises.map((e, i) => (i === at.i ? f(e) : e)) })) };
};
const cardOf = (s: StrengthSession, id: string) => strengthSessionToTodayStructure(s, "EN").flatMap((b) => b.items).find((i) => i.exerciseId === id)!;

describe("one-leg options on the main two-leg lift", () => {
  it("the main lift stays the team's two-leg lift; the options are the team's one-leg list in the coach's order, with the week rule's reps on each side", () => {
    const s = md4();
    const main = mainOf(s);
    expect(main.exerciseId).toBe("ex_trap_bar_dl");
    const opts = oneLegOptionsFor(s, main);
    expect(opts.map((o) => o.id)).toEqual(["ex_bulgarian_ss", "ex_b_stance_rdl", "ex_single_leg_rdl"]);
    expect(opts).toHaveLength(ONE_LEG_SWAP_MAX);
    expect(opts.every((o) => !o.mine)).toBe(true);
    // The week rule set the trap bar (MD-4 in season: 9 heavy reps, 3 × 3): each leg does those reps, never the
    // library's 3 × 8. The split squat keeps the day rule's own range (0.41–0.50 m/s, 70–80% of max); the others carry
    // the trap bar's % of max. The cluster pauses stay with the trap bar.
    expect(main.dose).toMatchObject({ sets: 3, reps: "3", weekRule: true });
    expect(opts[0].dose).toMatchObject({ sets: 3, reps: "3 each side", intensity: "≈ 70–80% 1RM · 0.41–0.5 m/s", speedZone: { min: 0.41, max: 0.5 }, rest: main.dose.rest, intraRepRestSec: null, velocityLossCap: 15 });
    expect(opts[2].dose).toMatchObject({ sets: 3, reps: "3 each side", intensity: "≈ 65–80% 1RM" });
    expect(opts[2].dose.speedZone).toBeUndefined();
    expect(opts.every((o) => !/cluster/i.test(o.dose.cue ?? ""))).toBe(true);
    // Each leg: the same heavy reps as the two-leg lift.
    expect(opts.every((o) => o.dose.sets * parseInt(o.dose.reps, 10) === main.dose.sets * parseInt(main.dose.reps, 10))).toBe(true);
    // Other exercises get none.
    const other = s.blocks.flatMap((b) => b.exercises).find((e) => e.exerciseId !== main.exerciseId)!;
    expect(oneLegOptionsFor(s, other)).toEqual([]);
  });

  it("the phone: two-leg options first (the slot's dose), then the one-leg options with the week rule's reps on each side", () => {
    const s = md4();
    const card = cardOf(s, "ex_trap_bar_dl");
    expect(card.alternatives?.map((a) => a.id)).toEqual(["ex_back_squat", "ex_front_squat", "ex_hip_thrust", "ex_bulgarian_ss", "ex_b_stance_rdl", "ex_single_leg_rdl"]);
    expect(card.alternatives?.slice(0, 3).every((a) => !a.dose)).toBe(true);
    expect(card.alternatives?.[3].dose).toEqual({
      sets: 3, reps: "3 each side", rest: card.rest, vlCap: 15, speedZone: { min: 0.41, max: 0.5 },
      method: "≈ 70–80% 1RM · 0.41–0.5 m/s · Bar speed 0.41–0.5 m/s: add weight if it is faster, take weight off if slower",
    });
  });

  it("the player's own one-leg picks come first and read as his", () => {
    const s = md4({ strengthSendMode: "individualised", playerExercisePicks: { unilateral_strength: ["ex_reverse_lunge", "ex_split_squat"] } } as Partial<PlayerStrengthSnapshot>);
    const opts = oneLegOptionsFor(s, mainOf(s));
    expect(opts.map((o) => [o.id, o.mine])).toEqual([["ex_reverse_lunge", true], ["ex_split_squat", true], ["ex_bulgarian_ss", false]]);
    expect(cardOf(s, mainOf(s).exerciseId).alternatives?.find((a) => a.id === "ex_reverse_lunge")?.mine).toBe(true);
  });

  it("a safety rule takes an option out and the next on the list takes its place; no one-leg list, no options", () => {
    const s = { ...md4(), blockedExerciseIds: ["ex_bulgarian_ss"] };
    expect(oneLegOptionsFor(s, mainOf(s)).map((o) => o.id)).toEqual(["ex_b_stance_rdl", "ex_single_leg_rdl", "ex_reverse_lunge"]);
    const none = md4({ teamPalette: { ...PALETTE, unilateral_strength: [] } });
    expect(oneLegOptionsFor(none, mainOf(none))).toEqual([]);
  });

  it("not on a coach's own swap, a team lift with its own bar-speed zone, or the day's fast lift", () => {
    const s = md4();
    expect(mainTwoLegLift(withMain(s, (e) => ({ ...e, modificationReason: "Coach's swap" })))).toBeNull();
    expect(mainTwoLegLift(withMain(s, (e) => ({ ...e, dose: { ...e.dose, speedZone: { min: 0.8, max: null } } })))).toBeNull();
    // MD-3: the trap bar is the day's fast lift (0.80 m/s or faster): it is there for bar speed and keeps its place.
    const md3 = buildStrengthSession(snap({ mdContext: "MD-3" }))!;
    expect(md3.blocks.flatMap((b) => b.exercises).some((e) => e.exerciseId === "ex_trap_bar_dl")).toBe(true);
    expect(mainTwoLegLift(md3)).toBeNull();
    expect(cardOf(md3, "ex_trap_bar_dl").alternatives?.some((a) => a.dose)).toBe(false);
  });

  it("in a contrast round the one-leg lift stands where the heavy lift stood; the day rules set its sets", () => {
    const s = md4({ mdStructures: { "MD-4": "french_contrast" } } as Partial<PlayerStrengthSnapshot>);
    const at = mainTwoLegLift(s)!;
    expect(s.blocks[at.b].type).toBe("FRENCH_CONTRAST");
    expect(at.i).toBe(0);
    const opts = oneLegOptionsFor(s, at.ex);
    expect(opts.map((o) => o.id)).toEqual(["ex_bulgarian_ss", "ex_b_stance_rdl", "ex_single_leg_rdl"]);
    // Never more sets than the round has, and the day rules (25 minutes) may take one off.
    expect(opts.every((o) => o.dose.sets >= 1 && o.dose.sets <= at.ex.dose.sets)).toBe(true);
  });

  it("another day's dose is never borrowed, and the day rules set the sets", () => {
    // A back squat session read as MD-3 (the squat has no fast zone of the day): only lifts with an MD-3 dose of their
    // own are offered. A lift the week rule did not set keeps the one-leg lift's own dose, and MD-3 allows 9 loaded leg
    // reps, so 6 each side fits once.
    const weekRuled: StrengthSession = { ...md4({ teamPalette: { ...PALETTE, bilateral_strength: ["ex_back_squat", "ex_trap_bar_dl"] } }), mdContext: "MD-3" };
    const s = withMain(weekRuled, (e) => ({ ...e, dose: { ...e.dose, weekRule: undefined } }));
    expect(mainOf(s).exerciseId).toBe("ex_back_squat");
    const opts = oneLegOptionsFor(s, mainOf(s));
    expect(opts.map((o) => o.id)).toEqual(["ex_b_stance_rdl", "ex_split_squat"]);
    expect(opts.every((o) => o.dose.sets === 1 && /^6 each side/.test(o.dose.reps))).toBe(true);
    // Set by the week rule, the same lifts take its reps on each side and the squat's % of max.
    const ruled = oneLegOptionsFor(weekRuled, mainOf(weekRuled));
    expect(ruled.map((o) => o.id)).toEqual(["ex_b_stance_rdl", "ex_split_squat"]);
    expect(ruled.every((o) => o.dose.sets === 3 && o.dose.reps === "3 each side" && o.dose.intensity === "85% 1RM")).toBe(true);
    // With the option in, the day rules change nothing else in the session.
    const at = mainTwoLegLift(s)!;
    const swapped: StrengthSession = { ...s, blocks: s.blocks.map((b, bi) => (bi !== at.b ? b : { ...b, exercises: b.exercises.map((e, i) => (i === at.i ? { ...e, exerciseId: opts[0].id, category: "UNILATERAL_STRENGTH" as const, dose: opts[0].dose } : e)) })) };
    const rest = (x: StrengthSession | null, skip: string) => (x?.blocks ?? []).flatMap((b) => b.exercises.filter((e) => e.exerciseId !== skip).map((e) => [e.exerciseId, e.dose.sets, e.dose.reps]));
    expect(rest(enforceDayRules(swapped), opts[0].id)).toEqual(rest(enforceDayRules(s), "ex_back_squat"));
    expect(enforceDayRules(swapped)!.blocks.flatMap((b) => b.exercises).find((e) => e.exerciseId === opts[0].id)!.dose.sets).toBe(1);
  });
});

describe("one-leg options on a goal-plan lift (the coach's call, 2026-12-08)", () => {
  // The explosive goal's trap bar on MD-4: 2 × 5 at 0.80–0.90 m/s, which is 55–65% of max in the trap bar (Gantois 2023).
  const goalLift = (e: PrescribedExercise): PrescribedExercise => ({
    ...e,
    dose: { sets: 2, reps: "5", intensity: "≈ 55–65% 1RM · 0.8–0.9 m/s", rest: "2 min", intraRepRestSec: null, velocityLossCap: 15, speedZone: { min: 0.8, max: 0.9 }, cue: "Explosive intent · Bar speed 0.8–0.9 m/s: add weight if it is faster, take weight off if slower" },
    goalPlan: { quality: "explosive", week: 1, slot: "A" },
    modificationReason: "Your 8-week goal: explosive power · the goal's own dose",
  });
  const goalSession = () => withMain(md4(), goalLift);

  it("takes the goal's dose, not the one-leg lift's own: its sets, its reps on each side, its rest, its % of max", () => {
    const s = goalSession();
    const main = mainOf(s);
    expect(main.goalPlan?.quality).toBe("explosive");
    const opts = oneLegOptionsFor(s, main);
    expect(opts.map((o) => o.id)).toEqual(["ex_bulgarian_ss", "ex_b_stance_rdl", "ex_single_leg_rdl"]);
    for (const o of opts) expect(o.dose).toMatchObject({ sets: 2, reps: "5 each side", rest: "2 min", velocityLossCap: 15 });
    // The split squat has a load–velocity line of its own (Liao 2023): 55–65% of max moves at 0.54–0.63 m/s there, never
    // at the trap bar's 0.80–0.90.
    expect(opts[0].dose.intensity).toBe("≈ 55–65% 1RM · 0.54–0.63 m/s");
    expect(opts[0].dose.speedZone).toEqual({ min: 0.54, max: 0.63 });
    expect(opts[0].dose.cue).toBe("Explosive intent · Bar speed 0.54–0.63 m/s: add weight if it is faster, take weight off if slower");
    // The others have no line: the % as written, no zone, and the goal's cue without the trap bar's speed.
    expect(opts[1].dose.intensity).toBe("≈ 55–65% 1RM");
    expect(opts[1].dose.speedZone).toBeUndefined();
    expect(opts[1].dose.cue).toBe("Explosive intent");
  });

  it("the phone: the option carries its zone, and the goal's stamp stays on the item through the swap and back", () => {
    const s = goalSession();
    const card = cardOf(s, "ex_trap_bar_dl");
    expect(card.goalPlan).toMatchObject({ quality: "explosive", week: 1 });
    const bss = card.alternatives!.find((a) => a.id === "ex_bulgarian_ss")!;
    expect(bss.dose).toMatchObject({ sets: 2, reps: "5 each side", vlCap: 15, speedZone: { min: 0.54, max: 0.63 } });
    const swapped = { ...withAlternativeDose(card, bss.dose), name: bss.name, exerciseId: bss.id, alternatives: alternativesAfterSwap(card, bss) };
    expect(swapped).toMatchObject({ reps: "5 each side", speedZone: { min: 0.54, max: 0.63 }, goalPlan: { quality: "explosive" } });
    const rdl = card.alternatives!.find((a) => a.id === "ex_b_stance_rdl")!;
    expect(withAlternativeDose(card, rdl.dose).speedZone).toBeUndefined();
    const backTo = swapped.alternatives.find((a) => a.id === "ex_trap_bar_dl")!;
    expect(withAlternativeDose(swapped, backTo.dose)).toMatchObject({ sets: 2, reps: "5", speedZone: { min: 0.8, max: 0.9 }, method: card.method });
  });

  it("the % comes from the written line, else from the lift's own line for its zone; with neither there is no option", () => {
    const main = mainOf(goalSession());
    expect(goalPctText(main)).toBe("≈ 55–65% 1RM");
    expect(goalPctText({ ...main, dose: { ...main.dose, intensity: "0.8–0.9 m/s" } })).toBe("≈ 55–65% 1RM");
    expect(goalPctText({ ...main, dose: { ...main.dose, intensity: "85% 1RM / RPE 8" } })).toBe("85% 1RM");
    // A belt squat has no line, and nothing is written: no number rather than a guess.
    const none = withMain(goalSession(), (e) => ({ ...e, exerciseId: "ex_belt_squat", dose: { ...e.dose, intensity: "0.8–0.9 m/s" } }));
    expect(goalPctText(mainOf(none))).toBeNull();
    expect(oneLegOptionsFor(none, mainOf(none))).toEqual([]);
  });

  it("the week rule's light version close to the match is not a goal lift to swap", () => {
    expect(mainTwoLegLift(withMain(goalSession(), (e) => ({ ...e, goalPlan: { ...e.goalPlan!, nearMatch: true } })))).toBeNull();
    expect(mainTwoLegLift(withMain(goalSession(), (e) => ({ ...e, dose: { ...e.dose, nearMatch: true } })))).toBeNull();
  });

  it("the gym TV shows them under the goal lift, the split squat with its own zone", () => {
    const main = displayBlocks(goalSession(), "EN").flatMap((b) => b.items).find((i) => i.main)!;
    expect(main.goal).toBe(true);
    expect(main.oneLeg.map((o) => [o.name, o.dose, o.zone])).toEqual([
      ["Bulgarian split squat", "2 × 5 each side", "0.54–0.63 m/s"],
      ["B-stance RDL", "2 × 5 each side", null],
      ["Single-leg RDL", "2 × 5 each side", null],
    ]);
  });
});

describe("swapping to a one-leg lift and back", () => {
  const item: TodayStructureItem = {
    name: "Trap-bar deadlift", exerciseId: "ex_trap_bar_dl", sets: 3, reps: "3", rest: "3 min", method: "0.55–0.8 m/s (≈ 65–80% 1RM)", vlCap: 15,
    speedZone: { min: 0.55, max: 0.8 },
    alternatives: [
      { id: "ex_back_squat", name: "Back squat" },
      { id: "ex_bulgarian_ss", name: "Bulgarian split squat", dose: { sets: 3, reps: "8 each side", rest: "3 min", method: "RPE 8", vlCap: 15 } },
    ],
  };
  const swap = (it: TodayStructureItem, toId: string): TodayStructureItem => {
    const to = it.alternatives!.find((a) => a.id === toId)!;
    return { ...withAlternativeDose(it, to.dose), name: to.name, exerciseId: to.id, alternatives: alternativesAfterSwap(it, to) };
  };

  it("the one-leg lift takes its own dose and never the trap bar's bar-speed zone", () => {
    const bss = swap(item, "ex_bulgarian_ss");
    expect(bss).toMatchObject({ exerciseId: "ex_bulgarian_ss", sets: 3, reps: "8 each side", method: "RPE 8", vlCap: 15 });
    expect(bss.speedZone).toBeUndefined();
    // The trap bar goes back in with the dose and zone it had; the back squat now carries the slot's dose too.
    expect(bss.alternatives?.map((a) => a.id)).toEqual(["ex_trap_bar_dl", "ex_back_squat"]);
    expect(bss.alternatives?.[0].dose).toEqual({ sets: 3, reps: "3", rest: "3 min", method: "0.55–0.8 m/s (≈ 65–80% 1RM)", vlCap: 15, speedZone: { min: 0.55, max: 0.8 } });
    expect(bss.alternatives?.[1].dose).toEqual(bss.alternatives?.[0].dose);
  });

  it("a two-leg lift taken after the one-leg lift gets the slot's dose back, not the one-leg reps", () => {
    const squat = swap(swap(item, "ex_bulgarian_ss"), "ex_back_squat");
    expect(squat).toMatchObject({ exerciseId: "ex_back_squat", sets: 3, reps: "3", speedZone: { min: 0.55, max: 0.8 } });
    expect(squat.alternatives?.find((a) => a.id === "ex_bulgarian_ss")?.dose).toMatchObject({ reps: "8 each side", method: "RPE 8" });
    const back = swap(squat, "ex_trap_bar_dl");
    expect(back).toMatchObject({ exerciseId: "ex_trap_bar_dl", sets: 3, reps: "3", method: item.method, vlCap: 15, speedZone: item.speedZone });
  });

  it("a swap between two-leg lifts keeps the slot's dose and writes no dose on the options", () => {
    const squat = swap(item, "ex_back_squat");
    expect(squat).toMatchObject({ exerciseId: "ex_back_squat", sets: 3, reps: "3", speedZone: item.speedZone });
    expect(squat.alternatives?.[0]).toEqual({ id: "ex_trap_bar_dl", name: "Trap-bar deadlift" });
    expect(squat.alternatives?.[1].dose).toMatchObject({ reps: "8 each side" });
  });
});

describe("the gym TV", () => {
  it("shows the one-leg options under the main lift, each with its dose and the day's bar-speed zone when it has one", () => {
    const main = displayBlocks(md4(), "EN").flatMap((b) => b.items).find((i) => i.main)!;
    expect(main.name).toBe("Trap-bar deadlift");
    expect(main.oneLeg.map((o) => [o.name, o.dose])).toEqual([["Bulgarian split squat", "3 × 3 each side"], ["B-stance RDL", "3 × 3 each side"], ["Single-leg RDL", "3 × 3 each side"]]);
    expect(main.oneLeg[0].zone).toMatch(/0\.41.*0\.5/);
    expect(main.oneLeg[1].zone).toBeNull();
    expect(displayBlocks(md4(), "EN").flatMap((b) => b.items).filter((i) => !i.main).every((i) => i.oneLeg.length === 0)).toBe(true);
  });
});
