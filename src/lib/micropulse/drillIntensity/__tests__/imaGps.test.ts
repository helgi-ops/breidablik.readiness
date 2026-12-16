import { describe, it, expect } from "vitest";
import type { IntensityDrill } from "../index";
import type { StimulusPlayer, StimulusRead } from "../stimulus";
import { classifyStimulus } from "../stimulus";
import { drillsImaGps, gpsAlone, runImaGps } from "../imaGps";

const read = (hsrPct: number | null, imaPct: number | null, o: Partial<StimulusRead> = {}): StimulusRead => ({
  type: classifyStimulus(hsrPct, imaPct), hsrPct, imaPct, imaPerMin: imaPct == null ? null : 2.4, players: 8, missing: 0,
  imaParts: { accel: 0.4, decel: 0.4, cod: 1.6 }, mPerIma: 58, matchMPerIma: 88, ...o,
});
const player = (playerId: string, hsrPct: number | null, imaPct: number | null, resting = false) => ({ playerId, resting, hsrPct, imaPct } as StimulusPlayer);
const per = { hsr: 6.4, matchHsr: 8.8, matchIma: 1.4 };

describe("runImaGps", () => {
  it("says what GPS alone would have said and what IMA adds, type by type", () => {
    const t = (h: number, a: number) => runImaGps(read(h, a), per, [])?.text.en ?? "";
    expect(t(77, 180)).toContain("GPS alone would have called it locomotive (77% of a match).");
    expect(t(77, 180)).toContain("That is why it is mixed.");
    expect(t(152, 108)).toContain("IMA doesn't change it");
    expect(t(24, 370)).toContain("can't tell a hard drill from an easy one");
    expect(t(24, 370)).toContain("mechanical and not light");
    expect(t(2, 144)).toContain("so it is light");
    expect(t(46, 189)).toContain("the starts, stops and turns more than the running");
    expect(t(45, 129)).toContain("neither side stood out");
  });

  it("puts the metres between hard movements against the match, and the share that were turns", () => {
    const r = runImaGps(read(77, 180), per, []);
    expect(r?.text.en).toContain("covered 58 m between hard movements, against 88 m in their own matches: they came closer together than in a match.");
    expect(r?.text.en).toContain("Changes of direction were 67% of the hard movements");
    expect(runImaGps(read(77, 180, { mPerIma: 90 }), per, [])?.text.en).toContain("about as close together as in a match");
    expect(runImaGps(read(152, 108, { mPerIma: 99 }), per, [])?.text.en).toContain("further apart than in a match");
  });

  it("sorts the players by which side was high, never one who rested or has one reading only", () => {
    const r = runImaGps(read(77, 180), per, [
      player("a", 20, 200), player("b", 80, 160), player("c", 90, 100), player("d", 10, 90), player("e", 20, 200, true), player("g", 60, null),
    ]);
    expect(r?.sides).toEqual({ ima: ["a"], both: ["b"], gps: ["c"], neither: ["d"] });
    expect(r?.text.en).toContain("1 of 4 players was high in hard movements but not in running");
    expect(r?.text.en).not.toContain("of the three highest");
  });

  it("says whether those who ran most are those with the most hard movements, from eight players", () => {
    const xs = Array.from({ length: 8 }, (_, i) => player(`p${i}`, 100 - i * 10, 100 + i * 10));
    expect(runImaGps(read(65, 135), per, xs)?.text.en).toContain("none of the three highest in running was among the three highest in hard movements");
  });

  it("has nothing to say without both readings", () => {
    expect(runImaGps(read(77, null), per, [])).toBeNull();
    expect(runImaGps(read(null, 180), per, [])).toBeNull();
  });

  it("reads GPS alone on the type's own lines", () => {
    expect([34, 35, 54, 55].map(gpsAlone)).toEqual(["little", "mixed", "mixed", "locomotive"]);
  });
});

describe("drillsImaGps", () => {
  const drill = (code: string | null, name: string, h: number | null, a: number | null, o: Partial<IntensityDrill> = {}, s: Partial<StimulusRead> = {}) =>
    ({ id: name, name, code, kind: "ssg", runs: [{}], lastDate: "2026-12-15", measured: { ...read(h, a, s), runs: 1 }, ...o } as unknown as IntensityDrill);

  it("counts the drills GPS alone can't tell apart, and the ones IMA changed", () => {
    const d = drillsImaGps([
      drill("S12", "SSG 5v5 25x30", 26, 370, {}, { mPerIma: 24 }), drill(null, "Rondo", 22, 118), drill("L11", "10v10+GK (guide)", 152, 108, {}, { mPerIma: 98 }),
      drill("P11", "Possession", 77, 180), drill(null, "Warm-up", 5, 80, { kind: "warmup" }), drill(null, "No split", 20, null),
    ]);
    expect(d?.dots).toHaveLength(4);
    expect(d?.verdict.en).toBe("GPS alone can't tell 2 of 4 drills apart: all have little high-speed running. IMA shows 1 of them was hard work (mechanical; most in S12 SSG 5v5 25x30, 370% of a match) and 1 was not (light / technical).");
    const facts = d?.facts.map((x) => x.en).join(" ");
    expect(facts).toContain("GPS alone would have called P11 Possession locomotive");
    expect(facts).toContain("closest together in S12 SSG 5v5 25x30, one every 24 m, and furthest apart in L11 10v10+GK, every 98 m (in the players' matches every 88 m)");
    expect(facts).toContain("4 of 4 drills are at or above a match in hard movements, 1 in high-speed running.");
  });

  it("says so when no hard drill was missed, and is silent under two drills", () => {
    expect(drillsImaGps([drill("A", "a", 20, 100), drill("B", "b", 80, 100)])?.verdict.en).toContain("GPS alone would not have missed a hard drill");
    expect(drillsImaGps([drill("A", "a", 20, 100)])).toBeNull();
  });
});
