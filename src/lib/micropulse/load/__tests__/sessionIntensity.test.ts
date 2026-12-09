import { describe, expect, it } from "vitest";
import { fmtIntensity, hasIntensity, intensityOf, medianOf } from "../sessionIntensity";

describe("sessionIntensity (2026-12-09)", () => {
  it("a synced Catapult day: its own per-minute values and peaks", () => {
    expect(intensityOf({ total_distance: 7166, total_player_load: 645.6, player_load_per_minute: 10.45, meterage_per_minute: 116.0, max_acceleration: 4.56, max_deceleration: 4.8 }))
      .toEqual({ plPerMin: 10.5, mPerMin: 116, maxAccel: 4.56, maxDecel: 4.8 });
  });

  it("a day synced before the column existed: metres per minute from Catapult's own load per minute", () => {
    // 645.6 load at 10.45 / min → 61.8 min → 7166 m / 61.8 = 116 m/min
    expect(intensityOf({ total_distance: 7166, total_player_load: 645.6, player_load_per_minute: 10.45 }).mPerMin).toBe(116);
  });

  it("an uploaded day with minutes on the pitch: distance and load over those minutes", () => {
    const s = intensityOf({ total_distance: 9000, total_player_load: 900, session_duration_minutes: 90 });
    expect(s.mPerMin).toBe(100);
    expect(s.plPerMin).toBe(10);
  });

  it("nothing to read → all empty; a broken per-minute figure is dropped", () => {
    expect(hasIntensity(intensityOf({ total_distance: 0 }))).toBe(false);
    expect(intensityOf({ total_distance: 3000, session_duration_minutes: 5 }).mPerMin).toBeNull();
  });

  it("formats with a decimal comma in Icelandic; median of what is there", () => {
    expect(fmtIntensity("maxAccel", 4.56, true)).toBe("4,56");
    expect(fmtIntensity("mPerMin", 116, false)).toBe("116");
    expect(fmtIntensity("plPerMin", null)).toBe("–");
    expect(medianOf([3, null, 1, 2, 10])).toBe(2.5);
  });
});
