import { describe, expect, it } from "vitest";
import { buildPlayerProfile, buildProfileCard, profileDate, type ProfileMetricInput } from "../buildPlayerProfile";
import { cmjMetrics, enduranceMetrics, imtpMetric, limbMetrics, sprintMetrics, topSpeedMetric } from "../adapters";

const TODAY = "2026-12-07";

const sprint = (rows: Array<[string, number, string?]>, type = "sprint_10m") =>
  rows.map(([test_date, result_value, source]) => ({ test_date, test_type: type, result_value, source: source ?? "vald_smartspeed" }));

describe("buildProfileCard", () => {
  it("first test is a starting point, with low confidence", () => {
    const [m] = sprintMetrics(sprint([["2026-12-07", 1.72]]), "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.name).toBe("10 m sprint");
    expect(c.value).toBe("1.720 s");
    expect(c.verdict).toBe("First test: this is your starting point.");
    expect(c.confidence).toBe("1 test: a starting point, not yet a trend.");
    expect(c.how).toBe("Timing gates (VALD SmartSpeed)");
    // published group, worded as faster / slower than, with its citation
    expect(c.facts).toContain("0.02 s faster than the reference (≈1.74 s): 87 Polish first-league professionals (Oleksy 2024).");
    expect(c.why?.matters).toMatch(/\(.+\)$/); // research line carries its study
  });

  it("new best names the previous best; twice the test's noise on gates is real (2026-12-18)", () => {
    const [m] = sprintMetrics(sprint([["2026-08-12", 1.82], ["2026-12-07", 1.74]]), "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.newBest).toBe(true);
    expect(c.verdict).toBe("New best. Your previous best was 1.820 s (12 Aug 2026).");
    expect(c.facts[0]).toBe("0.080 s faster since your last test (12 Aug 2026): twice the test's normal noise or more, so a real change.");
    expect(c.retest).toBe("better");
    expect(c.notes.join(" ")).toMatch(/normal noise .*±2%.*Hopkins 2000/);
  });

  it("worse than best says by how much, and a small change is within test noise", () => {
    const [m] = sprintMetrics(sprint([["2026-08-12", 1.70], ["2026-12-07", 1.72]]), "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.verdict).toBe("0.020 s slower than your best (1.700 s, 12 Aug 2026).");
    expect(c.facts[0]).toMatch(/within the test's normal noise/);
    expect(c.retest).toBe("same");
  });

  it("marks an old result and never compares with teammates", () => {
    const [m] = cmjMetrics([{ date: "2026-03-01", jumpHeightCm: 41.2, rsiMod: 0.52, relPeakPowerWkg: 55 }], "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.old).toBe(true);
    expect(JSON.stringify(c)).not.toMatch(/team|squad|percentile|position group/i);
  });

  it("no reference when the population has none: the value stands alone", () => {
    const [m] = sprintMetrics(sprint([["2026-12-07", 1.9]]), "male_basketball");
    expect(buildProfileCard(m, TODAY)!.facts).toEqual([]);
  });

  it("best of the day counts, and hand-entered times say so", () => {
    const [m] = sprintMetrics(sprint([["2026-12-07", 1.80, "manual"], ["2026-12-07", 1.76, "manual"]]), "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.value).toBe("1.760 s");
    expect(c.tests).toBe(1);
    expect(c.how).toBe("Entered by your coach");
  });
});

describe("adapters", () => {
  it("10–30 m card: the fastest 30 m run's own split, timed runs only, no reference group (2026-12-08)", () => {
    const rows = [
      { test_date: "2026-12-08", test_type: "sprint_30m", result_value: 4.2, source: "vald_smartspeed", split_10m_s: 1.78 },
      { test_date: "2026-12-08", test_type: "sprint_10m", result_value: 1.72, source: "vald_smartspeed" },
      { test_date: "2026-10-01", test_type: "sprint_30m", result_value: 4.3, source: "manual" },
    ];
    const m = sprintMetrics(rows, "male_football").find((x) => x.key === "sprint_10_30m")!;
    expect(m.history).toEqual([{ date: "2026-12-08", value: 2.42 }]);
    expect(m.lowerIsBetter).toBe(true);
    expect(m.reference).toBeNull();
    expect(m.notes?.[0]).toContain("about 29.8 km/h");
    expect(sprintMetrics(rows.filter((r) => r.test_date === "2026-10-01"), "male_football").some((x) => x.key === "sprint_10_30m")).toBe(false);
  });

  it("top speed is the 3rd-fastest GPS day and is not 'the latest test'", () => {
    const days = Array.from({ length: 12 }, (_, i) => ({ date: `2026-11-${String(10 + i).padStart(2, "0")}`, kmh: 28 + i * 0.2 }));
    const top = topSpeedMetric(days, TODAY, null)!;
    const c = buildProfileCard(top, TODAY)!;
    expect(c.value).toBe("29.8 km/h");
    expect(c.verdict).toBe("Your top speed: 29.8 km/h, your 3rd-fastest day in the last 12 months.");
    const p = buildPlayerProfile([top, ...sprintMetrics(sprint([["2026-10-01", 1.75]]), "male_football")], TODAY, { gpsCardKeys: ["top_speed"] });
    expect(p.verdict).toBe("1 test result on record. Latest: 10 m sprint 1.750 s on 1 Oct 2026, your first one.");
  });

  it("pull: max force and the share of it in 0.1 / 0.2 s, own tests only, not judged (2026-12-17)", () => {
    const short = (pct200: number) => ({ pct100: 25.2, pct200, lo200: 22, hi200: 48, pulls: 3 });
    const m = imtpMetric([
      { date: "2026-12-04", relPeakForceNkg: 37.6, peakForceN: 3124.4, short: short(35.2) },
      { date: "2026-06-01", relPeakForceNkg: 35, peakForceN: 2900, short: short(41) },
    ], "male_football")!;
    const c = buildProfileCard(m, TODAY)!;
    expect(c.stats).toEqual([{ label: "Max force", value: "3,124 N" }, { label: "of it in 0.1 s", value: "25%" }, { label: "of it in 0.2 s", value: "35%" }]);
    expect(c.facts).toHaveLength(3); // the change since the last test, the share, the research band
    expect(c.facts[1]).toMatch(/^You reach 35% of your own max force in the first 0.2 s/);
    const notes = c.notes.join(" ");
    expect(notes).toContain("ranged from 22% to 48%");
    expect(notes).toContain("35% (4 Dec 2026), 41% (1 Jun 2026)");
    expect(JSON.stringify(c)).not.toMatch(/team|squad|percentile/i);
    // an older test without the early values: the max force only
    expect(buildProfileCard(imtpMetric([{ date: "2026-12-04", relPeakForceNkg: 30, peakForceN: 2400 }], "male_football")!, TODAY)!.stats).toEqual([{ label: "Max force", value: "2,400 N" }]);
  });

  it("strength and power in total and per kilo: one test per row, own results only (2026-12-17)", () => {
    const cmj = (date: string, w: number | null, wkg: number) => ({ date, jumpHeightCm: 44, rsiMod: 0.48, relPeakPowerWkg: wkg, peakPowerW: w });
    const metrics = [
      ...cmjMetrics([cmj("2026-12-03", 4286.4, 58.9), cmj("2026-12-03", 3900, 53), cmj("2026-04-01", null, 55)], "male_football"),
      imtpMetric([{ date: "2026-12-08", relPeakForceNkg: 31, peakForceN: 2271 }, { date: "2026-06-01", relPeakForceNkg: 29.8, peakForceN: 2200 }], "male_football")!,
    ];
    const t = buildPlayerProfile(metrics, TODAY).strengthPower!;
    expect(t.rows.map((r) => [r.name, r.total, r.perKg, r.previous])).toEqual([
      ["Pull strength", "2,271 N", "31.0 N/kg", "2,200 N · 29.8 N/kg (1 Jun 2026)"],
      ["Jump power", "4,286 W", "58.9 W/kg", "55.0 W/kg (1 Apr 2026)"],
    ]);
    expect(JSON.stringify(t)).not.toMatch(/team|squad|percentile|\d kg/i);
    // Against each test's noise (2026-12-18): the pull +4% is inside its 5% provisional noise; jump power +7% is over
    // twice its 3% noise.
    expect(t.rows.map((r) => r.retest)).toEqual([
      { status: "same", pill: "Within normal test noise", change: "1.2 N/kg higher per kilo." },
      { status: "better", pill: "Real improvement since last test", change: "3.9 W/kg higher per kilo." },
    ]);
    expect(buildPlayerProfile([metrics[0]], TODAY).strengthPower).toBeNull();
  });

  it("Nordic shows the weaker side and the 10–15% rule of thumb", () => {
    const [m] = limbMetrics([{ date: "2026-11-01", leftN: 300, rightN: 400 }], [], "male_football");
    const c = buildProfileCard(m, TODAY)!;
    expect(c.value).toBe("350 N");
    expect(c.facts[0]).toBe("Left 300 N, right 400 N: your left side is 25% weaker. Gaps under 10–15% are common; that line is a rule of thumb, not a proven cut-off (Parkinson 2021).");
  });

  it("endurance: a time trial reads in minutes, lower is better, MicroPulse's mark is named", () => {
    const rows = [
      { test_date: "2026-09-01", test_type: "mas_tt_1200", result_value: 290, source: "manual", mas_kmh: 15.4 },
      { test_date: "2026-12-01", test_type: "mas_tt_1200", result_value: 280, source: "manual", mas_kmh: 15.9 },
    ];
    const [m] = enduranceMetrics(rows);
    const c = buildProfileCard(m, TODAY)!;
    expect(c.value).toBe("4:40 min");
    expect(c.newBest).toBe(true);
    expect(c.notes.join(" ")).toMatch(/working mark, not a published one/);
    expect(c.facts.some((f) => f.startsWith("Your aerobic speed from this test: 15.9 km/h"))).toBe(true);
  });
});

describe("buildPlayerProfile", () => {
  it("no data: says so plainly and lists what is missing", () => {
    const p = buildPlayerProfile([], TODAY);
    expect(p.present).toBe(false);
    expect(p.verdict).toMatch(/^No test results yet/);
    expect(p.missing).toContain("No sprint test yet.");
  });

  it("sections in order, new bests and old results at the top", () => {
    const metrics: ProfileMetricInput[] = [
      ...cmjMetrics([{ date: "2026-02-01", jumpHeightCm: 40, rsiMod: null, relPeakPowerWkg: null }], "male_football"),
      ...sprintMetrics(sprint([["2026-08-12", 1.82], ["2026-12-07", 1.74]]), "male_football"),
    ];
    const p = buildPlayerProfile(metrics, TODAY);
    expect(p.sections.map((s) => s.key)).toEqual(["speed", "jump"]);
    expect(p.verdict).toBe("2 test results on record. Latest: 10 m sprint 1.740 s on 7 Dec 2026, a new best.");
    expect(p.facts[0]).toBe("New best in the last 30 days: 10 m sprint.");
    expect(p.facts[1]).toBe("Jump height was last tested on 1 Feb 2026, over 6 months ago. A retest would show where you are now.");
    expect(p.confidence).toBe("Based on 3 test days since 1 Feb 2026.");
    expect(p.missing).toEqual(["No strength test yet.", "No endurance test yet."]);
  });

  it("several old results are counted in one line", () => {
    const same = buildPlayerProfile([
      ...cmjMetrics([{ date: "2025-05-16", jumpHeightCm: 54.7, rsiMod: null, relPeakPowerWkg: null }], "male_football"),
      ...limbMetrics([{ date: "2025-05-16", leftN: 446, rightN: 437 }], [], "male_football"),
    ], TODAY);
    expect(same.facts[0]).toBe("2 of your results are over 6 months old (last tested 16 May 2025). A retest would show where you are now.");
    const mixed = buildPlayerProfile([
      ...cmjMetrics([{ date: "2025-01-03", jumpHeightCm: 50, rsiMod: null, relPeakPowerWkg: null }], "male_football"),
      ...limbMetrics([{ date: "2025-05-16", leftN: 446, rightN: 437 }], [], "male_football"),
    ], TODAY);
    expect(mixed.facts[0]).toBe("2 of your results are over 6 months old (the oldest from 3 Jan 2025). A retest would show where you are now.");
  });

  it("dates read like a person writes them", () => {
    expect(profileDate("2026-12-07")).toBe("7 Dec 2026");
  });
});
