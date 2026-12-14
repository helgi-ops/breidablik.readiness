import { describe, it, expect } from "vitest";
import type { DrillLoadRow } from "@/lib/micropulse/drillReport";
import {
  classifyStimulus, indexMatchRates, meanStimulus, ownMatchRate, plannedStimulus, samePlan, stimulusBySet, stimulusOfRows, stimulusReason, stimulusVerdict,
  type MatchRateRow,
} from "../stimulus";

const matches = (player: string, n: number, hsrPerMin = 9, adPerMin = 1): MatchRateRow[] =>
  Array.from({ length: n }, (_, i) => ({ player_id: player, date: `2026-0${(i % 9) + 1}-1${i % 9}`, minutes: 90, hsr: hsrPerMin * 90, ad: adPerMin * 90 }));
const row = (o: Partial<DrillLoadRow>): DrillLoadRow => ({
  player_id: "p1", period_norm: "l1", period_name: "L1", period_order: 1, drill_id: "d", drill_code: null, bout_no: 1, matched_by: "code",
  duration_min: 4, player_load: 50, distance_m: 500, vel_b5: 0, vel_b6: 0, max_velocity: 20, ima_accel: 0, ima_decel: 0, ima_cod_total: 0, long_runs: 0,
  ...o,
});

describe("classifyStimulus", () => {
  it("decides on the running side first, then the starts and stops", () => {
    expect(classifyStimulus(88, 230)).toBe("locomotive");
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
    const idx = indexMatchRates([...matches("p1", 2), { player_id: "p1", date: "2026-05-05", minutes: 30, hsr: 500, ad: 50 }]);
    expect(ownMatchRate(idx.get("p1"), "2026-12-14")).toBeNull(); // 2 long matches; the 30-min one doesn't count
    const ok = indexMatchRates(matches("p1", 4, 10, 2));
    expect(ownMatchRate(ok.get("p1"), "2026-12-14")).toMatchObject({ hsr: 10, ad: 2, n: 4 });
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
    expect(stimulusOfRows(rows, "2026-12-14", idx)).toMatchObject({ type: "mechanical", hsrPct: 25, adPct: 333, players: 3, missing: 0, squadRef: 1 });
    // With no squad level, he is left out.
    expect(stimulusOfRows(rows, "2026-12-14", idx, undefined, null)).toMatchObject({ hsrPct: 25, adPct: 500, players: 2, missing: 1, squadRef: 0 });
  });

  it("types every set, flags short ones, and reads each player in it", () => {
    const idx = indexMatchRates([...matches("p1", 5), ...matches("p2", 5)]);
    const rows = [
      row({ period_norm: "l1", duration_min: 1.2, vel_b5: 2, ima_accel: 4, ima_decel: 4 }),
      row({ period_norm: "l1", player_id: "p2", duration_min: 1.2, vel_b5: 9, ima_accel: 1, ima_decel: 1 }),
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
    const m = meanStimulus([{ type: "locomotive", hsrPct: 60, adPct: 120, players: 10, missing: 1 }, { type: "mechanical", hsrPct: 30, adPct: 200, players: 12, missing: 0 }, null]);
    expect(m).toMatchObject({ type: "mixed", hsrPct: 45, adPct: 160, runs: 2 });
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
    const v = stimulusVerdict({ type: "locomotive", source: "pitch", why: null }, { type: "mixed", hsrPct: 45, adPct: 70, players: 12, missing: 5 })!;
    expect(v.asPlanned).toBe(false);
    expect(v.text.en).toBe("Planned locomotive (from its pitch size), played mixed: high-speed running 45% · accelerations + braking 70% of the players' own match level per minute. Locomotive needs high-speed running of 55% or more; a longer pitch or more space per player gives more (Riboli 2020).");
    const ok = stimulusVerdict({ type: "mechanical", source: "library", why: null }, { type: "mechanical", hsrPct: 30, adPct: 344, players: 11, missing: 7 })!;
    expect(ok.asPlanned).toBe(true);
    expect(ok.text.is).toBe("Eins og áætlað: vélrænt — háhraðahlaup 30% · hraðaaukningar + hemlanir 344% af leikstigi leikmannanna sjálfra á mínútu.");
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
