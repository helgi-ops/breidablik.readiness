import { describe, it, expect } from "vitest";
import { buildDrillReport, type DrillLoadRow, type LibDrill, type ReportPlayer } from "../index";

const base = (o: Partial<DrillLoadRow>): DrillLoadRow => ({
  player_id: "p1", period_norm: "x", period_name: "x", period_order: 0, drill_id: null, drill_code: null, bout_no: null, matched_by: null,
  duration_min: 4, player_load: 40, distance_m: 400, vel_b5: 20, vel_b6: 5, max_velocity: 25, ima_accel: 10, ima_decel: 10, ima_cod_total: 6, long_runs: 1,
  ...o,
});
const players = (n: number, gk: string[] = []): ReportPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, position: gk.includes(`p${i + 1}`) ? "GK" : "CM" }));
const S04: LibDrill = { id: "d1", drill_name: "4v4+2", drill_code: "S04", player_load: 40, duration_min: 4, rest_between_reps_s: 120 };

/** n players × the given sets of S04, each set's PL per player from `pl(set, player)`. */
function s04Rows(sets: number[], n: number, pl: (set: number, p: number) => number = () => 40, min: (set: number) => number = () => 4): DrillLoadRow[] {
  const rows: DrillLoadRow[] = [];
  for (const b of sets) for (let p = 1; p <= n; p++) {
    rows.push(base({ player_id: `p${p}`, period_norm: `s04 4v4+2 l${b}`, period_name: `S04 4v4+2 L${b}`, period_order: b, drill_id: "d1", drill_code: "S04", bout_no: b, matched_by: "code", player_load: pl(b, p), duration_min: min(b) }));
  }
  return rows;
}
const warmup = (n: number): DrillLoadRow[] => Array.from({ length: n }, (_, i) => base({ player_id: `p${i + 1}`, period_norm: "upphitun", period_name: "Upphitun", period_order: 0, player_load: 40, duration_min: 10, vel_b5: 0, vel_b6: 0 }));

describe("buildDrillReport", () => {
  it("sums a drill's sets per player and gives its share of the day", () => {
    const r = buildDrillReport({ sessionDate: "2026-12-05", rows: [...warmup(6), ...s04Rows([1, 2, 3, 4], 6)], drills: [S04], plan: null, players: players(6) });
    const u = r.units.find((x) => x.drillId === "d1")!;
    expect(u.sets.map((s) => s.label)).toEqual(["L1", "L2", "L3", "L4"]);
    expect(u.m.pl).toBe(160);
    expect(u.m.min).toBe(16);
    expect(u.m.maxV).toBe(25); // a peak, not summed
    expect(u.share.pl).toBe(80); // 4×40 of 4×40 + 40
    expect(u.share.hsr).toBe(100); // the warm-up had none
    expect(r.verdict?.en).toBe("Most load came from S04 4v4+2: 80% of the session's Player Load in 16 min.");
    expect(r.confidence.tiedPct).toBe(100); // warm-up left out of the tied share
  });

  it("reads each total per minute for the drill and each set (per player)", () => {
    const r = buildDrillReport({ sessionDate: "2026-12-05", rows: s04Rows([1, 2], 6), drills: [S04], plan: null, players: players(6) });
    const u = r.units.find((x) => x.drillId === "d1")!;
    // 2 sets × 4 min; per set per player: 40 PL, 400 m, HSR 25 m (b5 20 + b6 5), sprint 5 m, 10 accels, 10 braking, 6 turns.
    expect(u.pm).toMatchObject({ pl: 10, dist: 100, hsr: 6.25, sprint: 1.25, accel: 2.5, decel: 2.5, cod: 1.5 });
    expect(u.sets[0].pm.pl).toBe(10);
    expect(u.pm.pl).toBe(u.plPerMin);
  });

  it("names a change in intensity between sets at 10%, not at 9%", () => {
    const at = (last: number) => buildDrillReport({ sessionDate: "d", rows: s04Rows([1, 2], 6, (b) => (b === 2 ? last : 40)), drills: [S04], plan: null, players: players(6) });
    expect(at(36).units[0].setChangePct).toBe(-10);
    expect(at(36).facts.some((f) => f.en.includes("set 2 was 10% less intense than set 1"))).toBe(true);
    expect(at(36.4).facts.some((f) => f.en.includes("less intense"))).toBe(false);
  });

  it("compares the plan: sets run and the coach's correction", () => {
    const plan = [{ drill_id: "d1", drill_name: "4v4+2", sets: 4 }];
    const r = buildDrillReport({ sessionDate: "d", rows: s04Rows([1, 2, 3], 6), drills: [S04], plan, players: players(6) });
    const p = r.units[0].plan!;
    expect(p.plannedPl).toBe(160);
    expect(p.pctOfPlan).toBe(75);
    expect(p.sets?.sets).toBe(3);
    expect(r.facts.some((f) => f.en === "S04 4v4+2: planned 4 sets, ran 3.")).toBe(true);
    const fixed = buildDrillReport({ sessionDate: "d", rows: s04Rows([1, 2, 3], 6), drills: [S04], plan: [{ ...plan[0], actual_spec: { sets: 4 } }], players: players(6) });
    expect(fixed.units[0].plan!.sets?.source).toBe("coach");
    expect(fixed.units[0].plan!.sets?.setsDiffer).toBe(false);
  });

  it("lists a planned drill that was not run", () => {
    const r = buildDrillReport({ sessionDate: "d", rows: warmup(3), drills: [S04], plan: [{ drill_id: "d1", drill_name: "4v4+2", sets: 2 }], players: players(3) });
    expect(r.notRun).toEqual([{ drillId: "d1", label: "S04 4v4+2", sets: 2 }]);
    expect(r.facts.some((f) => f.en === "Planned but not run: S04 4v4+2.")).toBe(true);
  });

  it("singles out players at 0.8× and 1.2× the squad's intensity, never goalkeepers", () => {
    const pl = (_: number, p: number) => (p === 1 ? 32 : p === 2 ? 48 : p === 3 ? 20 : 40);
    const r = buildDrillReport({ sessionDate: "d", rows: s04Rows([1, 2], 8, pl), drills: [S04], plan: null, players: players(8, ["p3"]) });
    const u = r.units[0];
    expect(u.stoodOut.map((s) => [s.playerId, s.direction])).toEqual([["p1", "under"], ["p2", "over"]]);
    expect(r.facts.some((f) => f.en.startsWith("Stood out: Player 1 (S04 4v4+2, 20% below"))).toBe(true);
  });

  it("names nobody with fewer than 5 players or when more than a third stand out", () => {
    const few = buildDrillReport({ sessionDate: "d", rows: s04Rows([1], 4, (_, p) => (p === 1 ? 10 : 40)), drills: [S04], plan: null, players: players(4) });
    expect(few.units[0].stoodOut).toEqual([]);
    const many = buildDrillReport({ sessionDate: "d", rows: s04Rows([1], 6, (_, p) => (p <= 3 ? 10 : 40)), drills: [S04], plan: null, players: players(6) });
    expect(many.units[0].stoodOut).toEqual([]);
  });

  it("lists players who missed sets", () => {
    const rows = s04Rows([1, 2, 3], 6).filter((r) => !(r.player_id === "p4" && r.bout_no === 3));
    const r = buildDrillReport({ sessionDate: "d", rows, drills: [S04], plan: null, players: players(6) });
    expect(r.units[0].missedSets).toEqual([{ playerId: "p4", name: "Player 4", ran: 2, of: 3 }]);
  });

  it("shows untied periods under their name and lowers the tied share", () => {
    const rows = [...s04Rows([1], 6), ...Array.from({ length: 6 }, (_, i) => base({ player_id: `p${i + 1}`, period_norm: "spil", period_name: "Spil", period_order: 5 }))];
    const r = buildDrillReport({ sessionDate: "d", rows, drills: [S04], plan: null, players: players(6) });
    expect(r.units.map((u) => [u.label, u.tied])).toEqual([["S04 4v4+2", true], ["Spil", false]]);
    expect(r.confidence.tiedPct).toBe(50);
  });

  it("names where the day's judged movement came from", () => {
    const rows = [...s04Rows([1], 6), ...Array.from({ length: 6 }, (_, i) => base({ player_id: `p${i + 1}`, period_norm: "spil", period_name: "Spil", period_order: 5, vel_b5: 60, vel_b6: 15 }))];
    const r = buildDrillReport({ sessionDate: "d", rows, drills: [S04], plan: null, players: players(6), judged: ["hsr", "frDistance"] });
    expect(r.judged).toEqual(["hsr"]);
    expect(r.facts[0].en).toBe("75% of high-speed running came from Spil.");
  });

  it("is empty with no periods", () => {
    const r = buildDrillReport({ sessionDate: "d", rows: [], drills: [], plan: null, players: [] });
    expect(r.state).toBe("no_periods");
    expect(r.units).toEqual([]);
  });
});
