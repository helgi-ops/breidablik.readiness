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

describe("explosiveFromRow", () => {
  it("uses Catapult's count when present", () => {
    expect(explosiveFromRow({ explosive_efforts: 18, ima_band3_accel_count: 1 })).toEqual({ value: 18, rebuilt: false });
  });
  it("rebuilds from the four IMA-high parts", () => {
    expect(explosiveFromRow({ explosive_efforts: null, ima_band3_accel_count: 4, ima_band3_decel_count: "5", ima_cod_left_high: 3, ima_cod_right_high: 2 })).toEqual({ value: 14, rebuilt: true });
  });
  it("returns null when a part is missing (would undercount)", () => {
    expect(explosiveFromRow({ ima_band3_accel_count: 4, ima_band3_decel_count: 5, ima_cod_left_high: null, ima_cod_right_high: 2 })).toBeNull();
  });
});

describe("computeExplosiveTrend", () => {
  it("is in line for a steady player", () => {
    const t = computeExplosiveTrend(series(56, 20), TODAY);
    expect(t.state).toBe("ok");
    expect(t.band).toBe("in_line");
    expect(t.ratio!).toBeGreaterThan(0.9);
    expect(t.ratio!).toBeLessThan(1.2);
    expect(t.counterfactual).toBeNull();
  });
  it("flags a sharp jump with a counterfactual", () => {
    const t = computeExplosiveTrend(series(56, 10, { days: 7, v: 40 }), TODAY);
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
