import { describe, expect, it } from "vitest";
import { fmtIntensity, fmtPerMin, hasIntensity, intensityOf, medianOf, perMinuteOf, sessionMinutes } from "../sessionIntensity";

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

describe("per minute (2026-12-09)", () => {
  it("session minutes: distance ÷ Catapult's metres per minute first", () => {
    expect(sessionMinutes({ total_distance: 7200, meterage_per_minute: 120, total_player_load: 600, player_load_per_minute: 12 })).toBe(60);
  });
  it("then Player Load ÷ load per minute, then minutes on the pitch", () => {
    expect(sessionMinutes({ total_player_load: 600, player_load_per_minute: 10 })).toBe(60);
    expect(sessionMinutes({ session_duration_minutes: 75 })).toBe(75);
  });
  it("outside 10–300 min is no reading", () => {
    expect(sessionMinutes({ total_distance: 500, meterage_per_minute: 100 })).toBeNull();
    expect(sessionMinutes({ session_duration_minutes: 400 })).toBeNull();
  });
  it("totals ÷ minutes; Catapult's explosive per minute wins over the count ÷ minutes", () => {
    const r = { total_distance: 6000, meterage_per_minute: 100 }; // 60 min
    const pm = perMinuteOf(r, { hsr: 300, sprint: 60, accel: 30, decel: 42, cod: 18, expl: 120, explPerMin: 2.07 });
    expect(pm).toEqual({ minutes: 60, hsr: 5, sprint: 1, accel: 0.5, decel: 0.7, cod: 0.3, expl: 2.07 });
    expect(perMinuteOf(r, { expl: 120 }).expl).toBe(2);
    expect(perMinuteOf({}, { hsr: 300 }).hsr).toBeNull();
  });
  it("formats with a decimal comma in Icelandic", () => {
    expect(fmtPerMin("accel", 0.5, true)).toBe("0,50");
    expect(fmtPerMin("hsr", 5, false)).toBe("5.0");
  });
});

describe("buildSessionIntensityBlock", () => {
  it("one row per player, highest load per minute first, squad median incl. per minute", async () => {
    const { buildSessionIntensityBlock } = await import("../sessionIntensity");
    const rows = [
      { player_id: "a", total_distance: 6000, meterage_per_minute: 100, player_load_per_minute: 9, velocity_band5_total_distance: 300 },
      { player_id: "b", total_distance: 6000, meterage_per_minute: 120, player_load_per_minute: 11, velocity_band5_total_distance: 500 },
      { player_id: "a", total_distance: 1, meterage_per_minute: 1, player_load_per_minute: 99 }, // a second row for a is ignored
      { player_id: "c" }, // no reading
    ];
    const b = buildSessionIntensityBlock(rows, (id) => `P ${id}`)!;
    expect(b.players.map((p) => p.playerId)).toEqual(["b", "a"]);
    expect(b.median.plPerMin).toBe(10);
    expect(b.median.pm?.minutes).toBe(55); // 60 and 50 min
    expect(buildSessionIntensityBlock([{ player_id: "x" }], () => "x")).toBeNull();
  });
});

describe("latestVsUsual", () => {
  it("latest session beside the median of the 28 days before; previous club left out", async () => {
    const { latestVsUsual } = await import("../sessionIntensity");
    const row = (date: string, mpm: number, extra: Record<string, unknown> = {}) => ({ date, total_distance: 6000, meterage_per_minute: mpm, player_load_per_minute: 10, ...extra });
    const lu = latestVsUsual([row("2026-12-01", 100), row("2026-12-09", 120), row("2026-12-05", 110), row("2026-11-01", 50), row("2026-12-07", 999, { is_previous_club: true })])!;
    expect(lu.latest.date).toBe("2026-12-09");
    expect(lu.latest.mPerMin).toBe(120);
    expect(lu.usualSessions).toBe(2); // 1 and 5 Dec; 1 Nov is outside the 28 days
    expect(lu.usual?.mPerMin).toBe(105);
    expect(lu.latest.pm.minutes).toBe(50);
    expect(latestVsUsual([{ date: "2026-12-09" }])).toBeNull();
  });
});
