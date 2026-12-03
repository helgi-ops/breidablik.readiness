import { describe, it, expect } from "vitest";
import {
  isEstimatedVerdict,
  estimatedMarkerCopy,
  estimatedShare,
} from "../readiness/imputedVerdict";

describe("isEstimatedVerdict", () => {
  it("flags a row written by the imputation job", () => {
    expect(isEstimatedVerdict({ is_imputed: true, imputed_method: "rolling_10d_median" })).toBe(true);
  });

  it("does not flag a real check-in", () => {
    expect(isEstimatedVerdict({ is_imputed: false })).toBe(false);
  });

  // Rows written before the flag existed were real check-ins. Defaulting the
  // other way would retroactively mark historical data as estimated.
  it("treats missing or null provenance as a real check-in", () => {
    expect(isEstimatedVerdict({})).toBe(false);
    expect(isEstimatedVerdict({ is_imputed: null })).toBe(false);
    expect(isEstimatedVerdict(null)).toBe(false);
    expect(isEstimatedVerdict(undefined)).toBe(false);
  });
});

describe("estimatedMarkerCopy", () => {
  it("returns plain-language copy in both languages", () => {
    const en = estimatedMarkerCopy("EN");
    const is = estimatedMarkerCopy("IS");
    expect(en.label).toBe("estimated");
    expect(is.label).toBe("áætlað");
    expect(en.tip.length).toBeGreaterThan(40);
    expect(is.tip.length).toBeGreaterThan(40);
  });

  // Layered read: the label must stay jargon-free; the method may only appear
  // in the tooltip, where a coach goes looking for it.
  it("keeps jargon out of the label but explains the method in the tooltip", () => {
    for (const lang of ["EN", "IS"] as const) {
      const c = estimatedMarkerCopy(lang);
      expect(c.label.toLowerCase()).not.toContain("imputed");
      expect(c.label.toLowerCase()).not.toContain("median");
      expect(c.tip.toLowerCase()).toContain(lang === "EN" ? "median" : "miðgildi");
    }
  });

  it("states in both languages that estimates are excluded from the baseline", () => {
    expect(estimatedMarkerCopy("EN").tip.toLowerCase()).toContain("excluded from his personal baseline");
    expect(estimatedMarkerCopy("IS").tip.toLowerCase()).toContain("grunnlínu");
  });

  it("defaults to English", () => {
    expect(estimatedMarkerCopy().label).toBe("estimated");
  });
});

describe("estimatedShare", () => {
  it("is 0 for an empty squad rather than NaN", () => {
    expect(estimatedShare([])).toBe(0);
  });

  it("computes the share of estimated verdicts", () => {
    // The real 2026-07-20 Breiðablik shape: 21 of 24 verdicts were estimates.
    const rows = [
      ...Array.from({ length: 21 }, () => ({ is_imputed: true })),
      ...Array.from({ length: 3 }, () => ({ is_imputed: false })),
    ];
    expect(estimatedShare(rows)).toBeCloseTo(21 / 24, 5);
  });

  it("is 0 when every player actually checked in", () => {
    expect(estimatedShare([{ is_imputed: false }, {}, { is_imputed: null }])).toBe(0);
  });
});
