/**
 * The braking-load read for the strength session (2026-12-08): the band from the GPS rows against the player's own 28
 * days (as the GPS card), and calendar days in a row of HIGH, ending today or yesterday.
 */
import { describe, expect, it } from "vitest";
import { normalizeCatapultDailyLoadRow } from "../baselines";
import { decelBandOn, decelBurdenFromRows } from "../decelBurden";
import type { CatapultDailyLoadRow } from "../types";

const TODAY = "2026-12-08";
const day = (n: number) => {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** A session row: `hi` high-intensity decels (Band 2–3), `tot` total decels. */
const row = (n: number, hi: number, tot: number): CatapultDailyLoadRow =>
  normalizeCatapultDailyLoadRow({ player_id: "p", date: day(n), source: "catapult", decel_b2_3_tot_effs_gen2: hi, decelerations: tot, accel_b2_3_tot_effs_gen2: 8, total_distance: 6000 })!;
/** 28 usual days before `from` (days −from−27 … −from). */
const usual = (from: number) => Array.from({ length: 28 }, (_, i) => row(-from - i, 10, 50));

describe("decel burden from the GPS rows", () => {
  it("a usual day is low", () => {
    const rows = [...usual(1), row(0, 10, 50)];
    expect(decelBurdenFromRows(rows, TODAY)).toEqual({ band: "low", highStreak: 0 });
  });

  it("three heavy braking days in a row: HIGH, streak 3 (the rule's line)", () => {
    const rows = [...usual(3), row(-2, 20, 90), row(-1, 20, 90), row(0, 20, 90)];
    expect(decelBurdenFromRows(rows, TODAY)).toEqual({ band: "high", highStreak: 3 });
  });

  it("no GPS yet today (the morning send): the streak ends yesterday and counts; the band is the GPS card's", () => {
    const rows = [...usual(4), row(-3, 20, 90), row(-2, 20, 90), row(-1, 20, 90)];
    // The rule reads the streak: three HIGH sessions up to yesterday → this morning's session cuts the eccentric work.
    // The band is yesterday's spike after one day of recovery decay (× 0.55, Hader 2019), as the GPS card shows it.
    expect(decelBurdenFromRows(rows, TODAY)).toEqual({ band: "low", highStreak: 3 });
  });

  it("a day off breaks the streak", () => {
    const rows = [...usual(4), row(-3, 20, 90), row(-1, 20, 90), row(0, 20, 90)];
    expect(decelBurdenFromRows(rows, TODAY).highStreak).toBe(2);
  });

  it("last session two days ago: no streak (recovered)", () => {
    const rows = [...usual(4), row(-3, 20, 90), row(-2, 20, 90)];
    expect(decelBurdenFromRows(rows, TODAY).highStreak).toBe(0);
  });

  it("each day is read against its own 28 days only", () => {
    // An old very-low month far back does not make today look high.
    const old = Array.from({ length: 20 }, (_, i) => row(-40 - i, 2, 10));
    const rows = [...old, ...usual(1), row(0, 10, 50)];
    expect(decelBandOn(rows, TODAY)).toBe("low");
  });

  it("too little history or no Band 2–3 data: no band (the Lite guard)", () => {
    expect(decelBurdenFromRows([row(-1, 10, 50), row(0, 30, 90)], TODAY)).toEqual({ band: null, highStreak: 0 });
    const noB23 = Array.from({ length: 29 }, (_, i) => normalizeCatapultDailyLoadRow({ player_id: "p", date: day(-i), source: "catapult", decelerations: i === 0 ? 120 : 50 })!);
    expect(decelBurdenFromRows(noB23, TODAY)).toEqual({ band: null, highStreak: 0 });
    expect(decelBurdenFromRows([], TODAY)).toEqual({ band: null, highStreak: 0 });
  });
});
