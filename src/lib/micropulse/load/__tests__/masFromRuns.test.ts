import { describe, it, expect } from "vitest";
import { masRunSource, runSourceForMinutes, masRunFromFitnessTest, masRunFromRunningTest, newestMasRun } from "../masFromRuns";

describe("masFromRuns", () => {
  it("names a registry MAS run by its test, and nothing else", () => {
    expect(masRunSource("mas_run_4min")).toBe("run_4min");
    expect(masRunSource("mas_tt_1000_shuttle")).toBe("tt_1000_shuttle");
    expect(masRunSource("mas_vameval")).toBeNull();
    expect(masRunSource("nope")).toBeNull();
  });

  it("names an older running-test row by its length", () => {
    expect(runSourceForMinutes(4)).toBe("run_4min");
    expect(runSourceForMinutes(5)).toBe("run_5min");
    expect(runSourceForMinutes(6)).toBe("run_6min");
  });

  it("the NEWEST test sets MAS, not the longest run", () => {
    const old6 = masRunFromFitnessTest("mas_run_6min", 1600, "2026-09-01"); // 16.0
    const new4 = masRunFromFitnessTest("mas_run_4min", 1015, "2026-11-20"); // 15.2
    const mid1000 = masRunFromFitnessTest("mas_tt_1000_shuttle", 210, "2026-10-10"); // 17.1
    expect(newestMasRun([old6, mid1000, new4])).toEqual({ masKmh: 15.2, source: "run_4min", date: "2026-11-20" });
    expect(newestMasRun([old6, mid1000])).toEqual({ masKmh: 17.1, source: "tt_1000_shuttle", date: "2026-10-10" });
  });

  it("reads the running-test store as average speed; bad rows and an undated row lose", () => {
    const rt = masRunFromRunningTest(240, 1015, null); // 15.2, undated
    expect(rt).toEqual({ masKmh: 15.2, source: "run_4min", date: null });
    expect(masRunFromRunningTest(0, 1000, "2026-01-01")).toBeNull();
    expect(newestMasRun([rt, masRunFromFitnessTest("mas_tt_2000", 450, "2026-01-01")])?.source).toBe("tt_2000");
    expect(newestMasRun([])).toBeNull();
  });
});
