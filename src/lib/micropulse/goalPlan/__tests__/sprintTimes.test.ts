import { describe, it, expect } from "vitest";
import { pickSprintTimes } from "../sprintTimes";

const fresh = (d: string) => d >= "2025-12-05";

describe("pickSprintTimes", () => {
  it("a 10 m from the team test day reaches the goal plan", () => {
    expect(pickSprintTimes([], [{ date: "2026-12-10", s10: 1.82 }], fresh)).toEqual({ s5: null, s10: 1.82, s20: null, date: "2026-12-10" });
  });
  it("the newest day wins, whichever store", () => {
    const a = [{ date: "2026-06-01", s5: 1.05, s10: 1.85, s20: 3.05 }];
    expect(pickSprintTimes(a, [{ date: "2026-12-10", s10: 1.8 }], fresh)?.date).toBe("2026-12-10");
    expect(pickSprintTimes([{ date: "2026-12-12", s5: 1.0, s10: 1.79, s20: 3.0 }], [{ date: "2026-12-10", s10: 1.8 }], fresh)?.s10).toBe(1.79);
  });
  it("same day: the typed 10 m wins, the assessment's 5 and 20 m stay", () => {
    expect(pickSprintTimes([{ date: "2026-12-10", s5: 1.03, s10: 1.84, s20: 3.02 }], [{ date: "2026-12-10T00:00:00Z", s10: 1.81 }], fresh))
      .toEqual({ s5: 1.03, s10: 1.81, s20: 3.02, date: "2026-12-10" });
  });
  it("tests older than 12 months and empty values are ignored", () => {
    expect(pickSprintTimes([{ date: "2025-01-01", s5: 1, s10: 1.9, s20: 3 }], [{ date: "2025-03-01", s10: 1.9 }, { date: "2026-12-01", s10: 0 }], fresh)).toBeNull();
  });
});
