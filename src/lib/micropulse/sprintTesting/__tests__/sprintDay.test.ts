import { describe, expect, it } from "vitest";
import { buildSprintDay, buildSprintHistory, median, PROFILE_MIN_RUNNERS, vsPositionText, type SprintRow } from "../sprintDay";

const D = "2026-12-08";
const run = (playerId: string, thirty: number, split10: number | null, date = D, source = "vald_smartspeed"): SprintRow[] => [
  { playerId, date, type: "sprint_30m", seconds: thirty, split10, source, notes: null },
  ...(split10 != null ? [{ playerId, date, type: "sprint_10m" as const, seconds: split10, split10: null, source, notes: null }] : []),
];
const roster = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i}` }));

describe("buildSprintDay", () => {
  it("no rows → not present, never an estimate", () => {
    const d = buildSprintDay([], roster(3), null, "male_football");
    expect(d.present).toBe(false);
    expect(d.players).toEqual([]);
  });

  it("verdict: tested of roster, squad medians; the 10 m and 10–30 m come from the same run", () => {
    const rows = [...run("p0", 4.0, 1.7), ...run("p1", 4.2, 1.75), ...run("p2", 4.4, 1.8)];
    const d = buildSprintDay(rows, roster(5), null, "male_football");
    expect(d.date).toBe(D);
    expect(d.tested).toBe(3);
    expect(d.untested).toEqual(["Player 3", "Player 4"]);
    expect(d.medians).toEqual({ ten: 1.75, flying: 2.45, thirty: 4.2 });
    expect(d.verdict.en).toBe("3 of 5 ran the 30 m on 8 Dec: squad median 4.200 s (10 m 1.750 s, 10–30 m 2.450 s)");
    expect(d.verdict.is).toBe("3 af 5 hlupu 30 m 8. des.: miðgildi hópsins 4,200 s (10 m 1,750 s, 10–30 m 2,450 s)");
    expect(d.players.map((p) => p.playerId)).toEqual(["p0", "p1", "p2"]);
    expect(d.players[0]).toMatchObject({ ten: 1.7, flying: 2.3, thirty: 4.0, flyingKmh: 31.3, rank: { thirty: 1, ten: 1, flying: 1 } });
  });

  it("the day's fastest 10 m from ANOTHER run is shown beside, never subtracted from the 30 m", () => {
    const rows: SprintRow[] = [
      { playerId: "p0", date: D, type: "sprint_30m", seconds: 4.2, split10: 1.78, source: "vald_smartspeed", notes: null },
      { playerId: "p0", date: D, type: "sprint_10m", seconds: 1.72, split10: null, source: "vald_smartspeed", notes: null },
    ];
    const p = buildSprintDay(rows, roster(1), null, null).players[0];
    expect(p.ten).toBe(1.78);
    expect(p.flying).toBe(2.42);
    expect(p.fastestTenOtherRun).toBe(1.72);
  });

  it("a 30 m without a split has no 10–30 m; a 10 m alone still counts", () => {
    const rows: SprintRow[] = [
      { playerId: "p0", date: D, type: "sprint_30m", seconds: 4.2, split10: null, source: "manual", notes: null },
      { playerId: "p1", date: D, type: "sprint_10m", seconds: 1.8, split10: null, source: "manual", notes: null },
    ];
    const d = buildSprintDay(rows, roster(2), null, null);
    expect(d.players.find((p) => p.playerId === "p0")).toMatchObject({ ten: null, flying: null, thirty: 4.2, source: "Typed in" });
    expect(d.players.find((p) => p.playerId === "p1")).toMatchObject({ ten: 1.8, thirty: null });
  });

  it("vs own: first test, new best, and a real change only at 3% or more (Altmann 2019)", () => {
    const rows = [...run("p0", 4.3, 1.8, "2026-10-01"), ...run("p0", 4.15, 1.75), ...run("p1", 4.2, 1.76, "2026-10-01"), ...run("p1", 4.25, 1.77), ...run("p2", 4.1, 1.7)];
    const d = buildSprintDay(rows, roster(3), D, null);
    const by = (id: string) => d.players.find((p) => p.playerId === id)!;
    expect(by("p0").vsOwn).toMatchObject({ status: "best", previous: 4.3, changePct: -3.5, real: true });
    expect(by("p1").vsOwn).toMatchObject({ status: "slower", previous: 4.2, changePct: 1.2, real: false });
    expect(by("p2").vsOwn.status).toBe("first");
    expect(d.facts.some((f) => f.en === "1 ran a new own best (1 by 3% or more) · 1 on their first test.")).toBe(true);
  });

  it("picks the asked test day, else the newest; the list of test days is newest first", () => {
    const rows = [...run("p0", 4.3, 1.8, "2026-10-01"), ...run("p0", 4.15, 1.75)];
    expect(buildSprintDay(rows, roster(1), "2026-10-01", null).date).toBe("2026-10-01");
    expect(buildSprintDay(rows, roster(1), "2026-01-01", null).date).toBe(D);
    expect(buildSprintDay(rows, roster(1), null, null).testDays).toEqual([D, "2026-10-01"]);
  });

  it("players off the roster are left out", () => {
    const d = buildSprintDay([...run("x", 4.0, 1.7), ...run("p0", 4.2, 1.75)], roster(1), null, null);
    expect(d.players.map((p) => p.playerId)).toEqual(["p0"]);
  });
});

describe("profile: acceleration or speed (MicroPulse's description, from 8 runners)", () => {
  const squad = (extra: SprintRow[] = []) => [
    ...Array.from({ length: 7 }, (_, i) => run(`p${i}`, 4.2, 1.75)).flat(),
    ...extra,
  ];
  it("not shown under 8 runners", () => {
    const d = buildSprintDay(squad(), roster(10), null, null);
    expect(d.players.every((p) => p.profile == null)).toBe(true);
    expect(d.confidence.en).toContain(`profile shown from ${PROFILE_MIN_RUNNERS} runners`);
  });
  it("a slow 10 m with an ordinary 10–30 m → acceleration relatively weaker; the reverse → speed; close → even", () => {
    const d = buildSprintDay(squad([...run("p7", 4.3, 1.85), ...run("p8", 4.35, 1.75), ...run("p9", 4.22, 1.76)]), roster(10), null, null);
    const by = (id: string) => d.players.find((p) => p.playerId === id)!.profile!;
    expect(by("p7").kind).toBe("acceleration");
    expect(by("p8").kind).toBe("speed");
    expect(by("p9").kind).toBe("even");
    expect(by("p0").kind).toBe("even");
    expect(d.facts.some((f) => /1 relatively weaker in acceleration \(0–10 m\), 1 in speed \(10–30 m\), 8 even/.test(f.en))).toBe(true);
  });
});

describe("reference group (one cited group, never a grade)", () => {
  it("men's football: squad medians against Oleksy 2024", () => {
    const d = buildSprintDay(run("p0", 4.17, 1.74), roster(1), null, "male_football");
    expect(d.facts[0].en).toBe("Squad median: 30 m 4.170 s, same as the reference (≈4.17 s); 10 m 1.740 s, same as the reference (≈1.74 s) (Oleksy 2024). Set-ups differ, so this is a guide, not a grade.");
    expect(d.facts[0].is).toContain("sama og viðmiðið (≈4,17 s)");
  });
  it("no reference for an unknown population", () => {
    const d = buildSprintDay(run("p0", 4.17, 1.74), roster(1), null, "other");
    expect(d.facts.some((f) => /reference/.test(f.en))).toBe(false);
  });
});

describe("buildSprintHistory", () => {
  it("newest first, change vs the previous test, best marked", () => {
    const h = buildSprintHistory([...run("p0", 4.3, 1.8, "2026-10-01"), ...run("p0", 4.15, 1.75)]);
    expect(h.map((d) => d.date)).toEqual([D, "2026-10-01"]);
    expect(h[0]).toMatchObject({ thirty: 4.15, ten: 1.75, flying: 2.4, changePct: -3.5, real: true, best: true });
    expect(h[1]).toMatchObject({ changePct: null, best: false });
  });
  it("median helper", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("position comparison", () => {
  const posRoster = [
    { id: "cb1", name: "CB one", position: "CB" },
    { id: "cb2", name: "CB two", position: "CB" },
    { id: "cb3", name: "CB three", position: "CB" },
    { id: "rb", name: "Right back", position: "RB" },
    { id: "lb", name: "Left back", position: "LB" },
    { id: "gk", name: "Keeper", position: "GK" },
    { id: "np", name: "No position", position: null },
  ];
  const rows = [
    ...run("cb1", 4.0, 1.7), ...run("cb2", 4.3, 1.75), ...run("cb3", 4.32, 1.76),
    ...run("rb", 4.1, 1.72), ...run("lb", 4.2, 1.74), ...run("gk", 4.5, 1.85), ...run("np", 4.2, 1.73),
  ];
  const d = buildSprintDay(rows, posRoster, null, "male_football", "football");
  const by = (id: string) => d.players.find((p) => p.playerId === id)!;

  it("compares with the median of the OTHER players in the group; 3% or more is faster / slower", () => {
    // cb1 4.00 vs median(4.30, 4.32) = 4.31 → −7.2% → faster
    expect(by("cb1").vsPosition).toEqual({ metric: "30 m", pct: -7.2, others: 2, kind: "faster" });
    // cb2 4.30 vs median(4.00, 4.32) = 4.16 → +3.4% → slower
    expect(by("cb2").vsPosition).toMatchObject({ pct: 3.4, kind: "slower" });
    expect(vsPositionText(by("cb1"))).toBe("Centre backs: -7.2% (faster)");
    expect(vsPositionText(by("cb1"), true)).toBe("Miðverðir: -7,2% (hraðari)");
  });

  it("RB and LB are one group (full backs); under 2 others → no comparison, said in words", () => {
    expect(by("rb").position?.key).toBe("FB");
    expect(by("rb").vsPosition).toBeNull();
    expect(vsPositionText(by("rb"))).toBe("Full backs: too few");
    expect(vsPositionText(by("np"))).toBe("No position");
    expect(by("gk").vsPosition).toBeNull();
  });

  it("groups that ran, in squad order, with their medians", () => {
    expect(d.byPosition.map((g) => [g.key, g.n, g.thirty])).toEqual([["GK", 1, 4.5], ["CB", 3, 4.3], ["FB", 2, 4.15]]);
    expect(d.byPosition[1]).toMatchObject({ ten: 1.75, flying: 2.55 });
  });

  it("within 3% is 'same'", () => {
    const rs = [...run("a", 4.2, 1.7), ...run("b", 4.25, 1.7), ...run("c", 4.15, 1.7)];
    const ros = [{ id: "a", name: "A", position: "CM" }, { id: "b", name: "B", position: "DM" }, { id: "c", name: "C", position: "CM" }];
    const p = buildSprintDay(rs, ros, null, null).players.find((x) => x.playerId === "a")!;
    expect(p.vsPosition).toMatchObject({ kind: "same", pct: 0 });
    expect(vsPositionText(p)).toBe("Central mids: 0% (same)");
  });
});
