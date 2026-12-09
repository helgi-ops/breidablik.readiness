import { describe, it, expect } from "vitest";
import { computeExplosiveTrend, explosiveFromRow, bandOfRatio, MIN_SESSION_DAYS } from "../acwr";

const TODAY = "2026-08-15";
const day = (offset: number) => { const d = new Date(`${TODAY}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - offset); return d.toISOString().slice(0, 10); };
/** Sessions on every other day over the last `n` days with value v. */
const series = (n: number, v: number, recent?: { days: number; v: number }) => {
  const m = new Map<string, number>();
  for (let i = 0; i < n; i += 2) m.set(day(i), recent && i < recent.days ? recent.v : v);
  return m;
};

describe("explosiveFromRow (B2-B3, 2026-12-09)", () => {
  const b2Parts = { ima_band2_accel_count: 30, ima_band2_decel_count: 40, ima_cod_left_medium: 12, ima_cod_right_medium: 12 }; // 94
  it("uses Catapult's own B2, B3 and B2-B3 when present (Bjartur, 9 Dec: 94 + 35 = 129)", () => {
    expect(explosiveFromRow({ explosive_efforts: 35, explosive_efforts_b2: 94, explosive_efforts_b2_b3: 129 })).toEqual({ value: 129, b2: 94, b3: 35, rebuilt: false });
  });
  it("B3 from Catapult + B2 rebuilt from the four IMA-medium parts", () => {
    expect(explosiveFromRow({ explosive_efforts: 35, ...b2Parts })).toEqual({ value: 129, b2: 94, b3: 35, rebuilt: true });
  });
  it("both bands rebuilt from their IMA parts (history)", () => {
    expect(explosiveFromRow({ explosive_efforts: null, ima_band3_accel_count: 4, ima_band3_decel_count: "5", ima_cod_left_high: 3, ima_cod_right_high: 2, ...b2Parts })).toEqual({ value: 108, b2: 94, b3: 14, rebuilt: true });
  });
  it("null when a band can't be had — half a count would read as a drop", () => {
    expect(explosiveFromRow({ explosive_efforts: 18 })).toBeNull();
    expect(explosiveFromRow({ ima_band3_accel_count: 4, ima_band3_decel_count: 5, ima_cod_left_high: null, ima_cod_right_high: 2, ...b2Parts })).toBeNull();
  });
});

describe("computeExplosiveTrend", () => {
  it("is in line for a steady player", () => {
    const t = computeExplosiveTrend(series(63, 20), TODAY);
    expect(t.state).toBe("ok");
    expect(t.band).toBe("in_line");
    expect(t.ratio!).toBeGreaterThan(0.9);
    expect(t.ratio!).toBeLessThan(1.2);
    expect(t.counterfactual).toBeNull();
  });
  it("flags a sharp jump with a counterfactual", () => {
    const t = computeExplosiveTrend(series(63, 10, { days: 7, v: 40 }), TODAY);
    expect(t.band).toBe("spike");
    expect(t.counterfactual?.en).toMatch(/in line/);
    expect(t.weekPct!).toBeGreaterThan(100);
  });
  it("is still building with too few session days", () => {
    const m = new Map([[day(0), 20], [day(1), 18]]);
    const t = computeExplosiveTrend(m, TODAY);
    expect(t.state).toBe("building");
    expect(t.sessionDays28).toBeLessThan(MIN_SESSION_DAYS);
    expect(t.ratio).toBeNull();
  });
  it("a gap in the explosive count on days he trained is not a break (session days come from his load rows)", () => {
    const m = series(63, 20);
    const sessions = new Set(m.keys());
    for (let i = 14; i < 32; i += 2) m.delete(day(i)); // 18 days without the count, but he trained
    const withSessions = computeExplosiveTrend(m, TODAY, new Set(), sessions);
    const without = computeExplosiveTrend(m, TODAY);
    expect(withSessions.state).toBe("ok");
    expect(without.ratio).toBe(withSessions.ratio);
  });
  it("is stale when there was no session this week", () => {
    const m = new Map<string, number>();
    for (let i = 8; i < 56; i += 2) m.set(day(i), 20);
    expect(computeExplosiveTrend(m, TODAY).state).toBe("stale");
  });
  it("needs 2 sessions the week before for the week-to-week %", () => {
    const m = series(56, 20);
    for (let i = 7; i < 14; i++) m.delete(day(i));
    m.set(day(9), 20);
    expect(computeExplosiveTrend(m, TODAY).weekPct).toBeNull();
  });
  it("bands", () => {
    expect([bandOfRatio(0.7), bandOfRatio(1.0), bandOfRatio(1.4), bandOfRatio(1.5)]).toEqual(["low", "in_line", "rising", "spike"]);
  });
});
