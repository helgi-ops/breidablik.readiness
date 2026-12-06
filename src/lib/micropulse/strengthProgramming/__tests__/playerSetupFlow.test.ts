import { describe, expect, it } from "vitest";
import { canGoNext, firstOpenStep, setupComplete, setupStatus, setupSteps, stepDone, withGoalSkipped } from "../playerSetupFlow";

const g = (...slots: string[]) => slots.map((slot) => ({ slot, max: 3, options: [] }));
const ALL = g("bilateral_strength", "unilateral_strength", "power_explosive", "upper_pull", "upper_press");
const picksRes = (picks: Record<string, string[]>, groups = ALL, locked: string[] = []) => ({ enabled: true, groups, picks, locked });
const goalRes = (status: string | null, autoStart = true) => ({ autoStart, current: status ? { status } : null });

describe("player setup flow (goal → legs → upper body / power → summary)", () => {
  it("everything on, nothing chosen: four steps, starts at the goal, Next off until the plan starts", () => {
    const s = setupStatus(picksRes({}), goalRes(null));
    expect(setupSteps(s)).toEqual(["goal", "legs", "extra", "done"]);
    expect(firstOpenStep(s)).toBe("goal");
    expect(canGoNext("goal", s)).toBe(false);
    expect(canGoNext("legs", s)).toBe(false);
    expect(canGoNext("extra", s)).toBe(true);
    expect(setupComplete(s)).toBe(false);
  });

  it("goal started, legs half done: opens on legs; one pick in each leg group finishes it", () => {
    const half = setupStatus(picksRes({ bilateral_strength: ["ex_trap_bar_dl"] }), goalRes("approved"));
    expect(firstOpenStep(half)).toBe("legs");
    expect(stepDone("legs", half)).toBe(false);
    const both = setupStatus(picksRes({ bilateral_strength: ["ex_trap_bar_dl"], unilateral_strength: ["ex_split_squat"] }), goalRes("approved"));
    expect(setupComplete(both)).toBe(true);
    // The optional step is still offered (not done), and Start opens there.
    expect(firstOpenStep(both)).toBe("extra");
  });

  it("all done: Start opens the summary", () => {
    const s = setupStatus(picksRes({ bilateral_strength: ["a"], unilateral_strength: ["b"], upper_press: ["c"] }), goalRes("paused"));
    expect(firstOpenStep(s)).toBe("done");
    expect(setupComplete(s)).toBe(true);
  });

  it("a leg group the team's list does not offer, or the coach locked, counts as done", () => {
    const missing = setupStatus(picksRes({ bilateral_strength: ["a"] }, g("bilateral_strength", "upper_press")), goalRes("approved"));
    expect(missing.legSlots).toEqual(["bilateral_strength"]);
    expect(missing.legsDone).toBe(true);
    const locked = setupStatus(picksRes({ unilateral_strength: ["b"] }, ALL, ["bilateral_strength"]), goalRes("approved"));
    expect(locked.legsDone).toBe(true);
  });

  it("no exercise list: only the goal step and the summary", () => {
    const s = setupStatus({ enabled: false }, goalRes(null));
    expect(setupSteps(s)).toEqual(["goal", "done"]);
    expect(setupComplete(s)).toBe(false);
  });

  it("goal choice not on and no open goal: no goal step", () => {
    const s = setupStatus(picksRes({}), goalRes(null, false));
    expect(setupSteps(s)).toEqual(["legs", "extra", "done"]);
    // A finished plan is not open: the goal step comes back when the player may start a new one.
    expect(setupSteps(setupStatus(picksRes({}), goalRes("completed", true)))[0]).toBe("goal");
  });

  it("nothing applies: no steps, nothing to open", () => {
    const s = setupStatus({ enabled: false }, goalRes(null, false));
    expect(setupSteps(s)).toEqual([]);
    expect(firstOpenStep(s)).toBeNull();
    expect(setupComplete(s)).toBe(true);
  });

  it("no upper body / power offered: no optional step", () => {
    const s = setupStatus(picksRes({}, g("bilateral_strength", "unilateral_strength")), goalRes("approved"));
    expect(setupSteps(s)).toEqual(["goal", "legs", "done"]);
  });
});

describe("Skip the goal (2026-12-06): the goal step is left out until the player starts one", () => {
  it("legs not chosen: only the exercise steps, Start opens the legs", () => {
    const s = withGoalSkipped(setupStatus(picksRes({}), goalRes(null)), true);
    expect(setupSteps(s)).toEqual(["legs", "extra", "done"]);
    expect(firstOpenStep(s)).toBe("legs");
    expect(setupComplete(s)).toBe(false);
  });

  it("legs already chosen: the card is done (it goes away)", () => {
    const s = withGoalSkipped(setupStatus(picksRes({ bilateral_strength: ["a"], unilateral_strength: ["b"] }), goalRes(null)), true);
    expect(setupComplete(s)).toBe(true);
  });

  it("no exercise list: nothing left to set up", () => {
    const s = withGoalSkipped(setupStatus({ enabled: false }, goalRes(null)), true);
    expect(setupSteps(s)).toEqual([]);
    expect(setupComplete(s)).toBe(true);
  });

  it("an open goal wins over a skip remembered on the device", () => {
    const s = withGoalSkipped(setupStatus(picksRes({}), goalRes("approved")), true);
    expect(setupSteps(s)[0]).toBe("goal");
    expect(stepDone("goal", s)).toBe(true);
  });

  it("not skipped: unchanged", () => {
    const base = setupStatus(picksRes({}), goalRes(null));
    expect(withGoalSkipped(base, false)).toBe(base);
  });
});
