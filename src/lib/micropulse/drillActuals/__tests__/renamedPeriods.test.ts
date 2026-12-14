import { describe, it, expect } from "vitest";
import { olderThanCard, renamedPeriodCopies, type StoredPeriodRow } from "../index";

const r = (o: Partial<StoredPeriodRow>): StoredPeriodRow => ({
  player_id: "p1", period_norm: "p08 9v9+3 38x38 l3", period_order: 5, distance_m: 316, player_load: 30.2, duration_min: 2.7, drill_id: null, matched_by: null, ...o,
});

describe("renamedPeriodCopies", () => {
  it("drops the old name of a renamed period (same player, place and numbers)", () => {
    const old = r({ period_norm: "quarter 8p08 9v9+3 38x38 l3" });
    const now = r({ drill_id: "d-p08", matched_by: "code" });
    expect(renamedPeriodCopies([old, now], [now]).drop).toEqual([old]);
  });

  it("never drops another set, another player or a row it just wrote", () => {
    const now = r({});
    const otherSet = r({ period_norm: "p08 9v9+3 38x38 l2", period_order: 4, distance_m: 301 });
    const otherPlayer = r({ player_id: "p2", period_norm: "quarter 8p08 9v9+3 38x38 l3" });
    const sameNameDiffNumbers = r({ period_norm: "quarter 8p08 9v9+3 38x38 l3", distance_m: 290 });
    expect(renamedPeriodCopies([now, otherSet, otherPlayer, sameNameDiffNumbers], [now]).drop).toEqual([]);
  });

  it("carries a coach's manual match from the old name to the new row", () => {
    const old = r({ period_norm: "quarter 8", drill_id: "d-x", matched_by: "manual" });
    const now = r({});
    expect(renamedPeriodCopies([old], [now]).carryManual).toEqual([{ to: now, from: old }]);
  });
});

describe("olderThanCard", () => {
  it("keeps the drill card on its newest run", () => {
    expect(olderThanCard("2026-12-07", "2026-12-11")).toBe(true);
    expect(olderThanCard("2026-12-14", "2026-12-11")).toBe(false);
    expect(olderThanCard("2026-12-11", "2026-12-11")).toBe(false); // the same day re-synced updates it
    expect(olderThanCard("2026-12-07", null)).toBe(false);
  });
});

describe("a reused drill code (2026-12-14)", () => {
  it("does not trust a code whose periods name another pitch than the card", async () => {
    const { nameClashesWithCard } = await import("@/lib/micropulse/drillCatalogue");
    const { trustedCodeCards } = await import("@/lib/micropulse/drillActuals");
    const l08 = { drill_format: "10v10+GK", field_length_m: "90.0", field_width_m: "45.0" };
    expect(nameClashesWithCard("L08 SSG 11v11 60x38 L1", l08)).toBe(true);
    // Same drill written the other way round, keeper counted, or no pitch in the name: trusted.
    expect(nameClashesWithCard("S12 SSG 5v5 25x30 L3", { drill_format: "5v5", field_length_m: 30, field_width_m: 25 })).toBe(false);
    expect(nameClashesWithCard("L08 11v11 45x90 L2", l08)).toBe(false);
    expect(nameClashesWithCard("L08 L2", l08)).toBe(false);
    expect(nameClashesWithCard("L08 8v8 L2", l08)).toBe(true);
    const g = (periodName: string) => ({ periodName }) as never;
    const cards = [{ id: "a", drill_code: "L08", ...l08 }, { id: "b", drill_code: "S12", drill_format: "5v5", field_length_m: 30, field_width_m: 25 }];
    expect(trustedCodeCards([g("L08 SSG 11v11 60x38 L1"), g("L08 SSG 11v11 60x38 L2"), g("S12 SSG 5v5 25x30 L1")], cards).map((c) => c.id)).toEqual(["b"]);
  });
});

describe("the name names the drill (2026-12-14)", () => {
  it("reads the drill name after the code and set", async () => {
    const { periodRestName, sharedRestName } = await import("@/lib/micropulse/drillActuals");
    expect(periodRestName("P01 Build Up Center L2")).toBe("buildupcenter");
    expect(periodRestName("X00 Build-up center")).toBe("buildupcenter");
    expect(periodRestName("L08 SSG 11v11 60x38 L6")).toBe(periodRestName("X00 SSG 11v11 60x38"));
    expect(sharedRestName(["P01 Build Up Center L1", "P01 Build Up Center L3"])).toBe("buildupcenter");
    expect(sharedRestName(["P01 Build Up Center L1", "P01 Rondo L2"])).toBeNull();
    expect(sharedRestName(["S12 L1", "S12 L2"])).toBeNull();
  });
});
