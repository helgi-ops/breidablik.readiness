import { describe, it, expect } from "vitest";
import type { DrillLoadRow } from "@/lib/micropulse/drillReport";
import { indexMatchRates, stimulusOfRows, type MatchRateRow, type PlannedStimulus } from "../stimulus";
import { buildDrillWhy, sameSpace, whyRun, type WhyDrill } from "../why";

const DATE = "2026-12-15";
const P = ["p1", "p2", "p3", "p4"];
// Match: 120 m, 8 m high-speed and 2 hard movements a minute.
const rates: MatchRateRow[] = P.flatMap((p) => ["2026-09-01", "2026-09-08", "2026-09-15"].map((date) => ({ player_id: p, date, minutes: 90, hsr: 720, ima: 180, dist: 10800 })));
const idx = indexMatchRates(rates);
// The rows' accelerations and braking are all of medium intensity and their changes of direction all gentle, unless said.
const bands = (r: DrillLoadRow): DrillLoadRow => ({ ima_accel_med: r.ima_accel, ima_decel_med: r.ima_decel, ima_cod_low: r.ima_cod_total, ...r });
const row = (p: string, set: number, hsr: number, o: Partial<DrillLoadRow> = {}): DrillLoadRow => bands({
  player_id: p, period_norm: `l${set}`, period_name: `P11 L${set}`, period_order: set, drill_id: "d", drill_code: "P11", bout_no: set, matched_by: "code",
  duration_min: 3, player_load: 42, distance_m: 420, vel_b5: hsr, vel_b6: 0, max_velocity: 25, ima_accel: 3, ima_decel: 5, ima_cod_total: 20, long_runs: 0, ...o,
});
const drill: WhyDrill = { id: "d", code: "P11", name: "Possession 10v7+1", category: "possession", format: "10v7+1", lengthM: 40, widthM: 30, areaPerPlayer: 66.67 };
const mixed: PlannedStimulus = { type: "mixed", source: "pitch", why: null };
const why = (rows: DrillLoadRow[], o: { planned?: PlannedStimulus | null; near?: ReturnType<typeof whyRun>[]; before?: ReturnType<typeof whyRun>; drill?: WhyDrill } = {}) => {
  const sets = new Set(rows.map((r) => r.period_norm)).size, min = sets * 3;
  const per = (k: "vel_b5" | "distance_m" | "ima_accel" | "ima_decel") => rows.reduce((s, r) => s + Number(r[k]), 0) / new Set(rows.map((r) => r.player_id)).size / min;
  return buildDrillWhy({
    drill: o.drill ?? drill, planned: o.planned === undefined ? mixed : o.planned, idx, rows, near: o.near, before: o.before,
    run: { date: DATE, sets, min, maxV: 27, pm: { dist: per("distance_m"), hsr: per("vel_b5"), sprint: 0, accel: per("ima_accel"), decel: per("ima_decel"), cod: 6.7 }, stimulus: stimulusOfRows(rows, DATE, idx) },
  });
};
const text = (w: ReturnType<typeof why>, k: string) => w?.points.find((p) => p.key === k)?.text.en ?? "";

describe("buildDrillWhy", () => {
  it("says which number decided it, and splits the running into pace and high-speed share", () => {
    // 18 m in 3 min = 6 m a minute = 75% of 8.
    const w = why(P.flatMap((p) => [row(p, 1, 18), row(p, 2, 18), row(p, 3, 18)]));
    expect(w?.type).toBe("locomotive");
    expect(w?.headline.en).toContain("6.0 m a minute per player against 8.0");
    expect(w?.headline.en).toContain("75%");
    expect(w?.sums.map((s) => [s.key, s.pct])).toEqual([["ima", 133], ["hsr", 75], ["dist", 117], ["share", 64]]);
    expect(text(w, "running")).toContain("more than in a match (120)");
    expect(text(w, "running")).toContain("less than in a match (6.7%)");
    expect(text(w, "starts")).toContain("Under the 150% that counts as high, so the running set the type.");
    expect(text(w, "spread")).toContain("No single set decides it.");
  });

  it("calls it mixed when both sides are high, and says what would have made it locomotive", () => {
    const w = why(P.flatMap((p) => [row(p, 1, 18, { ima_decel: 9 }), row(p, 2, 18, { ima_decel: 9 }), row(p, 3, 18, { ima_decel: 9 })]));
    expect(w?.type).toBe("mixed");
    expect(w?.headline.en).toContain("Both sides were high, so it is mixed: hard movements (IMA) 4.0 a minute per player against 2.0 in their own matches, 200% (150% or more)");
    expect(text(w, "starts")).toContain("weighs the same as the running, so it is mixed and not locomotive");
    expect(text(w, "flip")).toContain("high-speed running per player"); // 20 points of running is nearer than 50 of IMA
  });

  it("reads the running alone when the IMA split was not sent, and says so", () => {
    const none = { ima_accel_med: null, ima_decel_med: null, ima_cod_low: null };
    const w = why(P.flatMap((p) => [row(p, 1, 18, none), row(p, 2, 18, none)]));
    expect(w?.type).toBe("locomotive");
    expect(w?.headline.en).toContain("There was no IMA reading to set against it.");
    expect(w?.confidence.en).toContain("so the type is read from the running alone");
    expect(w?.sums.map((s) => s.key)).toEqual(["hsr", "dist", "share"]);
  });

  it("gives the metres that would have changed it, and adds up", () => {
    const w = why(P.flatMap((p) => [row(p, 1, 18, { ima_decel: 2 }), row(p, 2, 18, { ima_decel: 2 }), row(p, 3, 18, { ima_decel: 2 })]));
    // 75% → 55% of 8 m over 9 min = 14.4 m less than 54.
    expect(text(w, "flip")).toContain("Under about 40 m of high-speed running per player over the 9.0 min (it was 54 m), 5 m less in each set, would have made it mixed.");
  });

  it("says how many players it was read on, and that a short drill moves easily", () => {
    const long = why(P.flatMap((p) => [row(p, 1, 18), row(p, 2, 18)]));
    expect(long?.confidence.en).toBe("4 players read.");
    const rows = P.map((p) => row(p, 1, 12, { duration_min: 2 }));
    const short = buildDrillWhy({ drill, planned: mixed, idx, rows, run: { date: DATE, sets: 1, min: 2, maxV: 25, pm: { dist: 140, hsr: 6, accel: 1, decel: 2 }, stimulus: stimulusOfRows(rows, DATE, idx) } });
    expect(short?.confidence.en).toContain("Only 2.0 min: a few metres move the type a lot.");
  });

  it("does not print the same count twice when starts and stops sit right under the line", () => {
    // 1.0 + 2.0 = 3.0 a minute = 149% of a 2.01 match level.
    const near = indexMatchRates(rates.map((r) => ({ ...r, ima: 181 })));
    const rows = P.map((p) => row(p, 1, 1, { ima_decel: 6 }));
    const w = buildDrillWhy({ drill, planned: { type: "mechanical", source: "pitch", why: null }, idx: near, rows, run: { date: DATE, sets: 1, min: 3, maxV: 20, pm: { dist: 140, hsr: 0.3, accel: 1, decel: 2 }, stimulus: stimulusOfRows(rows, DATE, near) } });
    expect(w?.type).toBe("light");
    expect(text(w, "flip")).toContain("right on the line between light / technical and mechanical (hard movements 149%, the line is 150%)");
  });

  it("names the set that decides the type", () => {
    const w = why(P.flatMap((p) => [row(p, 1, 60), row(p, 2, 10), row(p, 3, 8)]), { planned: null });
    expect(w?.type).toBe("locomotive");
    expect(text(w, "spread")).toContain("1 of 3 sets read locomotive");
    expect(text(w, "spread")).toContain("Without set 1 it would have read mixed");
  });

  it("says a drill sits on the line instead of rounding to the same metres", () => {
    const w = why(P.flatMap((p) => [row(p, 1, 8.5, { ima_decel: 8 }), row(p, 2, 8.5, { ima_decel: 8 })]));
    expect(w?.type).toBe("mixed");
    expect(text(w, "flip")).toContain("right on the line between mechanical and mixed");
  });

  it("reads the space against the other drills, and asks to check the pitch when it ran more than the space gives", () => {
    const rows = P.flatMap((p) => [row(p, 1, 18), row(p, 2, 18)]);
    const p08 = whyRun("space", { ...drill, id: "x", code: "P08", format: "9v9+3" }, { date: "2026-12-11", sets: 3, min: 8.4, pm: { dist: 113, hsr: 0.7 }, stimulus: { type: "mechanical", hsrPct: 8, imaPct: 233, players: 18, missing: 0 } });
    const w = why(rows, { near: [p08] });
    expect(text(w, "space")).toContain("67 m² per player usually gives mixed, not locomotive.");
    expect(text(w, "space")).toContain("P08 (9v9+3, 11 Dec) mechanical, high-speed running 8%");
    expect(text(w, "space")).toContain("the space alone does not explain it");
    expect(text(w, "space")).toContain("If the pitch was 40 × 30 m as listed, the reason is in how it was played");
    expect(w?.runs.map((r) => r.who)).toEqual(["this", "space"]);
    expect(w?.blind.en).toContain("who was in the 10 and who in the 7");
    // An estimated pitch is said to be one; a listed pitch is not.
    expect(text(w, "space")).not.toContain("estimate");
    expect(text(why(rows, { drill: { ...drill, name: "10v10+GK (Riboli 2020; estimated)" } }), "space")).toContain("The listed pitch is an estimate, not measured");
    // A drill whose space fits is not questioned.
    expect(text(why(rows, { drill: { ...drill, areaPerPlayer: 190 } }), "space")).not.toContain("as listed");
  });

  it("has nothing to say without a type", () => {
    expect(buildDrillWhy({ drill, planned: null, idx: indexMatchRates([]), rows: [row("p1", 1, 5)], run: { date: DATE, sets: 1, min: 3, maxV: null, pm: {}, stimulus: null } })).toBeNull();
  });
});

describe("sameSpace", () => {
  it("takes games and possession within 15%, nearest first, never the drill itself", () => {
    const o = (id: string, areaPerPlayer: number | null, category = "ssg") => ({ id, areaPerPlayer, category });
    expect(sameSpace(drill, [o("a", 75), o("b", 68), o("c", 90), o("d", 66.67), o("e", 67, "running"), o("f", null)]).map((x) => x.id)).toEqual(["b", "a"]);
  });

  it("names the runs between two areas, keeps the size of one, and leaves one-area drills out", () => {
    const two: WhyDrill = { ...drill, transferAreas: 2 };
    const w = why(P.flatMap((p) => [row(p, 1, 18), row(p, 2, 18)]), { drill: two });
    const t = text(w, "space");
    expect(t).toContain("2 areas of 40 × 30 m with a run across when the ball changes sides: 67 m² per player");
    expect(t).toContain("The runs between the areas are the likely reason; GPS was not read by place, so it is not proven.");
    expect(t).not.toContain("as listed");
    expect(w?.runs[0].transferAreas).toBe(2);
    const one = { id: "o", category: "possession", areaPerPlayer: 67 };
    expect(sameSpace(two, [one])).toHaveLength(0);
    expect(sameSpace(two, [{ ...one, transferAreas: 2 }])).toHaveLength(1);
    expect(sameSpace(drill, [one, { ...one, id: "t", transferAreas: 2 }]).map((d) => d.id)).toEqual(["o"]);
  });
});
