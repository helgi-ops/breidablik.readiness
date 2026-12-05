import { describe, it, expect } from "vitest";
import { runningProfileRead, symmetryRead } from "../profileBlocks";
import { dominantPattern } from "../strengthTestSignals";
import type { SquadAsrRow } from "@/lib/micropulse/load/squadAsr";
import type { RtpLimbStrengthTest } from "@/lib/micropulse/rtp/types";

const asrRow = (o: Partial<SquadAsrRow>): SquadAsrRow => ({
  playerId: "a", name: "A", masKmh: 16, masSource: null, masLabel: null, masEstimated: false, masDate: "2026-08-17",
  mssKmh: 32, mssSource: "gps_season_max", asrKmh: 16, at25: 20, at50: 24, at75: 28, percentile: 50,
  profile: { en: "balanced", is: "í jafnvægi" }, confidence: null, missing: null, ...o,
});

const limb = (o: Partial<RtpLimbStrengthTest>): RtpLimbStrengthTest => ({
  device: "nordbord", testType: "Nordic", label: "Nordic hamstring", bodyRegion: "Hamstring", direction: null, testDate: "2026-06-01",
  leftN: 300, rightN: 350, avgLeftN: null, avgRightN: null, maxRfdLeftNS: null, maxRfdRightNS: null,
  asymmetryPct: 14.3, asymmetrySide: "left", lsiPct: null, status: "CAUTION", history: [], ...o,
});

describe("runningProfileRead", () => {
  it("leads with the speed reserve and the squad median", () => {
    const r = runningProfileRead({ row: asrRow({}), medianAsr: 15.8, withAsr: 17, citation: "Sandford 2019" }, false)!;
    expect(r.verdict).toBe("Speed reserve 16.0 km/h (balanced).");
    expect(r.facts).toEqual(["Top speed 32.0 − MAS 16.0 km/h.", "Squad median 15.8 km/h (17 players)."]);
  });
  it("says what is missing instead of a number", () => {
    const r = runningProfileRead({ row: asrRow({ asrKmh: null, masKmh: null, missing: "no_mas" }), medianAsr: 15.8, withAsr: 17, citation: "" }, true)!;
    expect(r.verdict).toBe("Enginn hraðaforði enn (ekkert MAS-próf).");
  });
  it("is silent without a row", () => {
    expect(runningProfileRead(null, false)).toBeNull();
  });
});

describe("symmetryRead", () => {
  it("names tests over the 15 % line and keeps each test's own word", () => {
    const r = symmetryRead({ cmj: null, limbStrength: [limb({}), limb({ label: "Hip adduction (groin)", asymmetryPct: 18.2, status: "FLAG" })] }, false)!;
    expect(r.verdict).toBe("Larger left–right gap: Hip adduction (groin) (18.2 %).");
    expect(r.rows[0][1]).toBe("14.3 % · 10–15 % · 2026-06-01");
  });
  it("reports no large gap when every strength test is under 15 %", () => {
    const r = symmetryRead({ cmj: null, limbStrength: [limb({ asymmetryPct: 4, status: "PASS" })] }, true)!;
    expect(r.verdict).toBe("Ekkert styrkpróf yfir 15 % mun á milli hliða (1 próf).");
  });
  it("is silent without any left–right number", () => {
    expect(symmetryRead({ cmj: null, limbStrength: [] }, false)).toBeNull();
  });
});

describe("field tests in the side blocks", () => {
  const field = {
    sprint10: { value: 1.74, date: "2026-11-20", source: "Test day" },
    sprint30: { value: 4.12, date: "2026-11-20", source: "Test day" },
    cod505: { left: 2.3, right: 2.42, mean: 2.36, date: "2026-11-20" },
    split10to30: null,
    codDeficit: null,
  };
  it("adds the sprint rows under the speed reserve", () => {
    const r = runningProfileRead({ row: asrRow({}), medianAsr: 15.8, withAsr: 17, citation: "" }, false, field)!;
    expect(r.rows.slice(-2)).toEqual([["10 m sprint", "1.74 s · 2026-11-20"], ["30 m sprint", "4.12 s · 2026-11-20"]]);
  });
  it("shows the sprints even without a speed reserve", () => {
    const r = runningProfileRead(null, true, field)!;
    expect(r.verdict).toBe("Enginn hraðaforði enn (vantar MAS og topphraða).");
    expect(r.rows[0]).toEqual(["10 m sprettur", "1,74 s · 2026-11-20"]);
  });
  it("505: the left–right gap as % of the slower side, with the quicker side named, no band", () => {
    const r = symmetryRead(null, false, field)!;
    // |2.30 − 2.42| / 2.42 = 4.96 %
    expect(r.rows[0]).toEqual(["505", "L 2.30 · R 2.42 s · 5.0 % · quicker off the left · 2026-11-20"]);
    expect(r.verdict).toBe("Left–right gap on the 505: 5.0 %.");
  });
  it("10 → 30 m: a row with the split, the two times it came from and the average speed", () => {
    const split = { value: 2.38, kmh: 30.3, sprint10: 1.74, sprint30: 4.12, date: "2026-11-20" };
    expect(runningProfileRead(null, false, { ...field, split10to30: split })!.rows[2])
      .toEqual(["10 → 30 m (the speed stretch)", "2.38 s (4.12 − 1.74) · average 30.3 km/h · 2026-11-20"]);
    expect(runningProfileRead(null, true, { ...field, split10to30: split })!.rows[2])
      .toEqual(["Frá 10 að 30 m (hraðakaflinn)", "2,38 s (4,12 − 1,74) · meðalhraði 30,3 km/h · 2026-11-20"]);
  });
  it("COD deficit: a row with both numbers it came from, cited", () => {
    const r = runningProfileRead(null, false, { ...field, codDeficit: { value: 0.62, cod505: 2.36, sprint10: 1.74, date: "2026-11-20" } })!;
    expect(r.rows.at(-1)).toEqual(["Time lost turning (505 − 10 m)", "0.62 s (2.36 − 1.74) · 2026-11-20"]);
    expect(r.footnote).toContain("Nimphius 2016 (COD deficit)");
  });
  it("cites the sprint and 505 papers only when those tests are on record", () => {
    expect(runningProfileRead(null, false, field)!.footnote).toContain("Haugen & Buchheit 2016");
    expect(symmetryRead(null, false, field)!.footnote).toContain("Nimphius 2016 · Stewart 2014");
    const noField = runningProfileRead({ row: asrRow({}), medianAsr: 15.8, withAsr: 17, citation: "Sandford 2019" }, false)!;
    expect(noField.footnote).not.toContain("Haugen");
  });
});

describe("dominantPattern", () => {
  it("picks the squad's most-tested hip angle", () => {
    expect(dominantPattern([{ movement_pattern: "Hip AD/AB - 60" }, { movement_pattern: "Hip AD/AB - 60" }, { movement_pattern: "Hip AD/AB - 45" }])).toBe("Hip AD/AB - 60");
    expect(dominantPattern([])).toBeNull();
  });
});
