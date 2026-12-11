import { describe, expect, it } from "vitest";
import { buildDrillIntensity, STEADY_RUNS, type IntensityLib, type IntensityRow } from "../index";

const lib = (id: string, name: string, category: string, code: string | null = null): IntensityLib => ({
  id, drill_name: name, drill_code: code, category, player_load: null, duration_min: null, rest_between_reps_s: null,
});
let n = 0;
const row = (date: string, drill: string, player: string, set: number, o: { min: number; pl: number; dist: number; b5?: number; b6?: number; acc?: number; dec?: number }): IntensityRow => ({
  session_date: date, player_id: player, period_norm: `${drill}-${set}`, period_name: `${drill} L${set}`, period_order: n++,
  drill_id: drill, drill_code: null, bout_no: set, matched_by: "code",
  duration_min: o.min, player_load: o.pl, distance_m: o.dist, vel_b5: o.b5 ?? 0, vel_b6: o.b6 ?? 0, max_velocity: null,
  ima_accel: o.acc ?? 0, ima_decel: o.dec ?? 0, ima_cod_total: 0, long_runs: null,
});

describe("buildDrillIntensity", () => {
  it("no drills → says so", () => {
    const d = buildDrillIntensity({ drills: [], rows: [] });
    expect(d.drills).toEqual([]);
    expect(d.verdict.en).toMatch(/No drill/);
  });

  it("per minute over the sets' minutes, the drill = mean of its runs, load per metre per run", () => {
    const drills = [lib("a", "Rondo", "possession"), lib("b", "Long runs", "running")];
    const rows = [
      // Rondo run 1: two sets of 4 min, 40 load + 400 m each per player → 10 load/min, 100 m/min.
      row("2026-12-01", "a", "p1", 1, { min: 4, pl: 40, dist: 400 }), row("2026-12-01", "a", "p1", 2, { min: 4, pl: 40, dist: 400 }),
      row("2026-12-01", "a", "p2", 1, { min: 4, pl: 40, dist: 400 }), row("2026-12-01", "a", "p2", 2, { min: 4, pl: 40, dist: 400 }),
      // Rondo run 2: one set of 5 min, 60 load + 400 m → 12/min, 80 m/min.
      row("2026-12-08", "a", "p1", 1, { min: 5, pl: 60, dist: 400 }),
      // Long runs: 10 min, 50 load, 1500 m → 5/min, 150 m/min.
      row("2026-12-08", "b", "p1", 1, { min: 10, pl: 50, dist: 1500, b5: 200, b6: 50 }),
    ];
    const d = buildDrillIntensity({ drills, rows });
    const a = d.drills.find((x) => x.id === "a")!, b = d.drills.find((x) => x.id === "b")!;
    expect(a.runs).toHaveLength(2);
    expect(a.avg.pl).toBeCloseTo(11, 1);
    expect(a.avg.dist).toBeCloseTo(90, 0);
    expect(a.avg.plPerM).toBeCloseTo((0.1 + 0.15) / 2, 3);
    expect(a.plRange).toEqual({ lo: 10, hi: 12 });
    expect(a.lastDate).toBe("2026-12-08");
    expect(b.avg.hsr).toBeCloseTo(25, 1);
    expect(b.avg.sprint).toBeCloseTo(5, 1);
    expect(b.plRange).toBeNull();
    // Sorted by load per minute, highest first; the verdict names both ends.
    expect(d.drills.map((x) => x.id)).toEqual(["a", "b"]);
    expect(d.verdict.en).toMatch(/Highest load per minute: Rondo/);
    expect(d.verdict.en).toMatch(/lowest: Long runs/);
    expect(d.totalRuns).toBe(3);
    // Fewer than STEADY_RUNS runs is named, with the study.
    expect(STEADY_RUNS).toBe(3);
    expect(d.facts.some((f) => /Clubb 2022/.test(f.en))).toBe(true);
  });

  it("warm-ups are listed but never named in the verdict", () => {
    const drills = [lib("w", "Warm up", "warmup"), lib("s", "SSG 6v6", "ssg")];
    const rows = [
      row("2026-12-01", "w", "p1", 1, { min: 10, pl: 200, dist: 1000 }),
      row("2026-12-01", "s", "p1", 1, { min: 4, pl: 40, dist: 400 }),
    ];
    const d = buildDrillIntensity({ drills, rows });
    expect(d.drills.find((x) => x.id === "w")!.kind).toBe("warmup");
    expect(d.verdict.en).not.toMatch(/Warm up/);
    expect(d.verdict.en).toMatch(/SSG 6v6/);
  });

  it("rows of a drill not in the library are left out", () => {
    const d = buildDrillIntensity({ drills: [lib("a", "Rondo", "possession")], rows: [row("2026-12-01", "zz", "p1", 1, { min: 4, pl: 40, dist: 400 })] });
    expect(d.drills).toEqual([]);
  });
});

describe("guessed ties and names", () => {
  it("periods tied by order are left out and counted", () => {
    const r = row("2026-12-02", "a", "p1", 1, { min: 4, pl: 40, dist: 400 });
    const d = buildDrillIntensity({ drills: [lib("a", "Rondo", "possession")], rows: [{ ...r, matched_by: "order" }] });
    expect(d.drills).toEqual([]);
    expect(d.guessedRuns).toBe(1);
    expect(d.confidence.en).toMatch(/by order/);
  });
  it("the bracket at the end of a library name is dropped in the sentences", async () => {
    const { shortDrillName } = await import("../index");
    expect(shortDrillName("10v10+GK High-speed running (MicroPulse SSG guide; Riboli 2020; estimated)")).toBe("10v10+GK High-speed running");
    expect(shortDrillName("Rondo")).toBe("Rondo");
  });
});

describe("vsUsual — a day's drill against its own usual", () => {
  const drills = [lib("a", "Rondo", "possession")];
  const rows = [
    row("2026-12-01", "a", "p1", 1, { min: 5, pl: 50, dist: 500 }), // 10/min, 100 m/min
    row("2026-12-04", "a", "p1", 1, { min: 5, pl: 60, dist: 500 }), // 12/min
    row("2026-12-09", "a", "p1", 1, { min: 5, pl: 70, dist: 600 }), // the day itself: 14/min
  ];
  const d = buildDrillIntensity({ drills, rows }).drills[0];

  it("usual = mean of the runs before the day only", async () => {
    const { vsUsual } = await import("../index");
    const r = vsUsual(d, "2026-12-09", { pl: 14, dist: 120 })!;
    expect(r.n).toBe(2);
    expect(r.usual.pl).toBeCloseTo(11, 5);
    expect(r.pct.pl).toBeCloseTo(27.3, 1);
    expect(r.direction).toBe("more");
    expect(r.text.en).toMatch(/^More intense than usual: load 14\.0\/min against 11\.0 \(\+27%\)/);
    expect(r.text.en).toMatch(/few, read with care/);
  });

  it("within 10% reads as about the same; the first run says so; no runs → null", async () => {
    const { vsUsual } = await import("../index");
    expect(vsUsual(d, "2026-12-09", { pl: 11.5, dist: 100 })!.direction).toBe("same");
    expect(vsUsual(d, "2026-12-01", { pl: 10, dist: 100 })!.direction).toBe("first");
    expect(vsUsual(undefined, "2026-12-09", { pl: 10, dist: 100 })).toBeNull();
  });

  it("usualForReport skips untied units and warm-ups", async () => {
    const { usualForReport } = await import("../index");
    const m = new Map([["a", d]]);
    const pm = { pl: 14, dist: 120, hsr: null, sprint: null, accel: null, decel: null, cod: null, expl: null };
    const out = usualForReport([
      { key: "d:a", drillId: "a", tied: true, warmup: false, pm },
      { key: "p:x", drillId: null, tied: false, warmup: false, pm },
      { key: "d:a2", drillId: "a", tied: true, warmup: true, pm },
    ], m, "2026-12-09");
    expect([...out.keys()]).toEqual(["d:a"]);
  });
});

describe("against the player's own match peak", () => {
  const drills = [lib("a", "Rondo", "possession"), lib("w", "Warm Up", "warmup")];
  // p1: 3-min sets (→ 3-min window), 30 load + 300 m each → 10/min, 100 m/min.
  // p2: same, no match peak → left out and counted.
  const rows = [
    row("2026-12-09", "a", "p1", 1, { min: 3, pl: 30, dist: 300 }), row("2026-12-09", "a", "p1", 2, { min: 3, pl: 30, dist: 300 }),
    row("2026-12-09", "a", "p2", 1, { min: 3, pl: 30, dist: 300 }),
    row("2026-12-09", "w", "p1", 1, { min: 8, pl: 40, dist: 800 }),
  ];
  const peaks = [
    // p1's 3-min match peaks: 16/min + 200 m/min, 20 + 160 → medians 18 load, 180 m; a 2024 match is too old, a later match never counts.
    { player_id: "p1", date: "2026-08-01", window_min: 3, pl: 16, dist: 200 },
    { player_id: "p1", date: "2026-09-01", window_min: 3, pl: 20, dist: 160 },
    { player_id: "p1", date: "2024-09-01", window_min: 3, pl: 99, dist: 999 },
    { player_id: "p1", date: "2026-12-20", window_min: 3, pl: 1, dist: 1 },
    { player_id: "p1", date: "2026-09-01", window_min: 5, pl: 5, dist: 50 },
  ];

  it("set ÷ own peak of about the same length, median of the year's matches before the day", async () => {
    const { peakWindowFor, peakText } = await import("../index");
    expect([peakWindowFor(1.5), peakWindowFor(3.9), peakWindowFor(4), peakWindowFor(12)]).toEqual([1, 3, 5, 5]);
    const d = buildDrillIntensity({ drills, rows, peaks });
    const a = d.drills.find((x) => x.id === "a")!;
    const p = a.runs[0].peak!;
    expect(p.pl).toBe(Math.round((10 / 18) * 100)); // 56
    expect(p.dist).toBe(Math.round((100 / 180) * 100)); // 56
    expect(p).toMatchObject({ players: 1, missing: 1, matches: 2, windows: [3] });
    expect(a.peakAvg).toEqual({ pl: 56, dist: 56, runs: 1 });
    expect(peakText(p).en).toMatch(/^load 56% · distance 56% of the players' own hardest 3 min in a match/);
    expect(d.facts.some((f) => /hardest match minutes/.test(f.en))).toBe(true);
    // Warm-ups are not read against the match.
    expect(d.drills.find((x) => x.id === "w")!.peakAvg).toBeNull();
  });

  it("no match peaks → no peak read", () => {
    const d = buildDrillIntensity({ drills, rows });
    expect(d.drills.find((x) => x.id === "a")!.runs[0].peak ?? null).toBeNull();
    expect(d.drills.find((x) => x.id === "a")!.peakAvg).toBeNull();
  });
});
