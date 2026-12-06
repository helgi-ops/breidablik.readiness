import { describe, it, expect } from "vitest";
import { strengthSessionToTodayStructure } from "../toTodayStructure";
import type { StrengthSession } from "../types";

/**
 * The converter is the contract that makes "coach sent = player sees": its
 * output MUST be the exact shape the player Today card renders —
 *   [{ block: string, items: [{ name, sets, reps, rest, method?, note? }] }]
 * (consumed by buildSessionBlocks → blockItemToRawString in PlayerClient).
 */

function makeSession(overrides: Partial<StrengthSession> = {}): StrengthSession {
  return {
    playerId: "p1",
    playerName: "Test Player",
    mdContext: "MD-1",
    templateId: "md1-primer-v1",
    durationMin: 22,
    vbtAutoRegulated: false,
    isCompressed: false,
    blocks: [
      {
        id: "prep",
        titleEN: "Movement Prep",
        titleIS: "Upphitun",
        type: "PREP",
        exercises: [
          {
            exerciseId: "leg-swings",
            nameEN: "Leg Swings",
            nameIS: "Fótasveiflur",
            category: "MOVEMENT_PREP",
            dose: { sets: 1, reps: "10/side", intensity: "RPE 3", rest: "0s", cue: "controlled" },
          },
        ],
      },
      {
        id: "primer",
        titleEN: "Power Primer",
        titleIS: "Kraftvakning",
        type: "POWER_PRIMER",
        exercises: [
          {
            exerciseId: "trap-bar-jump",
            nameEN: "Trap-Bar Jump",
            nameIS: "Trap-bar stökk",
            category: "BALLISTIC",
            dose: { sets: 4, reps: "3", intensity: "30% 1RM", rest: "90s" },
            modificationReason: "Swapped from depth jump — sore quads",
          },
        ],
      },
      // Empty block must be dropped.
      { id: "empty", titleEN: "Empty", titleIS: "Tómt", type: "ACCESSORY", exercises: [] },
    ],
    appliedAdaptations: [],
    summaryEN: "MD-1 primer",
    summaryIS: "MD-1 kraftvakning",
    confidence: 0.8,
    ...overrides,
  };
}

describe("strengthSessionToTodayStructure", () => {
  it("produces the Today card structure shape (block + items)", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "EN");
    expect(out).toHaveLength(2); // empty block dropped
    expect(out[0].block).toBe("Movement Prep");
    expect(out[1].block).toBe("Power Primer");
    const primer = out[1].items[0];
    expect(primer.name).toBe("Trap-Bar Jump");
    expect(primer.sets).toBe(4);
    expect(primer.reps).toBe("3");
    expect(primer.rest).toBe("90s");
  });

  it("carries intensity+cue as method and modificationReason as note (the 'why')", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "EN");
    const prep = out[0].items[0];
    expect(prep.method).toBe("RPE 3 · controlled");
    const primer = out[1].items[0];
    expect(primer.method).toBe("30% 1RM"); // no cue → intensity only
    expect(primer.note).toBe("Swapped from depth jump — sore quads");
  });

  it("IS: block titles in Icelandic, exercise names stay English (the coach's call, 2026-12-05)", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "IS");
    expect(out[0].block).toBe("Upphitun");
    expect(out[1].items[0].name).toBe("Trap-Bar Jump");
  });

  it("drops blocks with no exercises", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "EN");
    expect(out.some((b) => b.block === "Empty")).toBe(false);
  });

  it("prepends ONE Corrective (movement screen) block from session.correctives — one merged structure", () => {
    const out = strengthSessionToTodayStructure(makeSession({
      correctives: [{
        slug: "clamshell", nameEN: "Clamshell (banded)", nameIS: "Skel (teygja)",
        doseEN: "2–3 × 12–15 / side", doseIS: "2–3 × 12–15 / hlið",
        cueEN: "Heels together, don't rock the pelvis.", cueIS: "Hælar saman.",
        sourceNoteEN: "Movement screen (2026-09-01) · re-screen in ~5 wks", sourceNoteIS: "Hreyfiskimun",
      }],
    }), "EN");
    // Corrective leads; strength blocks follow — all in one structure.
    expect(out[0].block).toBe("Corrective (movement screen)");
    expect(out).toHaveLength(3); // corrective + prep + primer (empty dropped)
    const c = out[0].items[0];
    expect(c.name).toBe("Clamshell (banded)");
    expect(c.reps).toBe("2–3 × 12–15 / side"); // dose as reps
    expect(c.method).toBe("Heels together, don't rock the pelvis."); // cue as method
    expect(c.note).toMatch(/re-screen/); // screen provenance as note
  });

  it("no correctives → no corrective block (backwards-compatible)", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "EN");
    expect(out.some((b) => b.block.startsWith("Corrective"))).toBe(false);
  });

  it("stamps exerciseId + safe alternatives for real library exercises (anchors the player swap)", () => {
    const out = strengthSessionToTodayStructure(makeSession({
      blocks: [{
        id: "power", titleEN: "Power", titleIS: "Afl", type: "POWER_PRIMER",
        exercises: [{
          exerciseId: "ex_box_jump", nameEN: "Box Jump", nameIS: "Kassastökk",
          category: "PLYOMETRIC", dose: { sets: 3, reps: "3", intensity: "BW", rest: "90s" },
        }],
      }],
    }), "EN");
    const item = out[0].items[0];
    expect(item.exerciseId).toBe("ex_box_jump");
    expect(Array.isArray(item.alternatives)).toBe(true);
    expect((item.alternatives ?? []).length).toBeGreaterThan(0);
    // Alternatives never include the exercise itself.
    expect((item.alternatives ?? []).some((a) => a.id === "ex_box_jump")).toBe(false);
  });

  it("restricts swap alternatives to the coach's palette (drops picks the coach didn't choose)", () => {
    // ex_jump_shrug's library alternatives are Hang high pull + Mid-thigh pull (dynamic).
    const block = {
      id: "power", titleEN: "Power", titleIS: "Afl", type: "POWER_PRIMER" as const,
      exercises: [{ exerciseId: "ex_jump_shrug", nameEN: "Jump shrug", nameIS: "Jump shrug", category: "EXPLOSIVE_OLYMPIC" as const, dose: { sets: 3, reps: "3", intensity: "explosive", rest: "2 min" } }],
    };
    // Palette includes Mid-thigh pull but NOT Hang high pull → only Mid-thigh pull is offered.
    const scoped = strengthSessionToTodayStructure(makeSession({ blocks: [block], teamPalette: { power_explosive: ["ex_mid_thigh_pull_dynamic"] } }), "EN");
    const alts = scoped[0].items[0].alternatives ?? [];
    expect(alts.map((a) => a.id)).toEqual(["ex_mid_thigh_pull_dynamic"]);
    expect(alts.some((a) => a.id === "ex_hang_high_pull")).toBe(false);

    // No palette → the full safe list (both) is offered.
    const open = strengthSessionToTodayStructure(makeSession({ blocks: [block] }), "EN");
    expect((open[0].items[0].alternatives ?? []).length).toBe(2);
  });

  it("STRICT: palette set but no safe alternative in it → NO swap offered (never leaks an unapproved exercise)", () => {
    // ex_box_jump's safe alternatives are Broad jump + Depth jump. The palette
    // has neither (only IMTP) → the intersection is empty, so no swap at all.
    // Regression guard for the "Iso squat 90° / Broad jump" leak.
    const block = {
      id: "power", titleEN: "Power", titleIS: "Afl", type: "POWER_PRIMER" as const,
      exercises: [{ exerciseId: "ex_box_jump", nameEN: "Box Jump", nameIS: "Kassastökk", category: "PLYOMETRIC" as const, dose: { sets: 3, reps: "3", intensity: "BW", rest: "90s" } }],
    };
    const out = strengthSessionToTodayStructure(makeSession({ blocks: [block], teamPalette: { isometric: ["ex_imtp_iso"] } }), "EN");
    expect(out[0].items[0].exerciseId).toBe("ex_box_jump"); // still anchored
    expect(out[0].items[0].alternatives).toBeUndefined(); // but no swap options

    // And when ONE of the two safe alternatives is in the palette, only that one
    // is offered (Box jump → Depth jump only; Broad jump excluded).
    const partial = strengthSessionToTodayStructure(makeSession({ blocks: [block], teamPalette: { power_explosive: ["ex_depth_jump"] } }), "EN");
    const alts = partial[0].items[0].alternatives ?? [];
    expect(alts.map((a) => a.id)).toEqual(["ex_depth_jump"]);
  });

  it("unknown / corrective ids carry NO exerciseId or alternatives (no swap offered)", () => {
    const out = strengthSessionToTodayStructure(makeSession(), "EN");
    // makeSession uses non-library ids → nothing to anchor a swap to.
    for (const b of out) for (const it of b.items) {
      expect(it.exerciseId).toBeUndefined();
      expect(it.alternatives).toBeUndefined();
    }
  });
});

describe("strengthSessionToTodayStructure — coach's bar-speed method (Weakley et al. 2021, Table 5)", () => {
  const blockEmphasis = {
    goalKey: "transmute" as const,
    blockLabel: { en: "Transmutation", is: "Umbreyting" },
    quality: { en: "Strength–power", is: "Styrkur–kraftur" },
    intent: { en: "3–5 × 3–5", is: "3–5 × 3–5" },
    applied: { en: "", is: "" },
    cite: "x",
    vbt: { method: "fixed_set_vl_rep_cap" as const, velocityLossPct: 10, repCap: 5 },
  };

  it("rides only on blocks with main lifts, localised", () => {
    const out = strengthSessionToTodayStructure(makeSession({ blockEmphasis }), "EN");
    expect(out[0].vbt).toBeUndefined(); // movement prep
    expect(out[1].vbt?.headline).toBe("Stop the set when bar speed drops 10% from your fastest rep."); // ballistic
    const is = strengthSessionToTodayStructure(makeSession({ blockEmphasis }), "IS");
    expect(is[1].vbt?.headline).toContain("stangarhraðinn fellur um 10%");
  });

  it("puts the block rule on the first main block, never on the warm-up", () => {
    const out = strengthSessionToTodayStructure(makeSession({ blockEmphasis }), "EN");
    expect(out[0].prescription).toBeUndefined(); // movement prep
    expect(out[1].prescription).toBe("Strength–power · 3–5 × 3–5");
    const prepOnly = makeSession({ blockEmphasis });
    prepOnly.blocks = prepOnly.blocks.filter((b) => b.type === "PREP");
    expect(strengthSessionToTodayStructure(prepOnly, "EN").some((b) => b.prescription)).toBe(false);
  });

  it("is hidden when the day's dose does not follow the block", () => {
    const accum = { ...blockEmphasis, pct1rm: { en: "65–80% 1RM", is: "65–80% 1RM" }, intent: { en: "3–4 × 8–12, moderate load", is: "3–4 × 8–12, hófleg þyngd" } };
    // The fixture's main lift is 4 × 3 at 30% 1RM: outside 65–80% and 8–12 reps.
    expect(strengthSessionToTodayStructure(makeSession({ blockEmphasis: accum }), "EN").some((b) => b.prescription)).toBe(false);
  });

  it("is absent without a coach rule", () => {
    const { vbt: _drop, ...noVbt } = blockEmphasis;
    void _drop;
    const out = strengthSessionToTodayStructure(makeSession({ blockEmphasis: noVbt }), "EN");
    expect(out.every((b) => b.vbt === undefined)).toBe(true);
  });
});
