import { describe, it, expect } from "vitest";
import { latestFieldTests, reduceFieldTests, type FieldTestRow } from "../fieldTestSignals";

const row = (o: Partial<FieldTestRow>): FieldTestRow => ({ playerId: "a", date: "2026-11-20", type: "sprint_10m", value: 1.8, source: "test_day", ...o });

describe("latestFieldTests", () => {
  it("newest test wins across both stores", () => {
    const r = latestFieldTests([
      row({ date: "2026-09-01", value: 1.9 }),
      row({ date: "2026-10-01", value: 1.82, source: "assessment" }),
    ]);
    expect(r.sprint10).toEqual({ value: 1.82, date: "2026-10-01", source: "Assessment" });
  });
  it("on the same day the test-day table beats an assessment", () => {
    const r = latestFieldTests([row({ value: 1.75, source: "assessment" }), row({ value: 1.79 })]);
    expect(r.sprint10?.value).toBe(1.79);
    expect(r.sprint10?.source).toBe("Test day");
  });
  it("505 = mean of left and right on the newest day with both sides; one-sided days are skipped", () => {
    const r = latestFieldTests([
      row({ type: "cod_505_left", value: 2.3, date: "2026-10-01" }),
      row({ type: "cod_505_right", value: 2.4, date: "2026-10-01" }),
      row({ type: "cod_505_left", value: 2.2, date: "2026-11-01" }),
    ]);
    expect(r.cod505).toEqual({ left: 2.3, right: 2.4, mean: 2.35, date: "2026-10-01" });
  });
  it("no data → nulls, never an estimate; zero/negative times are ignored", () => {
    expect(latestFieldTests([row({ value: 0 })])).toEqual({ sprint10: null, sprint30: null, cod505: null, split10to30: null, codDeficit: null });
  });
});

describe("10 → 30 m split (30 m − 10 m, no 20 m gate needed)", () => {
  it("= 30 m time − 10 m time from the same day, with the average speed over those 20 m; newest day wins", () => {
    const r = latestFieldTests([
      row({ value: 1.85, date: "2026-10-01" }), row({ type: "sprint_30m", value: 4.3, date: "2026-10-01" }),
      row({ value: 1.8, date: "2026-12-10" }), row({ type: "sprint_30m", value: 4.2, date: "2026-12-10" }),
    ]);
    expect(r.split10to30).toEqual({ value: 2.4, kmh: 30, sprint10: 1.8, sprint30: 4.2, date: "2026-12-10" });
  });
  it("never mixes days, and a 30 m not slower than the 10 m (a typo) gives no split", () => {
    expect(latestFieldTests([row({ date: "2026-10-01" }), row({ type: "sprint_30m", value: 4.2, date: "2026-10-08" })]).split10to30).toBeNull();
    expect(latestFieldTests([row({ value: 1.8 }), row({ type: "sprint_30m", value: 1.7 })]).split10to30).toBeNull();
  });
  it("the 30 m run's own 10 m split wins over the day's best 10 m from another run (2026-12-08)", () => {
    const r = latestFieldTests([row({ value: 1.72, date: "2026-12-08" }), row({ type: "sprint_30m", value: 4.2, split10: 1.78, date: "2026-12-08" })]);
    expect(r.split10to30).toEqual({ value: 2.42, kmh: 29.8, sprint10: 1.78, sprint30: 4.2, date: "2026-12-08" });
    expect(r.sprint10?.value).toBe(1.72);
  });
});

describe("COD deficit (Nimphius 2016)", () => {
  it("= 505 mean − 10 m time from the same day; newest such day wins", () => {
    const r = latestFieldTests([
      row({ type: "cod_505_left", value: 2.3, date: "2026-10-01" }), row({ type: "cod_505_right", value: 2.5, date: "2026-10-01" }), row({ value: 1.8, date: "2026-10-01" }),
      row({ type: "cod_505_left", value: 2.2, date: "2026-11-01" }), row({ type: "cod_505_right", value: 2.4, date: "2026-11-01" }), row({ value: 1.7, date: "2026-11-01" }),
    ]);
    expect(r.codDeficit).toEqual({ value: 0.6, cod505: 2.3, sprint10: 1.7, date: "2026-11-01" });
  });
  it("never mixes days: 505 one day and 10 m another gives no deficit", () => {
    const r = latestFieldTests([
      row({ type: "cod_505_left", value: 2.3, date: "2026-10-01" }), row({ type: "cod_505_right", value: 2.5, date: "2026-10-01" }),
      row({ value: 1.8, date: "2026-10-08" }),
    ]);
    expect(r.cod505).not.toBeNull();
    expect(r.sprint10).not.toBeNull();
    expect(r.codDeficit).toBeNull();
  });
  it("becomes the cod_deficit signal with a dated series", () => {
    const m = reduceFieldTests([
      row({ type: "cod_505_left", value: 2.3 }), row({ type: "cod_505_right", value: 2.5 }), row({ value: 1.8 }),
    ]);
    expect(m.get("a")!.cod_deficit).toMatchObject({ value: 0.6, unit: "s", series: [{ date: "2026-11-20", value: 0.6 }] });
  });
});

describe("reduceFieldTests", () => {
  it("gives sprint_10m and cod_505 with a dated series, per player", () => {
    const m = reduceFieldTests([
      row({ date: "2026-09-01", value: 1.9 }),
      row({ date: "2026-11-01", value: 1.8 }),
      row({ type: "cod_505_left", value: 2.3 }),
      row({ type: "cod_505_right", value: 2.5 }),
      row({ playerId: "b", type: "sprint_30m", value: 4.1 }),
    ]);
    const a = m.get("a")!;
    expect(a.sprint_10m?.value).toBe(1.8);
    expect(a.sprint_10m?.unit).toBe("s");
    expect(a.sprint_10m?.series).toEqual([{ date: "2026-09-01", value: 1.9 }, { date: "2026-11-01", value: 1.8 }]);
    expect(a.cod_505?.value).toBe(2.4);
    // 30 m has no axis of its own → a player with only 30 m gets no signal
    expect(m.has("b")).toBe(false);
  });
});
