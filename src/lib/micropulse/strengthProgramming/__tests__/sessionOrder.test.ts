/**
 * Primer first, then power, then strength (the coach's rule, 2026-12-08). Only moves; a contrast-type block keeps the
 * heavy lift first (the method, the coach's call 2026-11-18).
 */
import { describe, expect, it } from "vitest";
import { buildStrengthSession } from "..";
import { SESSION_ORDER, isPowerExercise, isStrengthExercise, orderBlocks, orderPrimerPowerStrength } from "../sessionOrder";
import { YURI_ID } from "../yuriPrimer";
import { STRUCTURES_ALLOWED_BY_MD } from "../structures";
import type { PaletteSlots } from "../palette";
import type { MdContext, PlayerStrengthSnapshot, PrescribedExercise, SessionBlock, StrengthSession } from "../types";

const ex = (exerciseId: string, category: PrescribedExercise["category"], sets = 3): PrescribedExercise => ({
  exerciseId, nameEN: exerciseId, nameIS: exerciseId, category, dose: { sets, reps: "3", intensity: "x", rest: "60s" },
});
const blk = (id: string, type: SessionBlock["type"], exercises: PrescribedExercise[], structureId?: string): SessionBlock => ({
  id, titleEN: id, titleIS: id, type, exercises, ...(structureId ? { structureId } : {}),
});
const PREP = blk("prep", "PREP", [ex("ex_world_greatest", "MOVEMENT_PREP")]);
const YURI = blk("yuri-primer", "POWER_PRIMER", [ex(YURI_ID, "BALLISTIC", 2)]);
const SQUAT = ex("ex_back_squat", "COMPOUND_STRENGTH");
const BOX = ex("ex_box_jump", "PLYOMETRIC");
const NORDIC = ex("ex_nordic_curl", "POSTERIOR_CHAIN");
const ids = (bs: SessionBlock[]) => bs.map((b) => b.id);
const allEx = (bs: SessionBlock[]) => bs.flatMap((b) => b.exercises.map((e) => `${e.exerciseId}:${e.dose.sets}`)).sort();

describe("orderBlocks", () => {
  it("primer right after the warm-up, power block before the strength block, the rest where it was", () => {
    const input = [PREP, blk("main", "COMPOUND", [SQUAT]), blk("jumps", "POWER_PRIMER", [BOX]), YURI, blk("prev", "POSTERIOR", [NORDIC])];
    const { blocks, moved } = orderBlocks(input);
    expect(ids(blocks)).toEqual(["prep", "yuri-primer", "jumps", "main", "prev"]);
    expect(allEx(blocks)).toEqual(allEx(input));
    expect(moved.length).toBeGreaterThan(0);
  });

  it("inside a plain block: the jump before the lift", () => {
    const { blocks } = orderBlocks([PREP, blk("mixed", "COMPOUND", [SQUAT, BOX])]);
    expect(blocks[1].exercises.map((e) => e.exerciseId)).toEqual(["ex_box_jump", "ex_back_squat"]);
  });

  it("a contrast block keeps the heavy lift first, and a finisher after it stays after it", () => {
    const contrast = blk("fc", "FRENCH_CONTRAST", [SQUAT, BOX]);
    const { blocks, moved } = orderBlocks([PREP, contrast, blk("throws", "MED_BALL", [ex("ex_mb_chest_pass", "MED_BALL")])]);
    expect(ids(blocks)).toEqual(["prep", "fc", "throws"]);
    expect(blocks[1].exercises.map((e) => e.exerciseId)).toEqual(["ex_back_squat", "ex_box_jump"]);
    expect(moved).toEqual([]);
  });

  it("a template primer block (isometric before the light jumps, potentiation) stays as designed", () => {
    const iso = blk("iso-primer", "POWER_PRIMER", [ex("ex_imtp_iso", "ISOMETRIC_MAX")]);
    const { blocks, moved } = orderBlocks([PREP, iso, blk("light-ballistic", "POWER_PRIMER", [BOX])]);
    expect(ids(blocks)).toEqual(["prep", "iso-primer", "light-ballistic"]);
    expect(moved).toEqual([]);
  });

  it("already in order: unchanged, no line", () => {
    const session = { blocks: [PREP, YURI, blk("jumps", "POWER_PRIMER", [BOX]), blk("main", "COMPOUND", [SQUAT])], appliedAdaptations: [] } as unknown as StrengthSession;
    expect(orderPrimerPowerStrength(session)).toBe(session);
  });

  it("logs one line naming what moved", () => {
    const session = { blocks: [PREP, blk("main", "COMPOUND", [SQUAT]), blk("jumps", "POWER_PRIMER", [BOX])], appliedAdaptations: [] } as unknown as StrengthSession;
    const out = orderPrimerPowerStrength(session)!;
    const line = out.appliedAdaptations.find((a) => a.ruleId === SESSION_ORDER)!;
    expect(line.actionEN).toBe("Moved earlier: jumps. Nothing added, removed or changed.");
  });
});

// Every MD day × every allowed method × green / yellow, with and without the Yuri: in what is delivered, the primer
// is first after the warm-up and no plain power exercise comes after a strength lift (outside a method block).
const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: [YURI_ID, "ex_box_jump", "ex_depth_jump", "ex_trap_bar_jump_squat", "ex_mb_chest_pass"],
  bilateral_strength: ["ex_back_squat", "ex_trap_bar_dl", "ex_hip_thrust"],
  unilateral_strength: ["ex_bulgarian_ss"],
};
const snap = (over: Partial<PlayerStrengthSnapshot>): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: "2026-12-08", mdContext: "MD-3" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  teamPalette: PALETTE, seasonPhase: "preseason", ...over,
});
const hasMethod = (b: SessionBlock) => !!b.structureId || b.type === "FRENCH_CONTRAST";

describe("every built session follows the order", () => {
  const mds: MdContext[] = ["MD-5", "MD-4", "MD-3", "MD-2", "MD-1", "MD+1", "MD+2", "MD+3", "MD+4"];
  for (const md of mds) {
    const methods = [undefined, ...(STRUCTURES_ALLOWED_BY_MD[md] ?? [])];
    for (const method of methods) {
      for (const verdict of ["FULL", "MODIFIED"] as const) {
        it(`${md} · ${method ?? "default"} · ${verdict}`, () => {
          const s = buildStrengthSession(snap({ mdContext: md, verdict, ...(method ? { mdStructures: { [md]: method } } : {}) }));
          if (!s?.blocks.length) return;
          const working = s.blocks.filter((b) => b.type !== "PREP" && b.type !== "MOBILITY");
          const yuriAt = working.findIndex((b) => b.exercises.some((e) => e.exerciseId === YURI_ID));
          if (yuriAt >= 0) expect(yuriAt).toBe(0);
          let strengthSeen = false;
          for (const b of working) {
            if (hasMethod(b) || b.type === "POWER_PRIMER") continue; // designed order (see sessionOrder.ts)
            for (const e of b.exercises) {
              if (isPowerExercise(e)) expect(strengthSeen, `${e.exerciseId} after a strength lift`).toBe(false);
              if (isStrengthExercise(e)) strengthSeen = true;
            }
          }
        });
      }
    }
  }
});
