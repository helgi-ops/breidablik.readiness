import { describe, expect, it } from "vitest";
import { forecastItem, forecastSession, itemLine, matchesText } from "../sessionForecast";

const loco = { hsrPct: 90, imaPct: 100, type: "locomotive" as const, runs: 4 };
const mech = { hsrPct: 20, imaPct: 270, type: "mechanical" as const, runs: 3 };

describe("forecastItem", () => {
  it("turns % of match per minute × planned minutes into matches", () => {
    // 90% of match running per minute for 18 min = 0.9 × 18 / 90 = 0.18 match
    const i = forecastItem({ key: "a", name: "L11", minutes: 18, measured: loco });
    expect(i.run).toBe(0.18);
    expect(i.move).toBe(0.2);
    expect(i.few).toBe(false);
  });
  it("is null for a drill never measured or without minutes", () => {
    expect(forecastItem({ key: "a", name: "X", minutes: 10, measured: null }).run).toBeNull();
    expect(forecastItem({ key: "a", name: "X", minutes: 0, measured: loco }).run).toBeNull();
  });
  it("keeps running when the IMA split is missing (Lite)", () => {
    const i = forecastItem({ key: "a", name: "X", minutes: 45, measured: { hsrPct: 60, imaPct: null, type: "locomotive", runs: 2 } });
    expect(i.run).toBe(0.3);
    expect(i.move).toBeNull();
    expect(i.few).toBe(true);
  });
});

describe("forecastSession", () => {
  const items = [
    { key: "1", name: "L11", minutes: 24, measured: loco },
    { key: "2", name: "P08", minutes: 20, measured: mech },
    { key: "3", name: "Finishing", minutes: 15, measured: null },
  ];

  it("sums the measured drills and names the rest as a floor", () => {
    const f = forecastSession(items);
    expect(f.run).toBe(0.28); // 0.24 + 0.04
    expect(f.move).toBe(0.87); // 0.27 + 0.6
    expect(f.unmeasured).toEqual(["Finishing"]);
    expect(f.verdict?.en).toBe("This session gives about 0.3 match of high-speed running and 0.9 of hard movements.");
    expect(f.facts.some((x) => /running from L11 .* hard movements from P08/.test(x.en))).toBe(true);
    expect(f.facts.some((x) => /15 of 59 min have no GPS run yet \(Finishing\).*floor/.test(x.en))).toBe(true);
    expect(f.confidence?.en).toMatch(/limited — 75% of the minutes measured/);
  });

  it("reads the week so far only for a session ahead of the data and before the match", () => {
    const week = { through: "2027-02-02", nextMatch: "2027-02-06", runs: [0.1, 0.2, 0.3, 0.6] };
    const f = forecastSession(items, { sessionDate: "2027-02-04", week });
    expect(f.week).toEqual({ before: 0.25, after: 0.53, underBefore: 3, underAfter: 2, players: 4 });
    expect(f.facts.some((x) => /2 of 4 would still be under half a match/.test(x.en))).toBe(true);
    expect(forecastSession(items, { sessionDate: "2027-02-02", week }).week).toBeNull(); // already in the data
    expect(forecastSession(items, { sessionDate: "2027-02-07", week }).week).toBeNull(); // after the match
  });

  it("says nothing when no drill is measured", () => {
    const f = forecastSession([{ key: "1", name: "X", minutes: 20, measured: null }]);
    expect(f.verdict).toBeNull();
    expect(f.run).toBeNull();
  });

  it("is good confidence when the drills are measured 3+ times", () => {
    expect(forecastSession(items.slice(0, 2)).confidence?.en).toMatch(/^Confidence: good/);
  });
});

describe("words", () => {
  it("writes small values and the row line", () => {
    expect(matchesText(0.04, true)).toBe("< 0,1");
    expect(matchesText(0.26, true)).toBe("0,3");
    expect(itemLine(forecastItem({ key: "1", name: "L11", minutes: 24, measured: loco }), true)).toBe("≈ 0,2 leikur hlaup · 0,3 hreyfingar · Hlaupaálag");
  });
});
