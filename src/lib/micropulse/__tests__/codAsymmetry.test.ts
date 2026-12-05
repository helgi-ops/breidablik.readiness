import { describe, it, expect } from "vitest";
import { asymPct, codFlag, favoredSide, codFootednessNote, codTotals } from "../codAsymmetry";

describe("codAsymmetry helpers (MicroPulse CoD lines · Havanecz 2026)", () => {
  it("asymPct is the gap as a % of the larger side; null with no volume", () => {
    expect(asymPct(100, 100)).toBe(0);
    expect(asymPct(100, 85)).toBeCloseTo(15, 5);
    expect(asymPct(0, 0)).toBeNull();
  });

  it("codFlag follows MicroPulse's thresholds (9/15/18)", () => {
    expect(codFlag(null)).toBe("no_data");
    expect(codFlag(5)).toBe("ok");
    expect(codFlag(9)).toBe("watch");
    expect(codFlag(15)).toBe("concern");
    expect(codFlag(18)).toBe("high");
  });

  it("favoredSide is 'balanced' below the watch threshold, else the heavier side", () => {
    expect(favoredSide(100, 100)).toBe("balanced");
    expect(favoredSide(100, 104)).toBe("balanced"); // < 9%
    expect(favoredSide(100, 130)).toBe("right");
    expect(favoredSide(130, 100)).toBe("left");
  });

  it("footedness note names the dominant foot, cites Havanecz, and flags on magnitude not direction", () => {
    const flagged = codFootednessNote("right", 200, 100); // right-footed, 50% lean — flagged
    expect(flagged.en).toContain("right-footed");
    expect(flagged.en).toMatch(/Havanecz/);
    expect(flagged.en).toMatch(/MicroPulse flags/); // magnitude is the flag
    const balanced = codFootednessNote("left", 100, 100);
    expect(balanced.en).toMatch(/balanced/i);
    const noFoot = codFootednessNote(null, 200, 100);
    expect(noFoot.en).toMatch(/not set/i);
  });
});

describe("codTotals (enough cuts, missing side ≠ 0)", () => {
  it("Ívar's four days: a missing right side is skipped, and 10 / 4 cuts are too few to read a gap", () => {
    const t = codTotals([{ left: 7, right: null }, { left: 1, right: 1 }, { left: 2, right: 2 }, { left: 7, right: 1 }]);
    expect(t).toEqual({ left: 10, right: 4, enough: false, pct: null });
  });
  it("reads the % from 20 cuts on the busier side", () => {
    expect(codTotals([{ left: 20, right: 16 }]).pct).toBe(20);
    expect(codTotals([{ left: 19, right: 10 }]).pct).toBeNull();
  });
});
