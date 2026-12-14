import { describe, it, expect } from "vitest";
import { buildDrillReport, restingKeys, type DrillLoadRow, type LibDrill, type ReportPlayer } from "../index";

const row = (o: Partial<DrillLoadRow>): DrillLoadRow => ({
  player_id: "p1", period_norm: "s12 l1", period_name: "S12 L1", period_order: 1, drill_id: "d1", drill_code: "S12", bout_no: 1, matched_by: "code",
  duration_min: 1.2, player_load: 17, distance_m: 150, vel_b5: 2, vel_b6: 0, max_velocity: 20, ima_accel: 3, ima_decel: 4, ima_cod_total: 20, long_runs: 0,
  ...o,
});
const players = (n: number): ReportPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, position: "CM" }));
const S12: LibDrill = { id: "d1", drill_name: "SSG 5v5 25x30", drill_code: "S12", player_load: null, duration_min: null, rest_between_reps_s: null };

/** A rotation: 10 play set 1 while 8 wait (≈ 12 m/min), then the other way round in set 2. */
function rotation(): DrillLoadRow[] {
  const rows: DrillLoadRow[] = [];
  for (const b of [1, 2]) for (let p = 1; p <= 18; p++) {
    const plays = b === 1 ? p <= 10 : p > 8;
    rows.push(row({
      player_id: `p${p}`, period_norm: `s12 l${b}`, period_name: `S12 L${b}`, bout_no: b, period_order: b,
      ...(plays ? {} : { player_load: 1, distance_m: 14, vel_b5: 0, ima_accel: 0, ima_decel: 0, ima_cod_total: 1 }),
    }));
  }
  return rows;
}

describe("players resting in a set", () => {
  it("finds the waiting half of a rotation and nobody in an even drill", () => {
    const k = restingKeys(rotation());
    expect(k.size).toBe(16); // 8 waiting in each set
    expect(k.has("s12 l1|p11")).toBe(true);
    expect(k.has("s12 l1|p1")).toBe(false);
    // A tight rondo: everyone at 40–60 m/min → nobody rests.
    const rondo = Array.from({ length: 8 }, (_, i) => row({ player_id: `p${i + 1}`, distance_m: 48 + i * 3 }));
    expect(restingKeys(rondo).size).toBe(0);
    // Too few players to tell a group.
    expect(restingKeys([row({ player_id: "a" }), row({ player_id: "b", distance_m: 5 }), row({ player_id: "c" })]).size).toBe(0);
  });

  it("leaves them out of the set's mean but keeps them in the day's shares and as present", () => {
    const r = buildDrillReport({ sessionDate: "2026-12-11", rows: rotation(), drills: [S12], plan: null, players: players(18) });
    const u = r.units.find((x) => x.drillId === "d1")!;
    expect(u.sets.map((s) => [s.players, s.resting])).toEqual([[10, 8], [10, 8]]);
    expect(u.sets[0].pm.dist).toBe(125); // 150 m in 1.2 min — not dragged down by the 8 waiting
    expect(u.players).toBe(18);
    expect(u.missedSets).toEqual([]); // waiting is not missing
  });
});
