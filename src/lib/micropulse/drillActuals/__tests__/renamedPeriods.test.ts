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
