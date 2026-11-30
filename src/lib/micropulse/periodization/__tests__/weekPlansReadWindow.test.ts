import { describe, expect, it } from "vitest";
import { weekPlansReadWindow } from "../weekSetupWrite";

describe("weekPlansReadWindow", () => {
  it("reaches past the viewed season into the upcoming pre-season", () => {
    // Breiðablik 2026: phases end 2026-11-30 while the upcoming pre-season (edited on the Pre-season tab) starts that day.
    const w = weekPlansReadWindow([{ start: "2026-02-02", end: "2026-06-01" }, { start: "2026-10-25", end: "2026-11-30" }]);
    expect(w).toEqual({ from: "2026-02-02", to: "2027-05-31" });
    expect("2026-12-01" <= w!.to && "2026-12-06" <= w!.to).toBe(true);
  });
  it("is null without dated phases", () => {
    expect(weekPlansReadWindow([])).toBeNull();
    expect(weekPlansReadWindow([{ start: "2026-02-02" }])).toBeNull();
  });
});
