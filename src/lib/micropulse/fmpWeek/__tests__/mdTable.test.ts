import { describe, it, expect } from "vitest";
import { buildMdTable, buildMovementPage, leadInMd, MD_CALENDAR_TYPE, type MpPlayerRef, type MpRow } from "@/lib/micropulse/fmpWeek";
import { buildCalendarBlock } from "@/lib/micropulse/periodization";
import type { FmpValues } from "@/lib/micropulse/sessionEnough";

const MATCH: FmpValues = { runHigh: 100, runMed: 800, dynHigh: 600, dynMed: 1000 };
const scaled = (s: number): FmpValues => ({ runHigh: MATCH.runHigh! * s, runMed: MATCH.runMed! * s, dynHigh: MATCH.dynHigh! * s, dynMed: MATCH.dynMed! * s });
const players: MpPlayerRef[] = ["a", "b", "c", "d"].map((id) => ({ playerId: id, name: id.toUpperCase(), matchRef: MATCH, refSource: "own" }));
const refs = new Map(players.map((p) => [p.playerId, p]));
const day = (date: string, share: number, dur = 80, ids = ["a", "b", "c", "d"]): MpRow[] =>
  ids.map((id) => ({ playerId: id, date, fmp: scaled(share), durationMin: dur }));
const addD = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);

// Saturday games 2026-10-10, 10-17, 10-24.
const SATS = ["2026-10-10", "2026-10-17", "2026-10-24"];

describe("leadInMd (the app's MD rule, lead-in days only)", () => {
  it("days before a Saturday game", () => {
    expect(leadInMd("2026-10-20", SATS)).toBe(-4); // Tue
    expect(leadInMd("2026-10-21", SATS)).toBe(-3);
    expect(leadInMd("2026-10-23", SATS)).toBe(-1); // Fri
  });
  it("match days, MD+1/MD+2 and days with no game near are left out", () => {
    expect(leadInMd("2026-10-24", SATS)).toBeNull();
    expect(leadInMd("2026-10-18", SATS)).toBeNull(); // Sun = MD+1
    expect(leadInMd("2026-10-19", SATS)).toBeNull(); // Mon = MD+2 (closer to the last game)
    expect(leadInMd("2026-11-10", SATS)).toBeNull();
  });
  it("two games in a week: the day after the midweek game is MD+1, not MD-2", () => {
    const two = ["2026-10-21", "2026-10-24"];
    expect(leadInMd("2026-10-22", two)).toBeNull();
    expect(leadInMd("2026-10-23", two)).toBe(-1);
    expect(leadInMd("2026-10-19", two)).toBe(-2);
  });
});

describe("MD table — the team's usual per lead-in day (shown, not judged)", () => {
  const rows = SATS.flatMap((s) => [...day(addD(s, -4), 0.5), ...day(addD(s, -1), 0.25)]);

  it("median % of own match per MD-day; under 3 days = no usual", () => {
    const t = buildMdTable("2026-10-24", rows, refs, SATS);
    const md4 = t.rows.find((r) => r.md === -4)!;
    expect(md4.days).toBe(3);
    expect(md4.playerDays).toBe(12);
    expect(Object.values(md4.pct)).toEqual([50, 50, 50, 50]);
    expect(t.rows.find((r) => r.md === -1)!.pct.dynHigh).toBe(25);
    const two = buildMdTable("2026-10-24", rows.filter((r) => r.date !== "2026-10-06"), refs, SATS);
    expect(two.rows.find((r) => r.md === -4)!.pct.runHigh).toBeNull();
  });

  it("shortened sessions are left out; a day with fewer than 3 full sessions does not count", () => {
    const short = [...rows, { playerId: "a", date: "2026-10-21", fmp: scaled(0.1), durationMin: 30 }, ...day("2026-10-21", 0.6, 80, ["b", "c"])];
    const t = buildMdTable("2026-10-24", short, refs, SATS);
    expect(t.rows.find((r) => r.md === -3)!.days).toBe(0);
  });

  it("the related research sits beside MD-4, MD-3 and MD-1 only", () => {
    const t = buildMdTable("2026-10-24", rows, refs, SATS);
    const r = (md: number) => t.rows.find((x) => x.md === md)!.research;
    expect(r(-4)).toMatchObject({ dayType: "mechanical", accDec: { pct: 80, range: [70, 90], evidence: "measured" }, hsr: { pct: 25, range: [15, 34] } });
    expect(r(-3)?.accDec).toMatchObject({ evidence: "framework", source: "" });
    expect(r(-1)).toMatchObject({ dayType: "activation", accDec: { pct: 38 }, hsr: { pct: 15 } });
    expect(r(-2)).toBeNull();
    expect(r(-5)).toBeNull();
    expect(t.citations).toContain("Stevens 2017");
    expect(t.citations.some((c) => /framework/i.test(c))).toBe(false);
  });

  it("marks the chosen day's MD and rides along on the page", () => {
    const p = buildMovementPage({ date: "2026-10-20", players, rows: [...rows, ...day("2026-10-20", 0.6)], matchDates: SATS });
    expect(p.md?.selectedMd).toBe(-4);
    // The day strip carries each day's MD: Mon 19 Oct = MD+2 (none), Tue = MD-4 … Fri = MD-1, Sat = match (none).
    expect(p.week?.days.map((x) => x.md)).toEqual([null, -4, -3, -2, -1, null, null]);
    expect(buildMdTable("2026-10-24", rows, refs, SATS).selectedMd).toBeNull(); // a match day
  });

  it("MD_CALENDAR_TYPE matches the calendar's one-game week (no drift)", () => {
    const MON = "2030-01-07";
    const iso = (o: number) => addD(MON, o);
    const fixtures: string[] = [];
    for (let w = -1; w <= 3; w++) fixtures.push(iso(w * 7 + 5));
    const unit = { dist: 1000, hsr: 1000, load: 1000, accdec: 1000, accHiEff: 1000, decHiEff: 1000, stride: 1000, dirFwd: null, dirBack: null, dirLat: null, rhie: null, symmetry: null, metPower: null };
    const blk = buildCalendarBlock({
      unit, startDate: MON, numWeeks: 3, scopeName: "standard week", matchDates: fixtures.filter((f) => f >= iso(0) && f < iso(21)), noAutoMatch: true,
      allFixtures: fixtures, inSeason: { start: iso(-7), end: iso(28) }, hold: true, deload: { weekStart: null, light: false },
    });
    const trained: Record<number, string> = {};
    for (const d of blk.weeks[1].days) {
      const m = /^MD-(\d)$/.exec(d.md);
      if (m && d.type !== "rest" && d.type !== "match") trained[-Number(m[1])] = d.type;
    }
    expect(trained).toEqual(MD_CALENDAR_TYPE);
  });
});
