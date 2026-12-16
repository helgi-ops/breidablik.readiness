import { describe, it, expect } from "vitest";
import type { DrillLoadRow } from "@/lib/micropulse/drillReport";
import {
  classifyStimulus, indexMatchRates, meanStimulus, ownMatchRate, plannedStimulus, samePlan, stimulusBySet, stimulusOfRows, stimulusReason, stimulusVerdict,
  type MatchRateRow,
} from "../stimulus";
import { dayHardIma } from "../hardIma";

const matches = (player: string, n: number, hsrPerMin = 9, imaPerMin = 1): MatchRateRow[] =>
  Array.from({ length: n }, (_, i) => ({ player_id: player, date: `2026-0${(i % 9) + 1}-1${i % 9}`, minutes: 90, hsr: hsrPerMin * 90, ima: imaPerMin * 90 }));
// The rows' accelerations and braking are all of medium intensity and their changes of direction all gentle, unless said.
const bands = (r: DrillLoadRow): DrillLoadRow => ({ ima_accel_med: r.ima_accel, ima_decel_med: r.ima_decel, ima_cod_low: r.ima_cod_total, ...r });
const row = (o: Partial<DrillLoadRow>): DrillLoadRow => bands({
  player_id: "p1", period_norm: "l1", period_name: "L1", period_order: 1, drill_id: "d", drill_code: null, bout_no: 1, matched_by: "code",
  duration_min: 4, player_load: 50, distance_m: 500, vel_b5: 0, vel_b6: 0, max_velocity: 20, ima_accel: 0, ima_decel: 0, ima_cod_total: 0, long_runs: 0,
  ...o,
});

describe("classifyStimulus", () => {
  it("asks both sides, and calls it mixed when both are high", () => {
    expect(classifyStimulus(88, 230)).toBe("mixed");
    expect(classifyStimulus(77, 150)).toBe("mixed");
    expect(classifyStimulus(152, 149)).toBe("locomotive");
    expect(classifyStimulus(88, null)).toBe("locomotive"); // no IMA split: the running alone
    expect(classifyStimulus(45, null)).toBe("mixed");
    expect(classifyStimulus(55, 0)).toBe("locomotive");
    expect(classifyStimulus(54, 70)).toBe("mixed");
    expect(classifyStimulus(35, 400)).toBe("mixed");
    expect(classifyStimulus(34, 400)).toBe("mechanical");
    expect(classifyStimulus(25, 560)).toBe("mechanical");
    expect(classifyStimulus(12, 45)).toBe("light");
    expect(classifyStimulus(null, 300)).toBeNull();
    expect(classifyStimulus(20, null)).toBeNull();
  });
});

describe("ownMatchRate", () => {
  it("needs 3 matches of 45+ min before the day, in the year before", () => {
    const idx = indexMatchRates([...matches("p1", 2), { player_id: "p1", date: "2026-05-05", minutes: 30, hsr: 500, ima: 50 }]);
    expect(ownMatchRate(idx.get("p1"), "2026-12-14")).toBeNull(); // 2 long matches; the 30-min one doesn't count
    const ok = indexMatchRates(matches("p1", 4, 10, 2));
    expect(ownMatchRate(ok.get("p1"), "2026-12-14")).toMatchObject({ hsr: 10, ima: 2, n: 4 });
    expect(ownMatchRate(ok.get("p1"), "2026-01-01")).toBeNull(); // all after the day
  });
});

describe("stimulusOfRows", () => {
  it("reads a tight game as mechanical against each player's own match", () => {
    // p4 has matches but did not play: he only helps make the squad's level (needs 3 players with their own).
    const idx = indexMatchRates([...matches("p1", 5), ...matches("p2", 5, 6, 1.5), ...matches("p4", 5, 8, 1)]);
    // 4 min: p1 9 m HSR (25% of 9/min), 24 starts+stops (600%); p2 6 m (25% of 6/min), 24 (400%).
    // p3 has no matches of his own → the squad's (median 8 HSR/min, 1 acc+brk/min): 8 m = 25%, 0 starts+stops = 0%.
    const rows = [row({ player_id: "p1", vel_b5: 9, ima_accel: 12, ima_decel: 12 }), row({ player_id: "p2", vel_b5: 6, ima_accel: 12, ima_decel: 12 }), row({ player_id: "p3", vel_b5: 8 })];
    expect(stimulusOfRows(rows, "2026-12-14", idx)).toMatchObject({ type: "mechanical", hsrPct: 25, imaPct: 333, players: 3, missing: 0, squadRef: 1 });
    // With no squad level, he is left out.
    expect(stimulusOfRows(rows, "2026-12-14", idx, undefined, null)).toMatchObject({ hsrPct: 25, imaPct: 500, players: 2, missing: 1, squadRef: 0 });
  });

  it("types every set, flags short ones, and reads each player in it", () => {
    const idx = indexMatchRates([...matches("p1", 5), ...matches("p2", 5)]);
    const rows = [
      row({ period_norm: "l1", duration_min: 1.2, vel_b5: 2, ima_accel: 4, ima_decel: 4 }),
      row({ period_norm: "l1", player_id: "p2", duration_min: 1.2, vel_b5: 9, ima_accel: 1, ima_decel: 0 }),
      row({ period_norm: "l2", duration_min: 4, vel_b5: 40 }),
    ];
    const by = stimulusBySet(rows, "2026-12-14", idx);
    const l1 = by.get("l1")!;
    expect(l1).toMatchObject({ short: true, min: 1.2 });
    expect(l1.type).not.toBeNull();
    // p2: 9 m in 1.2 min = 7.5/min = 83% of 9 → locomotive; p1: 2 m = 19%, 6.7 acc+brk/min = 667% → mechanical.
    expect(l1.perPlayer!.map((p) => [p.playerId, p.type, p.hsrPct])).toEqual([["p2", "locomotive", 83], ["p1", "mechanical", 19]]);
    expect(l1.mix).toEqual({ locomotive: 1, mechanical: 1 });
    expect(stimulusReason(l1).en).toContain("Players: 1 locomotive, 1 mechanical.");
    expect(stimulusReason(l1).en).toContain("A short set (1.2 min)");
    expect(by.get("l2")).toMatchObject({ type: "locomotive", hsrPct: 111, short: false });
  });

  it("averages runs and classifies the mean", () => {
    const m = meanStimulus([{ type: "locomotive", hsrPct: 60, imaPct: 120, players: 10, missing: 1 }, { type: "mechanical", hsrPct: 30, imaPct: 200, players: 12, missing: 0 }, null]);
    expect(m).toMatchObject({ type: "mixed", hsrPct: 45, imaPct: 160, runs: 2 });
  });
});

describe("the hard movements", () => {
  const idx = indexMatchRates([...matches("p1", 5, 10, 2)]);
  it("leaves the gentle ones out and counts changes of direction", () => {
    // 4 min: 2 + 1 accelerations, 1 + 0 braking, 8 + 4 changes of direction = 16 → 4 a minute = 200% of 2. The low band is not counted.
    const r = row({ vel_b5: 4, ima_accel: 20, ima_accel_low: 17, ima_accel_med: 2, ima_accel_high: 1, ima_decel: 10, ima_decel_low: 9, ima_decel_med: 1, ima_cod_total: 40, ima_cod_low: 28, ima_cod_med: 8, high_ima: 4 });
    expect(stimulusOfRows([r], "2026-12-14", idx)).toMatchObject({ type: "mechanical", imaPct: 200, imaPerMin: 4, imaPlayers: 1, imaParts: { accel: 0.75, decel: 0.25, cod: 3 } });
  });

  it("reads only-gentle counts as 0, and a total without its bands as no reading", () => {
    expect(stimulusOfRows([row({ vel_b5: 4, ima_accel: 20, ima_accel_low: 20, ima_accel_med: null })], "2026-12-14", idx)).toMatchObject({ type: "light", imaPct: 0 });
    const none = { ima_accel: 20, ima_accel_med: null, ima_decel: 10, ima_decel_med: null, ima_cod_total: 40, ima_cod_low: null };
    expect(stimulusOfRows([row({ vel_b5: 4, ...none })], "2026-12-14", idx)).toMatchObject({ type: null, imaPct: null, imaPlayers: 0 });
    expect(stimulusOfRows([row({ vel_b5: 30, ...none })], "2026-12-14", idx)).toMatchObject({ type: "locomotive", imaPct: null });
  });

  it("reads a match day from its bands, and nothing without them", () => {
    const day = { ima_band1_accel_count: 90, ima_band2_accel_count: 20, ima_band3_accel_count: 5, ima_band1_decel_count: 90, ima_band2_decel_count: 25, ima_band3_decel_count: null, ima_cod_left_low: 200, ima_cod_left_medium: 30, ima_cod_left_high: 6, ima_cod_right_low: 190, ima_cod_right_medium: 28, ima_cod_right_high: 4 };
    expect(dayHardIma(day)).toBe(118);
    expect(dayHardIma({ ...day, ima_band1_accel_count: null, ima_band2_accel_count: null, ima_band3_accel_count: null })).toBeNull();
    expect(dayHardIma({})).toBeNull();
  });

  it("says what a planned locomotive needed when it stopped and turned too much", () => {
    const v = stimulusVerdict({ type: "locomotive", source: "library", why: null }, { type: "mixed", hsrPct: 80, imaPct: 190, players: 12, missing: 0 })!;
    expect(v.text.en).toContain("The running was there; locomotive also needs hard movements under 150%.");
    expect(stimulusReason({ type: "mixed", hsrPct: 80, imaPct: 190, players: 12, missing: 0 }).en).toContain("Mixed: both sides were high");
  });
});

describe("planned against played", () => {
  it("takes the library type, else the pitch size", () => {
    expect(plannedStimulus({ stimulus_type: "locomotive" })).toMatchObject({ type: "locomotive", source: "library" });
    expect(plannedStimulus({ stimulus_type: null, category: "ssg", area_per_player_m2: 75, drill_format: "5v5" })).toMatchObject({ type: "mechanical", source: "pitch" });
    expect(plannedStimulus({ stimulus_type: null, category: "drill", area_per_player_m2: null })).toBeNull();
    expect(samePlan("technical", "light")).toBe(true);
  });

  it("says what it needed when it missed", () => {
    const v = stimulusVerdict({ type: "locomotive", source: "pitch", why: null }, { type: "mixed", hsrPct: 45, imaPct: 70, players: 12, missing: 5 })!;
    expect(v.asPlanned).toBe(false);
    expect(v.text.en).toBe("Planned locomotive (from its pitch size), played mixed: hard movements (IMA) 70% · high-speed running 45% of the players' own match level per minute. Locomotive needs high-speed running of 55% or more; a longer pitch or more space per player gives more (Riboli 2020).");
    const ok = stimulusVerdict({ type: "mechanical", source: "library", why: null }, { type: "mechanical", hsrPct: 30, imaPct: 344, players: 11, missing: 7 })!;
    expect(ok.asPlanned).toBe(true);
    expect(ok.text.is).toBe("Eins og áætlað: vélrænt — kröftugar hreyfingar (IMA) 344% · háhraðahlaup 30% af leikstigi leikmannanna sjálfra á mínútu.");
  });
});

describe("stimulusHitRate", () => {
  const run = (type: "mechanical" | "mixed" | "locomotive" | "light" | null) => ({ stimulus: type ? ({ type } as never) : null });
  const mixed = { type: "mixed" as const, source: "pitch" as const, why: null };

  it("counts each run on its own against the planned type and names the others", async () => {
    const { stimulusHitRate } = await import("../stimulus");
    const h = stimulusHitRate(mixed, [run("mixed"), run("locomotive"), run("mechanical"), run("mixed"), run(null)]);
    expect(h?.typed).toBe(4);
    expect(h?.hits).toBe(2);
    expect(h?.enough).toBe(true);
    expect(h?.text.en).toBe("Gave its planned type (mixed) in 2 of 4 runs — mechanical 1, locomotive 1.");
    expect(h?.text.is).toBe("Gaf áætlaða gerð (blandað) í 2 af 4 keyrslum — vélrænt 1, hlaupaálag 1.");
    expect(h?.short.en).toBe("2 of 4");
  });

  it("says when there are too few runs, and planned technical counts a light run as a hit", async () => {
    const { stimulusHitRate } = await import("../stimulus");
    const h = stimulusHitRate({ type: "technical", source: "library", why: null }, [run("light"), run("mixed")]);
    expect(h?.hits).toBe(1);
    expect(h?.enough).toBe(false);
    expect(h?.text.en).toContain("Too few runs to say what it usually gives (3 needed).");
  });

  it("no planned type: lists what it played as; no typed run: null", async () => {
    const { stimulusHitRate } = await import("../stimulus");
    expect(stimulusHitRate(null, [run("mixed"), run("mixed"), run("light")])?.text.en).toBe("Played as: mixed 2, light / technical 1. No planned type to read it against.");
    expect(stimulusHitRate(mixed, [run(null)])).toBeNull();
  });
});

describe("pitchFix", () => {
  const M24 = { category: "ssg", drill_format: "10v10+GK", field_length_m: 60, field_width_m: 38, area_per_player_m2: 114 };
  const mixed = { type: "mixed" as const, source: "pitch" as const, why: null };

  it("planned mixed, played mechanical, already in the mixed band: 25% more space, same shape, or fewer players", async () => {
    const { pitchFix } = await import("../stimulus");
    const f = pitchFix(mixed, { type: "mechanical", hsrPct: 23, imaPct: 196 }, M24);
    // 114 × 1.25 = 142.5 → 145 m²; 20 players × 145 = 2900 m² at 60:38 → 68 × 43; 2280 / 145 = 15.7 → 8v8 (142.5 m²).
    expect(f?.en).toBe("To make it mixed: about 145 m² per player (now 114) — 68 × 43 m for the same 20 outfield players, or 8 outfield players a side on the same 60 × 38 m. More space per player gives more high-speed running (Riboli 2020). A suggestion, not a rule: rules, touches and coaching change it too.");
    expect(f?.is).toContain("Til að fá blandað: um 145 m² á leikmann (nú 114)");
  });

  it("planned mechanical, played mixed on 120 m²: just inside the 100 m² edge, less space", async () => {
    const { pitchFix } = await import("../stimulus");
    const f = pitchFix({ type: "mechanical", source: "library", why: null }, { type: "mixed", hsrPct: 40, imaPct: 160 }, { ...M24, area_per_player_m2: 120, field_length_m: 60, field_width_m: 40 });
    expect(f?.en).toMatch(/^To make it mechanical: about 90 m² per player \(now 120\)/);
    expect(f?.en).toContain("Less space per player");
  });

  it("as planned, technical, no pitch size or not a game: no suggestion", async () => {
    const { pitchFix } = await import("../stimulus");
    expect(pitchFix(mixed, { type: "mixed", hsrPct: 40, imaPct: 150 }, M24)).toBeNull();
    // Two areas with a run across: the pitch rule knows one area only.
    expect(pitchFix(mixed, { type: "mechanical", hsrPct: 23, imaPct: 196 }, { ...M24, transfer_areas: 2 })).toBeNull();
    expect(pitchFix({ type: "technical", source: "library", why: null }, { type: "mixed", hsrPct: 40, imaPct: 150 }, M24)).toBeNull();
    expect(pitchFix(mixed, { type: "mechanical", hsrPct: 20, imaPct: 200 }, { ...M24, area_per_player_m2: null })).toBeNull();
    expect(pitchFix(mixed, { type: "mechanical", hsrPct: 20, imaPct: 200 }, { ...M24, category: "finishing" })).toBeNull();
  });

  it("at the top of the band there is no more space to give inside it: no suggestion", async () => {
    const { pitchFix } = await import("../stimulus");
    expect(pitchFix(mixed, { type: "mechanical", hsrPct: 20, imaPct: 200 }, { ...M24, area_per_player_m2: 190 })).toBeNull();
  });
});

describe("pitchFix — small changes and shape", () => {
  it("a change under 10% is no suggestion; a square pitch is written long side first", async () => {
    const { pitchFix } = await import("../stimulus");
    // Planned mixed, played locomotive on 114 m²: the band's floor (110) is only 4 m² away → nothing.
    expect(pitchFix({ type: "mixed", source: "pitch", why: null }, { type: "locomotive", hsrPct: 76, imaPct: 136 },
      { category: "ssg", drill_format: "10v10+GK", field_length_m: 60, field_width_m: 38, area_per_player_m2: 114 })).toBeNull();
    const f = pitchFix({ type: "mixed", source: "library", why: null }, { type: "mechanical", hsrPct: 8, imaPct: 233 },
      { category: "possession", drill_format: "9v9+3", field_length_m: 38, field_width_m: 38, area_per_player_m2: 69 });
    expect(f?.en).toContain("43 × 42 m for the same 21 outfield players");
  });
});
