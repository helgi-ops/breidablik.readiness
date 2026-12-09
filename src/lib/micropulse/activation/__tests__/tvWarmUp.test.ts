/**
 * The activation core exercises in the "Gym by goal" TV's warm-up (the coach's call, 2026-12-09): Pallof press +
 * reactive, overhead side plank + reactive, overhead plank — in every group's warm-up, never in a player's session.
 */
import { describe, expect, it } from "vitest";
import { activationMenuForTeam, tvWarmUpExercises } from "../catalogue";
import { splitShared, withWarmUpExtras, type DisplayBlock, type DisplayItem, type GoalDisplay } from "@/lib/micropulse/strengthProgramming/goalDisplay";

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

describe("what every group does the same is shown once (splitShared, 2026-12-09)", () => {
  const warm = block("Warm-up", true, ["Pogo bouncing (warm-up)", "Pallof press + reactive"]);
  const primer: DisplayBlock = { ...block("Primer: IMTP", false, ["IMTP"]), primer: true };
  const own = (n: string) => block("Contrast", false, [n]);
  const cph = block("Copenhagen", false, ["Copenhagen adduction"]);

  it("the shared warm-up and primer go to the top, the shared last blocks to the bottom; the columns keep their own", () => {
    const out = splitShared(display([[warm, primer, own("Trap-bar deadlift"), cph], [warm, primer, own("Back squat"), cph]]));
    expect(out.shared?.before.map((b) => b.title)).toEqual(["Warm-up", "Primer: IMTP"]);
    expect(out.shared?.after.map((b) => b.title)).toEqual(["Copenhagen"]);
    expect(out.groups.map((g) => g.blocks.map((b) => b.items[0].name))).toEqual([["Trap-bar deadlift"], ["Back squat"]]);
  });

  it("one group differing keeps the block in the columns; only a warm-up or primer goes to the top", () => {
    const otherPrimer: DisplayBlock = { ...primer, items: [{ ...primer.items[0], sets: 1 }] };
    const out = splitShared(display([[warm, primer, own("A")], [warm, otherPrimer, own("B")]]));
    expect(out.shared?.before.map((b) => b.title)).toEqual(["Warm-up"]);
    expect(out.groups.map((g) => g.blocks.map((b) => b.title))).toEqual([["Primer: IMTP", "Contrast"], ["Primer: IMTP", "Contrast"]]);
    // A shared strength block first is not a warm-up: it stays in the columns.
    const lead = splitShared(display([[own("X"), own("A")], [own("X"), own("B")]]));
    expect(lead.shared).toBeUndefined();
  });

  it("every group keeps one block of its own; one group or none shared: unchanged", () => {
    const same = splitShared(display([[warm, own("A")], [warm, own("A")]]));
    expect(same.shared?.before.map((b) => b.title)).toEqual(["Warm-up"]);
    expect(same.groups.every((g) => g.blocks.length === 1)).toBe(true);
    const one = display([[warm, own("A")]]);
    expect(splitShared(one)).toBe(one);
    const none = display([[own("A")], [own("B")]]);
    expect(splitShared(none)).toBe(none);
    // A group with no session stays empty and does not stop the others sharing.
    const withEmpty = splitShared(display([[warm, own("A")], [warm, own("B")], []]));
    expect(withEmpty.shared?.before).toHaveLength(1);
    expect(withEmpty.groups[2].blocks).toEqual([]);
  });
});
