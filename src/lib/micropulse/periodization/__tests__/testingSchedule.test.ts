import { describe, it, expect } from "vitest";
import { recommendTestingSchedule, testsForBlock, AEROBIC_TESTS, AEROBIC_TEST_KEYS, isAerobicMode, aerobicModeOf, testShortName,
  SCHEDULE_KEYS, isScheduleKey, scheduleTestName, scheduleTestGroups } from "../testingSchedule";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FITNESS_TESTS } from "@/lib/micropulse/load/fitnessTests";

describe("recommendTestingSchedule", () => {
  it("schedules aerobic re-tests at block boundaries (baseline + mid + end)", () => {
    const plans = recommendTestingSchedule({ preseasonWeeks: 6, hasVald: true });
    const aer = plans.find((p) => p.protocol.key === "aerobic")!;
    expect(aer.weeks[0]).toBe(1);                 // baseline
    expect(aer.weeks[aer.weeks.length - 1]).toBe(6); // end
    expect(aer.weeks.length).toBe(3);             // baseline + mid + end
    expect(aer.priority).toBe("core");
  });

  it("max strength profiles at the start and end only", () => {
    const plans = recommendTestingSchedule({ preseasonWeeks: 6, hasVald: true });
    const st = plans.find((p) => p.protocol.key === "maxStrength")!;
    expect(st.weeks).toEqual([1, 6]);
  });

  it("CMJ is weekly monitoring when VALD is available", () => {
    const plans = recommendTestingSchedule({ preseasonWeeks: 5, hasVald: true });
    const cmj = plans.find((p) => p.protocol.key === "cmj")!;
    expect(cmj.weeks).toEqual([1, 2, 3, 4, 5]);
  });

  it("omits CMJ + NordBord when VALD is absent", () => {
    const plans = recommendTestingSchedule({ preseasonWeeks: 5, hasVald: false });
    expect(plans.some((p) => p.protocol.key === "cmj")).toBe(false);
    expect(plans.some((p) => p.protocol.key === "nordbord")).toBe(false);
    expect(plans.some((p) => p.protocol.key === "aerobic")).toBe(true); // aerobic always present
  });

  it("respects the preferred aerobic mode", () => {
    expect(recommendTestingSchedule({ preseasonWeeks: 4, aerobicMode: "yo_yo_ir1" }).find((p) => p.protocol.key === "aerobic")!.protocol.name.en).toContain("Yo-Yo");
    expect(recommendTestingSchedule({ preseasonWeeks: 4, aerobicMode: "mas_vameval" }).find((p) => p.protocol.key === "aerobic")!.protocol.name.en).toContain("VAMEVAL");
    expect(recommendTestingSchedule({ preseasonWeeks: 4, aerobicMode: null }).find((p) => p.protocol.key === "aerobic")!.protocol.name.en).toContain("30-15");
    expect(recommendTestingSchedule({ preseasonWeeks: 4 }).find((p) => p.protocol.key === "aerobic")!.protocol.name.en).toContain("30-15");
  });

  it("every protocol carries HOW cues + a citation", () => {
    for (const p of recommendTestingSchedule({ preseasonWeeks: 6, hasVald: true, hasGps: true })) {
      expect(p.protocol.how.length).toBeGreaterThan(0);
      expect(p.protocol.cite.length).toBeGreaterThan(0);
      expect(p.weeks.every((w) => w >= 1 && w <= 6)).toBe(true);
    }
  });

  it("degrades to a 1-2 week pre-season without duplicate weeks", () => {
    const plans = recommendTestingSchedule({ preseasonWeeks: 1, hasVald: true });
    const aer = plans.find((p) => p.protocol.key === "aerobic")!;
    expect(aer.weeks).toEqual([1]);
    const two = recommendTestingSchedule({ preseasonWeeks: 2 }).find((p) => p.protocol.key === "aerobic")!;
    expect(two.weeks).toEqual([1, 2]);
  });
});

describe("aerobic test choice — the six Conditioning tests", () => {
  it("offers exactly the six aerobic tests of the shared registry, named as the registry names them", () => {
    expect(AEROBIC_TESTS.map((o) => o.key)).toEqual([...AEROBIC_TEST_KEYS]);
    for (const o of AEROBIC_TESTS) {
      expect(o.label).toEqual(FITNESS_TESTS[o.key].label);
      expect(o.cite).toBe(FITNESS_TESTS[o.key].citation);
    }
    expect(isAerobicMode("yo_yo_ir2")).toBe(true);
    expect(isAerobicMode("sprint_max")).toBe(false); // not an aerobic test
    expect(isAerobicMode("yoyo_ir1")).toBe(false);   // the old key is gone
  });

  it("every choice gives a protocol with cues + a citation, for the pre-season and for each block", () => {
    for (const k of AEROBIC_TEST_KEYS) {
      const aer = recommendTestingSchedule({ preseasonWeeks: 6, aerobicMode: k }).find((p) => p.protocol.key === "aerobic")!;
      expect(FITNESS_TESTS[k].label.en.startsWith(aer.protocol.name.en.split(" ")[0])).toBe(true); // same test
      expect(aer.protocol.how.length).toBeGreaterThan(0);
      expect(aer.protocol.cite.length).toBeGreaterThan(0);
      expect(testsForBlock("accum", { aerobicMode: k }).protocols[0].name.en).toBe(aer.protocol.name.en);
    }
  });

  it("a Yo-Yo never promises a running speed; a speed test does", () => {
    for (const k of ["yo_yo_ir1", "yo_yo_ir2"] as const) {
      const o = AEROBIC_TESTS.find((x) => x.key === k)!;
      expect(o.output).toBe("capacity");
      const p = recommendTestingSchedule({ preseasonWeeks: 4, aerobicMode: k }).find((x) => x.protocol.key === "aerobic")!.protocol;
      expect(p.prescribes.en).toMatch(/no running speed/);
    }
    for (const k of ["msft_beep", "mas_vameval", "mas_run_4min", "mas_run_5min", "mas_run_6min", "mas_tt_1000_shuttle", "mas_tt_1200", "mas_tt_1600", "mas_tt_2000"] as const) {
      expect(AEROBIC_TESTS.find((x) => x.key === k)!.output).toBe("mas");
      expect(recommendTestingSchedule({ preseasonWeeks: 4, aerobicMode: k }).find((x) => x.protocol.key === "aerobic")!.protocol.prescribes.en).toMatch(/MAS/);
    }
    expect(AEROBIC_TESTS.find((x) => x.key === "ift_30_15")!.note.en).toMatch(/estimate/);
  });

  it("the 4-min run is a team test again, beside the 6-min run and the time trials", () => {
    expect(aerobicModeOf("mas_run_4min")).toBe("mas_run_4min");
    expect(aerobicModeOf("mas_run_6min")).toBe("mas_run_6min");
    expect(aerobicModeOf("mas_tt_1000_shuttle")).toBe("mas_tt_1000_shuttle");
    expect(aerobicModeOf("mas_vameval")).toBe("mas_vameval");
    expect(aerobicModeOf("nope")).toBeNull();
    expect(isAerobicMode("mas_run_4min")).toBe(true);
  });

  it("the Aerobic chip names the chosen test; other chips keep their short name", () => {
    expect(testShortName("aerobic", "yo_yo_ir1").en).toBe("Yo-Yo IR1");
    expect(testShortName("aerobic", null).en).toBe("Aerobic");
    expect(testShortName("cmj", "yo_yo_ir1").en).toBe("CMJ");
  });
});

describe("purity boundary", () => {
  it("does not import readiness / decision / load-target engines", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync(new URL("../testingSchedule.ts", import.meta.url), "utf8");
    const imports = src.split("\n").filter((l) => /^\s*import\b/.test(l)).join("\n");
    for (const bad of ["readiness", "resolveFinalState", "stage4", "athlete_decision", "loadTarget"]) {
      expect(imports.includes(bad)).toBe(false);
    }
  });
});

describe("every test can be scheduled (2026-11-30)", () => {
  it("lists the recommended five plus every registry test, IMTP, ForceFrame, screen and body composition", () => {
    for (const k of ["aerobic", "cmj", "maxStrength", "nordbord", "sprint", "yo_yo_ir1", "mas_run_4min", "sprint_10m", "sprint_30m", "cod_505", "imtp", "forceframe", "movement_screen", "body_composition"]) {
      expect(isScheduleKey(k)).toBe(true);
    }
    // 505 is one calendar entry for both sides
    expect(isScheduleKey("cod_505_left")).toBe(false);
    expect(isScheduleKey("readiness")).toBe(false);
    expect(new Set(SCHEDULE_KEYS).size).toBe(SCHEDULE_KEYS.length);
  });

  it("names every key; the recommended aerobic entry names the team's test and it is not listed twice", () => {
    expect(scheduleTestName("aerobic", "mas_run_4min")).toEqual(FITNESS_TESTS.mas_run_4min.label);
    expect(scheduleTestName("cod_505").en).toBe("505 change of direction (left + right)");
    for (const k of SCHEDULE_KEYS) expect(scheduleTestName(k).en).not.toBe(k);
    const listed = scheduleTestGroups("mas_run_4min").flatMap((g) => g.keys);
    expect(listed.filter((k) => k === "mas_run_4min")).toEqual([]);
    expect(listed.length).toBe(SCHEDULE_KEYS.length - 1);
  });

  it("the table's check constraint allows exactly SCHEDULE_KEYS", () => {
    const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20261208080000_coach_test_schedule_1200_shuttle_1400.sql"), "utf8");
    const inList = sql.match(/check \(test_key in \(([^)]*)\)\)/)![1];
    expect(inList.split(",").map((x) => x.trim().replace(/'/g, ""))).toEqual(SCHEDULE_KEYS);
  });
});

