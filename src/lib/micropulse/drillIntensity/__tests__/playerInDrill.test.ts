import { describe, expect, it } from "vitest";
import { buildPlayerInDrill, drillClass } from "../playerInDrill";
import type { IntensityLib, IntensityRow } from "../index";
import type { MatchRateRow } from "../stimulus";

const lib = (id: string, code: string, category = "ssg"): IntensityLib =>
  ({ id, drill_name: `Game ${code}`, drill_code: code, category, area_per_player_m2: null } as unknown as IntensityLib);
/** Every player's match level: 10 m high-speed running and 1 hard movement per minute, from 3 matches before July. */
const rates = (ids: string[]): MatchRateRow[] => ids.flatMap((p) => ["2026-06-01", "2026-06-08", "2026-06-15"].map((date) =>
  ({ player_id: p, date, minutes: 90, hsr: 900, ima: 90, dist: 9000, eff: null } as MatchRateRow)));
const row = (date: string, drill: string, p: string, hsr: number): IntensityRow => ({
  session_date: date, player_id: p, period_norm: `${drill} l1`, period_name: drill, period_order: 1, drill_id: drill, drill_code: null,
  bout_no: null, matched_by: "code", duration_min: 10, player_load: 50, distance_m: 1000, vel_b5: hsr, vel_b6: 0,
} as unknown as IntensityRow);

const IDS = ["a", "b", "c", "d", "e", "cb"];
const names = Object.fromEntries(IDS.map((i) => [i, `Player ${i.toUpperCase()}`]));

describe("the player in the drill", () => {
  it("a drill's kind: code letter, possession, else size from m² per player", () => {
    expect(drillClass({ drill_code: "S12", category: "ssg", area_per_player_m2: null })).toBe("S");
    expect(drillClass({ drill_code: null, category: "possession", area_per_player_m2: null })).toBe("P");
    expect(drillClass({ drill_code: null, category: "ssg", area_per_player_m2: 150 })).toBe("M");
    expect(drillClass({ drill_code: null, category: "warmup", area_per_player_m2: null })).toBeNull();
  });

  it("finds the one who keeps getting less of his match than his teammates, with a top-up", () => {
    const rows: IntensityRow[] = [];
    ["2026-07-10", "2026-07-17", "2026-07-24"].forEach((date) => {
      for (const p of IDS) rows.push(row(date, "m1", p, p === "cb" ? 20 : 60)); // teammates 60% of match, cb 20%
    });
    const r = buildPlayerInDrill({ drills: [lib("m1", "M05")], rows, rates: rates(IDS), names, positions: { cb: { en: "Defenders", is: "Varnarmenn" } } });
    expect(r.findings).toHaveLength(1);
    const f = r.findings[0];
    expect(f).toMatchObject({ playerId: "cb", cls: "M", metric: "hsr", runs: 3, shortRuns: 3 });
    expect(f.ratio).toBeCloseTo(0.33, 2);
    // (60% − 20%) of his 10 m a minute over 10 minutes = 40 m.
    expect(f.topUp).toBe(40);
    expect(f.topUpText?.en).toBe("Top-up after medium-sided games: about 40 m of high-speed running.");
    expect(r.verdict.en).toBe("1 player keeps coming out short in the same kind of drill: Player CB.");
    expect(f.line.is).toMatch(/^Stuttur í 3 af 3 skiptum í miðlungsstórum spilum/);
  });

  it("not judged where the drill hardly gives it, nor from two runs", () => {
    const rows: IntensityRow[] = [];
    ["2026-07-10", "2026-07-17", "2026-07-24"].forEach((date) => {
      for (const p of IDS) rows.push(row(date, "p1", p, p === "cb" ? 0 : 10)); // teammates only 10% of match: not a real part
    });
    ["2026-07-10", "2026-07-17"].forEach((date) => { for (const p of IDS) rows.push(row(date, "m1", p, p === "cb" ? 10 : 60)); });
    const r = buildPlayerInDrill({ drills: [lib("p1", "P01", "possession"), lib("m1", "M05")], rows, rates: rates(IDS), names });
    expect(r.findings).toHaveLength(0);
    expect(r.verdict.en).toMatch(/^Not enough runs yet/);
  });
});
