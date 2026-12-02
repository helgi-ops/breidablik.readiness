import { describe, expect, it } from "vitest";
import { loadTimeMs, sanitizeLoadTimeMeta } from "../loadTime";

describe("loadTimeMs", () => {
  it("measures only a full load of the same page", () => {
    expect(loadTimeMs("/coach", "/coach", 3456.7)).toBe(3457);
    expect(loadTimeMs("/coach", "/coach/players", 3456)).toBeNull();
    expect(loadTimeMs("/coach", null, 3456)).toBeNull();
  });
  it("drops unusable values", () => {
    expect(loadTimeMs("/p", "/p", -1)).toBeNull();
    expect(loadTimeMs("/p", "/p", 700_000)).toBeNull();
    expect(loadTimeMs("/p", "/p", Number.NaN)).toBeNull();
  });
});

describe("sanitizeLoadTimeMeta", () => {
  it("keeps only the known fields", () => {
    expect(sanitizeLoadTimeMeta({ surface: "player_today", ms: 2500.4, ok: true, pwa: true, extra: "x" })).toEqual({
      surface: "player_today", ms: 2500, ok: true, pwa: true,
    });
  });
  it("rejects unknown surfaces and bad ms", () => {
    expect(sanitizeLoadTimeMeta({ surface: "admin", ms: 10 })).toBeNull();
    expect(sanitizeLoadTimeMeta({ surface: "coach_today", ms: "10" })).toBeNull();
    expect(sanitizeLoadTimeMeta({ surface: "coach_today", ms: 900_000 })).toBeNull();
    expect(sanitizeLoadTimeMeta(null)).toBeNull();
  });
});
