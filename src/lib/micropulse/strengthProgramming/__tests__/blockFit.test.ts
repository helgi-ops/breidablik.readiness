import { describe, it, expect } from "vitest";
import { blockNumbers, sessionFollowsBlock } from "../blockFit";
import type { SessionBlock } from "../types";

const accum = { pct1rm: { en: "65–80% 1RM", is: "65–80% 1RM" }, intent: { en: "3–4 × 8–12, moderate load, higher volume — build tissue + work capacity.", is: "" } };
const ex = (id: string, sets: number, reps: string, intensity: string, extra: object = {}) =>
  ({ exerciseId: id, nameEN: id, nameIS: id, category: "COMPOUND_STRENGTH", dose: { sets, reps, intensity }, ...extra });
const blocks = (type: string, ...exercises: object[]) => [{ type, titleEN: "", titleIS: "", exercises }] as unknown as SessionBlock[];

describe("blockNumbers", () => {
  it("reads % of max and sets × reps", () => {
    expect(blockNumbers(accum)).toEqual({ pct: { lo: 65, hi: 80 }, sets: { lo: 3, hi: 4 }, reps: { lo: 8, hi: 12 } });
  });
  it("a % without 1RM is not a load (deload volume cut)", () => {
    expect(blockNumbers({ pct1rm: { en: "keep intensity, cut volume ~40–50%", is: "" }, intent: { en: "1–2 crisp heavy singles/doubles, half the sets", is: "" } }))
      .toEqual({ pct: null, sets: null, reps: null });
  });
});

describe("sessionFollowsBlock", () => {
  it("hides the line on a short MD-5 contrast (Ívar, 2026-12-07)", () => {
    const b = [
      ...blocks("PREP", ex("mp_pogo_warmup", 2, "10", "Reactive")),
      ...blocks("CONTRAST", ex("ex_hip_thrust", 2, "3", "80% 1RM / RPE 8"),
        ex("ex_trap_bar_jump_squat", 2, "5", "30–45% 1RM", { goalPlan: { quality: "explosive", week: 1 } })),
    ];
    expect(sessionFollowsBlock(b, accum)).toBe(false);
  });
  it("keeps it when a main lift is inside the block's ranges", () => {
    expect(sessionFollowsBlock(blocks("COMPOUND", ex("ex_back_squat", 3, "8-10", "70% 1RM")), accum)).toBe(true);
  });
  it("the warm-up, the goal plan's lifts and injury prevention do not count", () => {
    const b = [
      ...blocks("PREP", ex("a", 3, "10", "70% 1RM")),
      ...blocks("POSTERIOR", ex("ex_nordic_curl", 4, "5", "")),
      ...blocks("COMPOUND", ex("g", 3, "10", "70% 1RM", { goalPlan: { quality: "explosive", week: 1 } })),
    ];
    expect(sessionFollowsBlock(b, accum)).toBe(false);
  });
  it("a block rule with no numbers stays", () => {
    expect(sessionFollowsBlock(blocks("COMPOUND", ex("x", 2, "3", "85% 1RM")), { pct1rm: undefined, intent: { en: "5/3/1 ascending–descending waves", is: "" } })).toBe(true);
  });
  it("timed reps are not compared as reps", () => {
    expect(sessionFollowsBlock(blocks("COMPOUND", ex("iso", 3, "30s", "70% 1RM")), accum)).toBe(true);
  });
});
