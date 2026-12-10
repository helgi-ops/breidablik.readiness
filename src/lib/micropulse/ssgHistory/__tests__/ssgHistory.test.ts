import { describe, it, expect } from "vitest";
import type { LibDrill, ReportPlayer } from "@/lib/micropulse/drillReport";
import {
  buildSsgDetail, buildSsgOverview, looksLikeSsg, rankFormatsFor, sideKey, sortFormats, ssgDay, RUN_CHANGE_PCT,
  type SsgFormat, type SsgLightRow, type SsgRow,
} from "../index";

const fmt = (o: Partial<SsgFormat> & { id: string; name: string }): SsgFormat => ({
  code: null, category: "ssg", format: null, side: sideKey(o.format ?? o.name), lengthM: 65, widthM: 58, areaPerPlayer: 188, players: 20, goalkeepers: 2,
  stimulus: "locomotive", diagramUrl: "/drills/ssg/x.svg", reps: null, guide: true, ...o,
});
const F10 = fmt({ id: "d10", name: "10v10+GK Distance", format: "10v10+GK" });
const F10B = fmt({ id: "d10b", name: "10v10+GK Sprints", format: "10v10+GK", lengthM: 90, widthM: 60 });
const F6 = fmt({ id: "d6", name: "6v6+1+GK Mixed", format: "6v6+1+GK" });
const LIB: LibDrill = { id: "d10", drill_name: F10.name, drill_code: null, player_load: null, duration_min: 16, rest_between_reps_s: 120, category: "ssg" };
const players = (n: number, gk: string[] = []): ReportPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, position: gk.includes(`p${i + 1}`) ? "GK" : "CM" }));

/** n players × `sets` sets of "SSG 10v10" on a day, tied to d10; PL per set per player from `pl`. */
function run(date: string, sets: number, n: number, pl: (p: number) => number = () => 40, min = 4, dist = 400): SsgRow[] {
  const rows: SsgRow[] = [];
  for (let b = 1; b <= sets; b++) for (let p = 1; p <= n; p++) {
    rows.push({
      session_date: date, player_id: `p${p}`, period_norm: `ssg 10v10 ${b}`, period_name: `SSG 10v10 ${b}`, period_order: b, drill_id: "d10", drill_code: null, bout_no: b, matched_by: "manual",
      duration_min: min, player_load: pl(p), distance_m: dist, vel_b5: 20, vel_b6: 5, max_velocity: 25, ima_accel: 4, ima_decel: 4, ima_cod_total: 8, long_runs: 0,
    });
  }
  return rows;
}
const light = (date: string, name: string, drillId: string | null, n: number, min = 4): SsgLightRow[] =>
  Array.from({ length: n }, (_, i) => ({ session_date: date, drill_id: drillId, period_norm: name.toLowerCase(), period_name: name, player_id: `p${i + 1}`, duration_min: min }));

describe("sideKey / looksLikeSsg", () => {
  it("reads sides and floaters, never keepers", () => {
    expect(sideKey("10v10+GK")).toBe("10v10");
    expect(sideKey("6v6+1+GK")).toBe("6v6+1");
    expect(sideKey("SSG 10v10+1 3")).toBe("10v10+1");
    expect(sideKey("9v9 + 3")).toBe("9v9+3");
    expect(sideKey("SSG 11V11 1")).toBe("11v11");
    expect(sideKey("Rondo")).toBeNull();
  });
  it("takes SSG or NvN periods, never a warm-up", () => {
    expect(looksLikeSsg("SSG 10v10 3")).toBe(true);
    expect(looksLikeSsg("7v3 Rondo 4")).toBe(true);
    expect(looksLikeSsg("Rondo")).toBe(false);
    expect(looksLikeSsg("Warm Up 4v4")).toBe(false);
  });
  it("ranks the same format first, then the same sides", () => {
    const r = rankFormatsFor("6v6", [F10, F6]);
    expect(r.same).toEqual([]);
    expect(r.near.map((f) => f.id)).toEqual(["d6"]);
    expect(rankFormatsFor("10v10", [F10, F10B, F6]).same.map((f) => f.id)).toEqual(["d10", "d10b"]);
  });
});

describe("buildSsgOverview", () => {
  it("counts runs per game by day and names the latest", () => {
    const o = buildSsgOverview({
      formats: [F10, F6],
      tied: [...light("2026-12-02", "SSG 10v10 1", "d10", 3), ...light("2026-12-02", "SSG 10v10 2", "d10", 3), ...light("2026-12-09", "SSG 10v10 1", "d10", 3)],
      untied: [],
    });
    const f = o.formats.find((x) => x.id === "d10")!;
    expect(f.runs).toBe(2);
    expect(f.lastDate).toBe("2026-12-09");
    expect(o.formats.find((x) => x.id === "d6")!.runs).toBe(0);
    expect(o.verdict.en).toBe("1 small-sided game has GPS load, from 2 runs. Latest: 10v10+GK Distance, 9 Dec.");
    expect(o.facts.some((x) => x.en.includes("more than once"))).toBe(true);
  });

  it("groups untied SSG periods into one block per day and suggests the game the name was tied to last", () => {
    const o = buildSsgOverview({
      formats: [F10, F6],
      tied: light("2026-12-02", "SSG 10v10 1", "d10", 3),
      untied: [
        ...light("2026-12-09", "SSG 10v10 1", null, 4, 4.2), ...light("2026-12-09", "SSG 10v10 2", null, 4, 4.4),
        ...light("2026-12-04", "SSG 6v6 1", null, 5, 2), ...light("2026-12-09", "Rondo", null, 4), ...light("2026-12-09", "Warm Up", null, 4),
      ],
    });
    expect(o.candidates.map((c) => `${c.date} ${c.base}`)).toEqual(["2026-12-09 SSG 10v10", "2026-12-04 SSG 6v6"]);
    const c = o.candidates[0];
    expect(c.periods.map((p) => p.name)).toEqual(["SSG 10v10 1", "SSG 10v10 2"]);
    expect(c.minutes).toBe(8.6);
    expect(c.players).toBe(4);
    expect(c.side).toBe("10v10");
    expect(c.suggestedId).toBe("d10");
    expect(c.suggestedFrom).toBe("2026-12-02");
    expect(o.candidates[1].suggestedId).toBeNull();
    expect(o.facts[0].en).toContain("2 blocks of SSG periods");
  });

  it("says so when nothing is tied yet", () => {
    const o = buildSsgOverview({ formats: [F10], tied: [], untied: [] });
    expect(o.verdict.en).toBe("No small-sided game has GPS load tied to it yet.");
    expect(o.confidence.en).toContain("No game has a code yet");
  });
});

describe("buildSsgDetail", () => {
  const detail = (rows: SsgRow[], pl = players(6)) => buildSsgDetail({ format: F10, description: "study text", lib: LIB, rows, players: pl });

  it("keeps every run on its own, newest first", () => {
    const d = detail([...run("2026-12-02", 5, 6), ...run("2026-12-09", 6, 6), ...run("2026-12-03", 5, 6)]);
    expect(d.runs.map((r) => r.date)).toEqual(["2026-12-09", "2026-12-03", "2026-12-02"]);
    expect(d.runs[0].sets).toBe(6);
    expect(d.runs[0].m.pl).toBe(240); // 6 sets × 40 per player
    expect(d.runs[0].m.min).toBe(24);
    expect(d.runs[0].pm.pl).toBe(10);
    expect(d.runs[2].vsPrev.pl).toBeUndefined(); // the first run has nothing before it
    expect(d.runs[0].periods).toHaveLength(6);
    expect(d.runs[0].how).toBe("manual");
  });

  it("reads the last run against the one before per minute, at the 10% line", () => {
    expect(RUN_CHANGE_PCT).toBe(10);
    const at = (lastPl: number) => detail([...run("2026-12-02", 5, 6, () => 40), ...run("2026-12-09", 6, 6, () => lastPl)]);
    const more = at(44);
    expect(more.compare?.direction).toBe("more");
    expect(more.compare?.pct).toBe(10);
    expect(more.verdict.en).toBe("The last run (9 Dec) was more intense than the one before (2 Dec): load per minute 11.0 against 10.0 (+10%).");
    expect(more.verdict.is).toBe("Síðasta keyrsla (9. des.) var ákafari en sú á undan (2. des.): álag á mínútu 11,0 á móti 10,0 (+10%).");
    expect(at(43.6).compare?.direction).toBe("same");
    expect(at(36).compare?.direction).toBe("less");
    // More sets is not more intense: the same load per set reads the same per minute.
    expect(at(40).compare?.pct).toBe(0);
    expect(at(40).facts.some((f) => f.en.includes("9 Dec: 6 sets, 24.0 min per player. 2 Dec: 5 sets, 20.0 min per player."))).toBe(true);
  });

  it("compares the players who ran both times, goalkeepers left out", () => {
    const rows = [
      ...run("2026-12-02", 2, 6, () => 40),
      ...run("2026-12-09", 2, 5, (p) => (p === 2 ? 48 : 40)), // p6 missed the second run, p2 worked harder
    ];
    const d = detail(rows, players(6, ["p1"]));
    expect(d.compare?.bothCount).toBe(4); // p2–p5 (p1 is the keeper, p6 ran once)
    expect(d.compare?.players[0]).toMatchObject({ playerId: "p2", plPct: 20 });
    expect(d.compare?.movedCount).toBe(1);
    expect(d.facts.some((f) => f.en.startsWith("4 outfield players ran both times; for 1 of them"))).toBe(true);
  });

  it("one run: no comparison yet", () => {
    const d = detail(run("2026-12-09", 3, 6));
    expect(d.compare).toBeNull();
    expect(d.verdict.en).toBe("Run once: 9 Dec, 3 sets, 12.0 min per player. The next run will be read against this one.");
    expect(d.facts[0].en).toContain("distance 100 m");
  });

  it("no runs: says how the load comes in", () => {
    const d = detail([]);
    expect(d.runs).toEqual([]);
    expect(d.verdict.en).toBe("Not run with GPS yet.");
    const coded = buildSsgDetail({ format: { ...F10, code: "M07" }, description: null, lib: LIB, rows: [], players: [] });
    expect(coded.facts[0].en).toContain("“M07 L1”");
  });

  it("ignores rows tied to another game", () => {
    const other = run("2026-12-05", 2, 6).map((r) => ({ ...r, drill_id: "d6" }));
    expect(detail([...other, ...run("2026-12-09", 2, 6)]).runs).toHaveLength(1);
  });
});

describe("ssgDay", () => {
  it("writes the day in both languages", () => {
    expect(ssgDay("2026-12-09", "en")).toBe("9 Dec");
    expect(ssgDay("2026-12-09", "is")).toBe("9. des.");
  });
});

describe("sortFormats", () => {
  it("smallest sides first, then floaters, then the smallest pitch; unreadable formats last", () => {
    const g = (id: string, side: string | null, lengthM: number | null, widthM: number | null) => fmt({ id, name: id, side, lengthM, widthM });
    const out = sortFormats([
      g("ten-big", "10v10", 105, 65), g("odd", null, 20, 20), g("three", "3v3", 20, 12), g("six-plus", "6v6+1", 40, 33),
      g("ten-small", "10v10", 65, 58), g("six", "6v6", 48, 36), g("six-nopitch", "6v6", null, null),
    ]);
    expect(out.map((f) => f.id)).toEqual(["three", "six", "six-nopitch", "six-plus", "ten-small", "ten-big", "odd"]);
  });
});
