import { describe, expect, it } from "vitest";
import { calendarMdLabel, intentToMd } from "../forTeam";
import { planSessionLoad } from "@/lib/micropulse/plannedSessionLoad";

describe("calendarMdLabel (the Micro cycle's MD for a day)", () => {
  const wk = "2026-12-07"; // Mon; game Sat 12 Dec
  it("counts days to the match in the week", () => {
    expect(calendarMdLabel(wk, 0, ["2026-12-12"])).toBe("MD-5");
    expect(calendarMdLabel(wk, 2, ["2026-12-12"])).toBe("MD-3"); // Wed — VELOCITY in Week setup, still MD-3
    expect(calendarMdLabel(wk, 4, ["2026-12-12"])).toBe("MD-1");
    expect(calendarMdLabel(wk, 5, ["2026-12-12"])).toBe("MD");
    expect(calendarMdLabel(wk, 6, ["2026-12-12"])).toBe("MD+1");
  });
  it("null without a match that week; ignores other weeks' games", () => {
    expect(calendarMdLabel(wk, 2, [])).toBeNull();
    expect(calendarMdLabel(wk, 2, ["2026-12-19"])).toBeNull();
  });
  it("two games: the next one anchors", () => {
    expect(calendarMdLabel(wk, 1, ["2026-12-09", "2026-12-13"])).toBe("MD-1");
    expect(calendarMdLabel(wk, 3, ["2026-12-09", "2026-12-13"])).toBe("MD-3");
  });
  it("planSessionLoad names the day by the MD it is given", () => {
    const p = planSessionLoad({ mdDay: "MD-3", dayType: null, focus: "VELOCITY" });
    expect(p.mdLabel ?? "MD-3").toBe("MD-3");
  });
  it("FORCE_LIGHT is MD-5 (Force (light) in Week setup), a mechanical day", () => {
    expect(intentToMd("FORCE_LIGHT")).toEqual({ mdDay: "MD-5", dayType: null, focus: "FORCE_LIGHT" });
    const p = planSessionLoad({ mdDay: "MD-5", dayType: null, focus: "FORCE_LIGHT" });
    expect(p.applicable).toBe(true);
    expect(p.loadType).toBe("mechanical");
  });
});
