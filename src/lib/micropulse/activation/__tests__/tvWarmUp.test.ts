/**
 * The activation core exercises in the "Gym by goal" TV's warm-up (the coach's call, 2026-12-09): Pallof press +
 * reactive, overhead side plank + reactive, overhead plank — in every group's warm-up, never in a player's session.
 */
import { describe, expect, it } from "vitest";
import { activationMenuForTeam, tvWarmUpExercises } from "../catalogue";
import { withWarmUpExtras, type DisplayBlock, type DisplayItem, type GoalDisplay } from "@/lib/micropulse/strengthProgramming/goalDisplay";

const BK = "94b52a06-0b83-48da-8664-639ec3486a0c";

const item = (name: string): DisplayItem => ({
  name, sets: 2, reps: "10", rest: null, load: null, cue: null, goal: false, primer: false, main: false,
  alternatives: [], oneLeg: [], loads: [], loadsNoNumber: 0,
});
const block = (title: string, prep: boolean, names: string[]): DisplayBlock => ({ title, primer: false, prep, items: names.map(item) });
const display = (groups: DisplayBlock[][]): GoalDisplay => ({
  md: "MD-4", season: "maintain", orderLine: "",
  groups: groups.map((blocks, i) => ({ key: i ? "team" : "explosive", label: `g${i}`, members: [], blocks, why: "", weekNote: null, suggestedNote: null })),
});

describe("activation core exercises on the gym TV warm-up", () => {
  it("Breiðablik's menu names the three core exercises, in the menu's order, with their doses", () => {
    const menu = activationMenuForTeam(BK)!;
    expect(menu.slug).toBe("breidablik");
    expect(tvWarmUpExercises(menu).map((e) => [e.name.en, e.dose.en])).toEqual([
      ["Pallof press + reactive", "10 + 5"],
      ["Overhead side plank + reactive", "10 + 5 each side"],
      ["Overhead plank", "10 + 5"],
    ]);
    expect(activationMenuForTeam("other-team")).toBeNull();
  });

  it("go after each group's own warm-up items, shown with their dose line; other blocks unchanged", () => {
    const extras = [{ name: "Pallof press + reactive", dose: "10 + 5" }, { name: "Overhead plank", dose: "10 + 5" }];
    const shared = [block("Warm-up", true, ["Pogo bouncing (warm-up)"]), block("Strength", false, ["Trap-bar deadlift"])];
    const d = display([shared, shared]);
    const out = withWarmUpExtras(d, extras, "EN");
    for (const g of out.groups) {
      expect(g.blocks[0].items.map((i) => [i.name, i.dose ?? null])).toEqual([["Pogo bouncing (warm-up)", null], ["Pallof press + reactive", "10 + 5"], ["Overhead plank", "10 + 5"]]);
      expect(g.blocks[1]).toBe(shared[1]);
    }
    // Pure: the input (and the team blocks groups share) is not changed.
    expect(shared[0].items).toHaveLength(1);
    // Twice is still once.
    expect(withWarmUpExtras(out, extras, "EN").groups[0].blocks[0].items).toHaveLength(3);
  });

  it("a session with no warm-up gets one at the top; a group with no session gets none; no extras, no change", () => {
    const extras = [{ name: "Overhead plank", dose: "10 + 5" }];
    const out = withWarmUpExtras(display([[block("Strength", false, ["Back squat"])], []]), extras, "IS");
    expect(out.groups[0].blocks[0]).toMatchObject({ title: "Upphitun", prep: true });
    expect(out.groups[0].blocks[0].items.map((i) => i.name)).toEqual(["Overhead plank"]);
    expect(out.groups[1].blocks).toEqual([]);
    const d = display([[block("Strength", false, ["Back squat"])]]);
    expect(withWarmUpExtras(d, [], "EN")).toBe(d);
  });
});
