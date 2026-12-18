import { describe, expect, it } from "vitest";
import { dayEfforts, periodEfforts, periodMinutes, periodShape, relabelMovement, sessionsComeWhole, teamMovementKind, withPeriodMinutes } from "../movement";
import { ownMatchRate } from "../stimulus";

describe("movement count per team", () => {
  it("IMA wins when live; efforts on a team without IMA; a stray Pro unit does not switch a Lite team", () => {
    expect(teamMovementKind([{ ima: 40, efforts: null }, { ima: 35, efforts: null }, { ima: null, efforts: 100 }])).toBe("ima");
    const lite = Array.from({ length: 20 }, (_, i) => ({ ima: i === 0 ? 30 : null, efforts: 110 }));
    expect(teamMovementKind(lite)).toBe("efforts");
    expect(teamMovementKind([{ ima: null, efforts: null }, { ima: null, efforts: 90 }, { ima: null, efforts: null }])).toBeNull();
    expect(teamMovementKind([])).toBeNull();
  });

  it("reads the day's and the period's efforts; zero or missing = no reading", () => {
    expect(dayEfforts({ accel_decel_efforts: 119 })).toBe(119);
    expect(dayEfforts({ accel_decel_efforts: 0 })).toBeNull();
    expect(dayEfforts({})).toBeNull();
    expect(periodEfforts({ accel_total: 54, decel_total: 46 })).toBe(100);
    expect(periodEfforts({ accel_total: null, decel_total: null })).toBeNull();
  });

  it("period minutes: Catapult's duration, else Player Load ÷ per minute", () => {
    expect(periodMinutes({ duration_min: 12, player_load: 100, player_load_per_min: 5 })).toBe(12);
    expect(periodMinutes({ duration_min: 0, player_load: 515, player_load_per_min: 8.3 })).toBe(62);
    expect(periodMinutes({ duration_min: null, player_load: 0, player_load_per_min: 8 })).toBeNull();
    const rows = withPeriodMinutes([{ duration_min: null, player_load: 600, player_load_per_min: 10, id: "a" }, { duration_min: 8, player_load: 1, player_load_per_min: 1, id: "b" }]);
    expect(rows.map((r) => r.duration_min)).toEqual([60, 8]);
  });

  it("whole sessions vs drills cut into periods", () => {
    const whole = periodShape([
      { session_date: "2026-08-01", period_norm: "auto created period" },
      { session_date: "2026-08-02", period_norm: "auto created period" },
      { session_date: "2026-08-03", period_norm: "1st half" }, { session_date: "2026-08-03", period_norm: "2nd half" },
    ]);
    expect(whole).toEqual({ days: 3, perDay: 1 });
    expect(sessionsComeWhole(whole)).toBe(true);
    const cut = periodShape(["warm up", "s12 l1", "s12 l2", "l11 l1"].map((p) => ({ session_date: "2026-12-09", period_norm: p })));
    expect(sessionsComeWhole(cut)).toBe(false);
    expect(sessionsComeWhole({ days: 0, perDay: null })).toBe(false);
  });

  it("relabels the week's words only for the efforts count", () => {
    const b = { en: "2.0 matches of hard movements (median player).", is: "2,0 leiki af hörðum hreyfingum (miðgildi)." };
    expect(relabelMovement(b, "ima")).toBe(b);
    expect(relabelMovement(b, "efforts")).toEqual({ en: "2.0 matches of accelerations + braking (median player).", is: "2,0 leiki af hraðaaukningum og hemlunum (miðgildi)." });
  });

  it("the match level carries the efforts rate beside IMA", () => {
    const rows = [1, 2, 3].map((i) => ({ player_id: "p", date: `2026-08-0${i}`, minutes: 90, hsr: 900, ima: null, eff: 180 }));
    expect(ownMatchRate(rows, "2026-09-01")).toMatchObject({ hsr: 10, ima: null, eff: 2, n: 3 });
  });
});
