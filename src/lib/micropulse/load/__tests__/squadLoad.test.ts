import { describe, it, expect } from "vitest";
import { quadrantZones, medianOf } from "../quadrantZones";
import { buildSquadIntensity, buildSquadLoad, type SquadLoadPlayer } from "../squadLoad";

describe("quadrantZones", () => {
  it("splits at the squad median; on the median counts as high", () => {
    const pts = [
      { playerId: "a", externalLoad: 6000, internalCost: 500 }, // risk
      { playerId: "b", externalLoad: 3000, internalCost: 500 }, // decoupled
      { playerId: "c", externalLoad: 6000, internalCost: 200 }, // peak
      { playerId: "d", externalLoad: 3000, internalCost: 200 }, // low
    ];
    const z = quadrantZones(pts);
    expect(z.xMed).toBe(4500);
    expect([...z.zoneOf.values()]).toEqual(["risk", "decoupled", "peak", "low"]);
    expect(z.counts).toEqual({ risk: 1, decoupled: 1, peak: 1, low: 1 });
    expect(medianOf([3, 1, 2])).toBe(2);
  });
});

const day = (date: string, o: Record<string, unknown>) => ({ date, ...o });
const player = (id: string, history: Array<Record<string, unknown>>): SquadLoadPlayer => ({ id, name: `Player ${id}`, position: "CM", history });

describe("buildSquadLoad", () => {
  it("7d / 28d / ratio per metric, drops empty columns, lists jumps above 1.3", () => {
    // 28-day history: three light days long ago, three heavy days this week → distance ratio > 1.3.
    const h = [
      day("2026-11-15", { total_distance: 4000 }), day("2026-11-18", { total_distance: 4000 }), day("2026-11-22", { total_distance: 4000 }),
      day("2026-12-05", { total_distance: 8000 }), day("2026-12-07", { total_distance: 8000 }), day("2026-12-09", { total_distance: 8000 }),
    ];
    const r = buildSquadLoad([player("1", h)], "2026-12-09", "football", "full");
    expect(r.metrics.map((m) => m.key)).toEqual(["totalDistance"]); // the other metrics have no data anywhere
    expect(r.rows[0].snapshots[0]).toEqual({ a7: "8000", c28: "6000", acwr: 8000 / 6000 });
    expect(r.spikes).toHaveLength(1);
    expect(r.spikes[0].metric).toBe("Total Dist");
  });
});

describe("buildSquadIntensity", () => {
  it("7d · 28d means of the per-minute readings, empty columns dropped", () => {
    const h = [
      day("2026-11-20", { total_distance: 6000, meterage_per_minute: 100, velocity_band5_total_distance: 300, velocity_band6_total_distance: 0 }), // 60 min, hsr 5/min
      day("2026-12-08", { total_distance: 6000, meterage_per_minute: 100, velocity_band5_total_distance: 540, velocity_band6_total_distance: 60 }), // hsr 10/min, sprint 1/min
    ];
    const r = buildSquadIntensity([player("1", h)], "2026-12-09");
    const ids = r.cols.map((c) => c.id);
    expect(ids).toEqual(["mPerMin", "pm-hsr", "pm-sprint"]);
    const hsr = r.rows[0].v.find((x) => x.id === "pm-hsr")!;
    expect(hsr).toEqual({ id: "pm-hsr", a7: 10, c28: 7.5 });
  });
});
