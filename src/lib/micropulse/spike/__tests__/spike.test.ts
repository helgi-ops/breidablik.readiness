import { describe, it, expect } from "vitest";
import { computeMetricSpike, computePlayerSpike, seededEwma, type SpikeDay } from "../index";

const TODAY = "2026-12-09";
const DAY = 86_400_000;
const dateBack = (i: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - i * DAY).toISOString().slice(0, 10);

/** 63 days: sessions Mon–Fri style (5 of 7 days) at `base`, last 7 days at `acute`. Optional per-week noise. */
function history(base: number, acute: number, opts: { weekSwing?: number[]; matchDays?: number[] } = {}): SpikeDay[] {
  const out: SpikeDay[] = [];
  for (let i = 62; i >= 0; i--) {
    const dow = i % 7;
    if (dow === 5 || dow === 6) continue; // two rest days a week
    const week = Math.floor(i / 7);
    const swing = opts.weekSwing ? opts.weekSwing[week % opts.weekSwing.length] : 1;
    const v = i < 7 ? acute : base * swing;
    out.push({ date: dateBack(i), isMatch: opts.matchDays?.includes(i), values: { player_load: v } });
  }
  return out;
}

describe("seededEwma", () => {
  it("seeds with the first week's mean, not day 1", () => {
    const xs = [0, 100, 100, 100, 100, 100, 100];
    expect(seededEwma(xs, 28)).toBeCloseTo(600 / 7, 5);
  });
});

describe("computeMetricSpike", () => {
  it("steady load reads in line", () => {
    const r = computeMetricSpike(history(400, 400), "player_load", TODAY);
    expect(r.band).toBe("in_line");
    expect(r.ratio).toBeGreaterThan(0.85);
    expect(r.ratio).toBeLessThan(1.15);
  });

  it("a big jump in a steady player is a spike, with a counterfactual week total", () => {
    const r = computeMetricSpike(history(400, 700), "player_load", TODAY);
    expect(r.band).toBe("spike");
    expect(r.ratio).toBeGreaterThanOrEqual(1.5);
    expect(r.z).toBeGreaterThanOrEqual(1.5);
    expect(r.clearsAtWeekTotal).toBeLessThan(r.weekTotal);
  });

  it("the same ratio inside a player's usual big swings is only 'rising', labelled as within his swing", () => {
    // Weeks alternate very low / very high: his normal is a big swing.
    const days = history(400, 620, { weekSwing: [0.35, 1.65, 0.4, 1.6] });
    const r = computeMetricSpike(days, "player_load", TODAY);
    if (r.ratio != null && r.ratio >= 1.5) {
      expect(r.band).toBe("rising");
      expect(r.withinOwnSwing).toBe(true);
    } else {
      expect(r.band === "rising" || r.band === "in_line").toBe(true);
    }
  });

  it("too few session days → building, never a verdict", () => {
    const days = history(400, 900).slice(-5);
    const r = computeMetricSpike(days, "player_load", TODAY);
    expect(r.band).toBe("building");
    expect(r.ratio).toBeNull();
  });

  it("reports how much of the acute week came from a match", () => {
    const r = computeMetricSpike(history(400, 400, { matchDays: [1] }), "player_load", TODAY);
    expect(r.matchShare).toBeCloseTo(0.2, 2);
  });

  it("flags one big training session separately, without calling it a spike", () => {
    const days = history(400, 400);
    days[days.length - 1] = { ...days[days.length - 1], values: { player_load: 1000 } };
    const r = computeMetricSpike(days, "player_load", TODAY);
    expect(r.bigSession).not.toBeNull();
    expect(r.band === "spike").toBe(false);
  });
});

describe("return after a break", () => {
  it("a normal week after 5 weeks off is a spike, not 'building', and says why", () => {
    // Sessions 63..46 days ago at 400, nothing 45..7, then a normal week at 400.
    const days = history(400, 400).filter((d) => {
      const i = Math.round((Date.parse(`${TODAY}T00:00:00Z`) - Date.parse(`${d.date}T00:00:00Z`)) / DAY);
      return i < 7 || i >= 46;
    });
    const p = computePlayerSpike(days, TODAY, ["player_load"]);
    expect(p.returnFromBreak?.daysOff).toBeGreaterThanOrEqual(14);
    expect(p.band).toBe("spike");
    expect(p.headline.en).toContain("Back after");
    expect(p.counterfactual?.en).toContain("3–4 weeks");
  });
});

describe("computePlayerSpike", () => {
  it("names the driver and writes a plain headline + counterfactual", () => {
    const p = computePlayerSpike(history(400, 700), TODAY, ["player_load"]);
    expect(p.band).toBe("spike");
    expect(p.drivers).toEqual(["player_load"]);
    expect(p.headline.en).toContain("Load spike");
    expect(p.counterfactual?.en).toContain("would read in line");
  });

  it("no data → building with a plain reason", () => {
    const p = computePlayerSpike([], TODAY);
    expect(p.band).toBe("building");
    expect(p.confidence).toBe("low");
    expect(p.headline.en).toContain("Not enough sessions");
  });
});
