import { describe, expect, it } from "vitest";
import {
  collectProgrammeSwappable,
  matchProgrammeLine,
  overlayProgrammeSwaps,
  palettePoolOf,
  programmeSwapOptions,
} from "../programmeSwap";
import { EXERCISES_BY_ID } from "../exerciseLibrary";

const id = (line: string) => matchProgrammeLine(line)?.exerciseId ?? null;

describe("matchProgrammeLine", () => {
  it("finds the library exercise behind the coach's labels and dose text", () => {
    expect(id("1) Jump Shrugs — CLUSTER: 2 reps × 3 sett (20 sek intra-set hvíld)")).toBe("ex_jump_shrug");
    expect(id("• Trap Bar Deadlift — 2 × 3")).toBe("ex_trap_bar_dl");
    expect(id("A1. Trap Bar Deadlift — 1 rep @ 55–80%")).toBe("ex_trap_bar_dl");
    expect(id("Trap-bar DL 2–3×3 @ ~0.45–0.70 m/s (VL ≤20%)")).toBe("ex_trap_bar_dl");
    expect(id("C. Hip Thrust 10 reps x 2 sets")).toBe("ex_hip_thrust");
    expect(id("3) DB Snatch — CLUSTER: 2 reps/arm × 3 sett")).toBe("ex_db_snatch");
    expect(id("• RFESS — 2 × 3 / fót")).toBe("ex_bulgarian_ss");
    expect(id("4) ISO Mid-Thigh Pull — 1 sek × 10 reps")).toBe("ex_imtp_iso");
    expect(id("A. Mid-Thigh Pull · 6 sett × (1+1+1) cluster")).toBe("ex_mid_thigh_pull_dynamic");
    expect(id("• Box Jumps")).toBe("ex_box_jump");
    expect(id("2b Pull-ups – 5 reps")).toBe("ex_pull_up");
  });

  it("knows the hamstring and Copenhagen holds (added 2026-12-06)", () => {
    expect(id("Hamstring ISO — 2 × 5 sek / fót")).toBe("ex_hamstring_iso");
    expect(id("Hamstring ISO (Nordic hold) 10 sek × 3")).toBe("ex_hamstring_iso");
    expect(id("Hamstring Iso 10 sec x 2")).toBe("ex_hamstring_iso");
    expect(id("ISO hamstring (short) 2×5s")).toBe("ex_hamstring_iso");
    expect(id("Copenhagen ISO — 2 × 5 sek / fót")).toBe("ex_copenhagen_iso");
    expect(id("ISO adductor / Copenhagen — 2 × 20–30 sek / fót")).toBeNull();
    expect(id("Hamstring MET — 2 × 5 sek samdráttur")).toBeNull();
  });

  it("reads the coach's \"Adductor ISO\" as the squeeze, and \"Adductor ISO (Copenhagen)\" as the Copenhagen hold", () => {
    expect(id("Adductor Plate Squeeze — 3 × 10 sek")).toBe("ex_adductor_squeeze");
    expect(id("Adductor squeeze 10 sek × 3")).toBe("ex_adductor_squeeze");
    expect(id("Adductor ISO — 2 × 10 sek / fót")).toBe("ex_adductor_squeeze");
    expect(id("Adductor Iso 10 sec x 2")).toBe("ex_adductor_squeeze");
    expect(id("ISO adductor (short): 2×5–10 sek (ef þörf)")).toBe("ex_adductor_squeeze");
    expect(id("ISO adductor: 20–30 sek (ef þörf)")).toBe("ex_adductor_squeeze");
    expect(id("ISO adductor / Copenhagen — 2 × 20–30 sek / fót")).toBeNull();
    expect(id("Adductor MET — 2 × 5 sek samdráttur")).toBeNull();
    const cph = "Adductor ISO (Copenhagen) 10 sek × 3/hlið";
    const m = matchProgrammeLine(cph)!;
    expect(m.exerciseId).toBe("ex_copenhagen_iso");
    expect(cph.slice(m.start, m.end)).toBe("Adductor ISO (Copenhagen)");
    expect(programmeSwapOptions("ex_copenhagen_iso", new Set()).map((o) => o.id)).toEqual(["ex_adductor_squeeze"]);
    expect(programmeSwapOptions("ex_adductor_squeeze", new Set())).toEqual([]);
  });

  it("gives no swap to notes, rest lines, choice lines and unknown exercises", () => {
    for (const line of [
      "Total time: ~12–16 mín",
      "2–3 mín hvíld milli para · 3 sett",
      "Veldu 1 primer leið:",
      "Trap-bar DL eða RFESS 3×3 @ ~0.45–0.65 m/s",
      "A2. Box Jump / Broad Jump — 1 rep",
      "Moye Start — 1 rep each leg × 2",
      "B1. Heavy: TrapBar Deadlift 3 reps",
      "Stoppa ef velocity ↓ >10%",
      "",
    ]) expect(id(line)).toBeNull();
    expect(matchProgrammeLine({ name: "Jump shrug" })).toBeNull();
  });

  it("marks only the name, so the dose text stays", () => {
    const line = "1) Jump Shrugs — CLUSTER: 2 reps × 3 sett";
    const m = matchProgrammeLine(line)!;
    expect(line.slice(m.start, m.end)).toBe("Jump Shrugs");
  });
});

describe("programmeSwapOptions", () => {
  it("offers the curated alternatives, strictly inside the palette when one is set", () => {
    const all = programmeSwapOptions("ex_jump_shrug", new Set()).map((o) => o.id);
    expect(all).toEqual(EXERCISES_BY_ID.get("ex_jump_shrug")!.alternatives);
    const inPalette = programmeSwapOptions("ex_jump_shrug", new Set(["ex_mid_thigh_pull_dynamic", "ex_trap_bar_dl"])).map((o) => o.id);
    expect(inPalette).toEqual(["ex_mid_thigh_pull_dynamic"]);
    expect(programmeSwapOptions("ex_jump_shrug", new Set(["ex_trap_bar_dl"]))).toEqual([]);
    expect(programmeSwapOptions("nope", new Set())).toEqual([]);
  });

  it("reads the palette from any slot", () => {
    expect([...palettePoolOf({ power: ["a", "b"], lower_bi: ["c"], junk: "x" })]).toEqual(["a", "b", "c"]);
    expect(palettePoolOf(null).size).toBe(0);
  });
});

describe("swaps shown at read time", () => {
  const structure = [
    { block: "Primer", items: ["1) Jump Shrugs — CLUSTER: 2 reps × 3 sett", "Total time: ~12 mín"] },
    { block: "Strength", items: ["• Trap Bar Deadlift — 2 × 3"] },
  ];

  it("lists the swappable lines with options, and shows a swap with the dose kept", () => {
    const before = collectProgrammeSwappable(structure, [], new Set());
    expect(before.map((s) => [s.block, s.position, s.exerciseId, s.swapped])).toEqual([
      ["Primer", 0, "ex_jump_shrug", false],
      ["Strength", 0, "ex_trap_bar_dl", false],
    ]);

    const swaps = [{ block: "Primer", position: 0, from: "ex_jump_shrug", to: "ex_mid_thigh_pull_dynamic" }];
    const shown = overlayProgrammeSwaps(structure, swaps) as typeof structure;
    expect(shown[0].items[0]).toBe("1) Mid-thigh pull (dynamic) — CLUSTER: 2 reps × 3 sett");
    expect(shown[0].items[1]).toBe("Total time: ~12 mín");
    expect(shown[1]).toBe(structure[1]);

    const after = collectProgrammeSwappable(structure, swaps, new Set());
    const primer = after.find((s) => s.block === "Primer")!;
    expect(primer.swapped).toBe(true);
    expect(primer.exerciseId).toBe("ex_mid_thigh_pull_dynamic");
    expect(primer.originId).toBe("ex_jump_shrug");
    expect(primer.alternatives[0].id).toBe("ex_jump_shrug");
    expect(primer.alternatives.some((a) => a.id === "ex_mid_thigh_pull_dynamic")).toBe(false);
  });

  it("ignores a swap whose line no longer names the exercise (the coach edited the programme)", () => {
    const swaps = [{ block: "Primer", position: 0, from: "ex_trap_bar_dl", to: "ex_rdl" }];
    expect(overlayProgrammeSwaps(structure, swaps)).toEqual(structure);
    expect(collectProgrammeSwappable(structure, swaps, new Set()).every((s) => !s.swapped)).toBe(true);
  });
});
