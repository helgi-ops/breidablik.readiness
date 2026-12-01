import { describe, expect, it } from "vitest";
import { isWarmupPeriod, summarizePeriods, type PeriodLoadRow } from "../unmatched";

const r = (date: string, name: string, player: string, dur: number, drill: string | null, by: string | null = drill ? "code" : null, order = 0): PeriodLoadRow => ({
  session_date: date, period_norm: name.toLowerCase(), period_name: name, period_order: order, drill_id: drill, matched_by: by, player_id: player, duration_min: dur,
});

describe("unmatched periods", () => {
  it("knows a warm-up by its W code or its name", () => {
    expect(isWarmupPeriod("W01 Rondo activation")).toBe(true);
    expect(isWarmupPeriod("Upphitun")).toBe(true);
    expect(isWarmupPeriod("Warm-up")).toBe(true);
    expect(isWarmupPeriod("S04 4v4+2 L1")).toBe(false);
  });

  it("share of training minutes tied to a drill, warm-up not counted", () => {
    const rows = [
      r("2026-12-05", "Upphitun", "P1", 15, null, null, 0), r("2026-12-05", "Upphitun", "P2", 15, null, null, 0),
      r("2026-12-05", "S04 4v4+2 L1", "P1", 4, "d1", "code", 1), r("2026-12-05", "S04 4v4+2 L1", "P2", 4, "d1", "code", 1),
      r("2026-12-05", "S04 4v4+2 L2", "P1", 4, "d1", "code", 2),
      r("2026-12-05", "S07 4v4", "P1", 12, null, null, 3), r("2026-12-05", "S07 4v4", "P2", 12, null, null, 3),
      r("2026-12-04", "Finishing", "P1", 20, "d2", "name", 0),
    ];
    const { periods, kpi } = summarizePeriods(rows);
    expect(kpi.totalMin).toBe(40); // 4 + 4 + 12 + 20
    expect(kpi.matchedMin).toBe(28);
    expect(kpi.pct).toBe(70);
    expect(kpi.unmatchedCount).toBe(1);
    expect(kpi.targetPct).toBe(95);
    // Newest day first, then period order.
    expect(periods.map((p) => p.periodName)).toEqual(["Upphitun", "S04 4v4+2 L1", "S04 4v4+2 L2", "S07 4v4", "Finishing"]);
    const s07 = periods.find((p) => p.periodName === "S07 4v4")!;
    expect(s07).toMatchObject({ players: 2, minutes: 12, unknownCode: "S07", drillId: null });
  });
});
