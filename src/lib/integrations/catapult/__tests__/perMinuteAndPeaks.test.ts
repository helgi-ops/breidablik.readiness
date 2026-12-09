import { describe, expect, it } from "vitest";
import { aggregateCatapultMetrics, normalizeCatapultActivityStats, toNormalizedExternalLoad } from "../normalize";

// Shaped like a real Breiðablik record (8 Dec 2026): Catapult sends the deceleration negative and the length in seconds.
const rec = (over: Record<string, unknown> = {}) => ({
  athlete_id: "cat-1",
  total_distance: 7166.26,
  total_player_load: 645.56,
  player_load_per_minute: 10.45,
  meterage_per_minute: 116.0,
  total_duration: 3706.59,
  max_effort_acceleration: 4.56234,
  max_effort_deceleration: -4.79668,
  ...over,
});

describe("Catapult per-minute values and session peaks (2026-12-09)", () => {
  it("one session: Catapult's own m/min, peaks as positive m/s², no time on pitch written", () => {
    const [m] = normalizeCatapultActivityStats({ date: "2026-12-08", payload: { stats: [rec()] }, activityId: "a1" });
    expect(m.maxAcceleration).toBe(4.56);
    expect(m.maxDeceleration).toBe(4.8);
    expect(m.meteragePerMinute).toBe(116);
    const row = toNormalizedExternalLoad(aggregateCatapultMetrics([m])[0], "p1");
    expect(row.externalLoad.meteragePerMinute).toBe(116);
    expect(row.externalLoad.playerLoadPerMinute).toBe(10.45);
    // The activity length is the same for the bench, so it never becomes session_duration_minutes.
    expect(row.externalLoad.durationMinutes ?? null).toBeNull();
  });

  it("two sessions in a day: per minute over the whole day; the higher peak", () => {
    const a = normalizeCatapultActivityStats({ date: "2026-12-08", payload: { stats: [rec()] }, activityId: "a1" });
    const b = normalizeCatapultActivityStats({
      date: "2026-12-08",
      payload: { stats: [rec({ total_distance: 1800, total_player_load: 300, player_load_per_minute: 10, meterage_per_minute: 60, total_duration: 1800, max_effort_acceleration: 5.1, max_effort_deceleration: -3.9 })] },
      activityId: "a2",
    });
    const [day] = aggregateCatapultMetrics([...a, ...b]);
    const mins = 3706.59 / 60 + 30;
    expect(day.meteragePerMinute).toBeCloseTo((7166.26 + 1800) / mins, 1);
    expect(day.playerLoadPerMinute).toBeCloseTo((645.56 + 300) / mins, 1);
    expect(day.maxAcceleration).toBe(5.1);
    expect(day.maxDeceleration).toBe(4.8);
  });

  it("a peak outside 0.5–15 m/s² is a glitch, not a value", () => {
    const [m] = normalizeCatapultActivityStats({ date: "2026-12-08", payload: { stats: [rec({ max_effort_acceleration: 42, max_effort_deceleration: 0 })] }, activityId: "a1" });
    expect(m.maxAcceleration ?? null).toBeNull();
    expect(m.maxDeceleration ?? null).toBeNull();
  });
});
