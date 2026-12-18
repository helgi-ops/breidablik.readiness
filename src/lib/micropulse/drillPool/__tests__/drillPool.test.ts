import { describe, expect, it } from "vitest";
import { buildDrillPool, poolEntry, MIN_CLUBS } from "../index";
import type { IntensityDrill, IntensityRun } from "@/lib/micropulse/drillIntensity";

const run = (date: string, hsrPct: number | null, imaPct: number | null): IntensityRun => ({
  date, min: 12, players: 10, sets: 3, pm: {} as IntensityRun["pm"],
  stimulus: { type: "mixed", hsrPct, imaPct, players: 10, missing: 0 },
});
const drill = (over: Partial<IntensityDrill> = {}): IntensityDrill => ({
  id: "secret-id", name: "Breiðablik Rondo Special", code: "P11", category: "possession", kind: "possession",
  lengthM: 41, widthM: 29, areaPerPlayer: 58, drillFormat: "10v10+1", diagramUrl: "/drills/p11.svg",
  runs: [run("2026-12-10", 40, 160), run("2026-12-15", 50, 140)], lastDate: "2026-12-15", minPerRun: 13.4, players: 21,
  avg: {} as IntensityDrill["avg"], plRange: null, peakAvg: null, planned: null,
  measured: { type: "mixed", hsrPct: 45, imaPct: 150, players: 10, missing: 0, runs: 2 }, stimulusRead: null, hitRate: null, pitchFix: null,
  ...over,
} as IntensityDrill);

describe("the shared drill library", () => {
  it("an entry carries the form and dose only — no name, code, picture or id", () => {
    const e = poolEntry(drill(), false)!;
    expect(e).toEqual({
      kind: "possession", sizeClass: "S", players: "10v10+1", pitch: "40 × 30 m", areaPerPlayer: 60, transferAreas: null,
      minPerRun: 13, sets: 3, runs: 2, type: "mixed", hsrPct: 45, imaPct: 150, yours: false,
    });
    const text = JSON.stringify(e);
    for (const leak of ["secret-id", "Rondo", "Breiðablik", "P11", "p11.svg"]) expect(text).not.toContain(leak);
  });

  it("free-text formats, warm-ups and drills with one run stay out", () => {
    expect(poolEntry(drill({ drillFormat: "Blikar 8v8 with keepers" }), false)!.players).toBeNull();
    expect(poolEntry(drill({ kind: "warmup" }), false)).toBeNull();
    expect(poolEntry(drill({ runs: [run("2026-12-10", 40, 160)] }), false)).toBeNull();
  });

  it("closed to a club that does not share, and to everyone below the club minimum", () => {
    const sources = [{ teamId: "a", drills: [drill()] }, { teamId: "b", drills: [drill()] }];
    const notSharing = buildDrillPool({ viewerTeamId: "x", viewerShares: false, sources });
    expect(notSharing.status).toBe("not_sharing");
    expect(notSharing.entries).toHaveLength(0);
    const few = buildDrillPool({ viewerTeamId: "a", viewerShares: true, sources });
    expect(few.status).toBe("too_few_clubs");
    expect(few.entries).toHaveLength(0);
    expect(few.verdict.en).toContain(`${MIN_CLUBS} other clubs`);
  });

  it("open with enough clubs; the reader's own drills are marked, no club is named", () => {
    const sources = ["a", "b", "c", "d"].map((teamId) => ({ teamId, drills: [drill(), drill({ kind: "ssg", category: "ssg", areaPerPlayer: 150, drillFormat: "8v8" })] }));
    const r = buildDrillPool({ viewerTeamId: "a", viewerShares: true, sources });
    expect(r.status).toBe("open");
    expect(r.entries).toHaveLength(8);
    expect(r.entries.filter((e) => e.yours)).toHaveLength(2);
    expect(r.verdict.en).toBe("6 drills from 3 other clubs, each with its measured dose in match units.");
    expect(JSON.stringify(r)).not.toMatch(/"teamId"|"a"|"b"|"c"|"d"/);
    // Three sharing clubs in all = only two others: still closed.
    expect(buildDrillPool({ viewerTeamId: "a", viewerShares: true, sources: sources.slice(0, 3) }).status).toBe("too_few_clubs");
  });
});
