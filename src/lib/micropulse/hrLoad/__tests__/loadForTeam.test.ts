import { test } from "vitest";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadHrForTeam, summarizeLatestTeamSession, aggregateTeamHrTrend, type PlayerHrRead } from "../loadForTeam";
import type { HrBand } from "../index";

type Rows = Record<string, unknown>[];

// Minimal thenable query-builder stub: every chained method returns itself and the
// builder resolves to the rows preset for its table. Enough for the loader's
// `.from(t).select(...).eq(...).eq/gte(...)` chains under `await` / Promise.all.
function stubClient(tables: Record<string, Rows>): SupabaseClient {
  interface Builder extends PromiseLike<{ data: Rows; error: null }> {
    select(cols?: string): Builder;
    eq(col: string, val: unknown): Builder;
    gte(col: string, val: unknown): Builder;
    not(col: string, op: string, val: unknown): Builder;
    order(col: string, opts?: unknown): Builder;
    range(from: number, to: number): Builder;
    maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: null }>;
  }
  const make = (rows: Rows): Builder => {
    const b: Builder = {
      select: () => b,
      eq: () => b,
      gte: () => b,
      not: () => b,
      order: () => b,
      // First page returns all rows; a page < 1000 rows ends fetchAllPages' loop.
      range: (from: number) => (from === 0 ? b : makeEmpty()),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null as null }),
      then: (onf) => Promise.resolve({ data: rows, error: null as null }).then(onf),
    };
    return b;
  };
  const makeEmpty = (): Builder => make([]);
  return { from: (t: string) => make(tables[t] ?? []) } as unknown as SupabaseClient;
}

// Four belt sessions for p1 (band-5, 10 min each; max HR 180, avg 150), Catapult
// %HRmax absent. p2 wore no belt.
const beltRows = (playerId: string): Rows =>
  ["2026-07-20", "2026-07-21", "2026-07-22", "2026-07-23"].map((date) => ({
    player_id: playerId, date,
    hr_zone_5_time_s: 600,
    max_heart_rate: 180, avg_heart_rate: 150,
    pct_max_heart_rate: null, pct_avg_heart_rate: null,
  }));

test("only belt-wearing players get a read; rosterCount is the full active squad", async () => {
  const client = stubClient({
    players: [
      { id: "p1", full_name: "Alpha One", position: "MID", hr_max: 200 },
      { id: "p2", full_name: "Beta Two", position: null, hr_max: null },
    ],
    player_external_load_daily: beltRows("p1"), // p2 has no belt rows
    session_rpe_entries: [],
  });
  const { reads, rosterCount } = await loadHrForTeam(client, "team1");
  assert.equal(rosterCount, 2);
  assert.equal(reads.length, 1);
  assert.equal(reads[0].playerId, "p1");
  assert.equal(reads[0].hrMax, 200);
});

test("effective %HRmax fills from configured hr_max when Catapult's value is absent", async () => {
  const client = stubClient({
    players: [{ id: "p1", full_name: "Alpha One", position: "MID", hr_max: 200 }],
    player_external_load_daily: beltRows("p1"),
    session_rpe_entries: [],
  });
  const { reads } = await loadHrForTeam(client, "team1");
  const r = reads[0];
  // 180/200 = 90% peak, 150/200 = 75% avg — computed in-app, not fabricated.
  assert.equal(r.latestHr?.pctMax, 90);
  assert.equal(r.latestHr?.pctAvg, 75);
  // …and that presence lifts the engine's confidence gate off "no %HRmax".
  assert.equal(r.read.dataCoverage.hasPctMax, true);
});

// Four belt sessions with a chosen peak HR (or none), Catapult %HRmax absent.
const beltRowsMax = (playerId: string, maxHr: number | null): Rows =>
  ["2026-07-20", "2026-07-21", "2026-07-22", "2026-07-23"].map((date) => ({
    player_id: playerId, date,
    hr_zone_5_time_s: 600,
    max_heart_rate: maxHr, avg_heart_rate: maxHr != null ? maxHr - 30 : null,
    pct_max_heart_rate: null, pct_avg_heart_rate: null,
  }));

test("no hr_max, no Catapult %HRmax, no observed peak, no age → %HRmax stays null (never fabricated)", async () => {
  const client = stubClient({
    players: [{ id: "p1", full_name: "Alpha One", position: "MID", hr_max: null, date_of_birth: null }],
    player_external_load_daily: beltRowsMax("p1", null), // no max_heart_rate → no observed peak
    session_rpe_entries: [],
  });
  const { reads } = await loadHrForTeam(client, "team1");
  assert.equal(reads[0].latestHr?.pctMax, null);
  assert.equal(reads[0].hrMaxSource, "none");
  assert.equal(reads[0].read.dataCoverage.hasPctMax, false);
});

test("observed belt peak fills HRmax and lifts the gate when no value is set", async () => {
  const client = stubClient({
    players: [{ id: "p1", full_name: "Alpha One", position: "MID", hr_max: null, date_of_birth: "1994-01-01" }],
    player_external_load_daily: beltRowsMax("p1", 190), // peak 190 > Tanaka(~186)
    session_rpe_entries: [],
    teams: [{ gender: "M" }],
  });
  const { reads } = await loadHrForTeam(client, "team1");
  assert.equal(reads[0].hrMaxSource, "observed");
  assert.equal(reads[0].effectiveHrMax, 190);
  assert.equal(reads[0].latestHr?.pctMax, 100); // 190 / 190
  assert.equal(reads[0].read.dataCoverage.hasPctMax, true); // observed peak is real → gate lifts
});

test("age estimate fills the DISPLAY %HRmax but does NOT lift the calibration gate", async () => {
  const client = stubClient({
    players: [{ id: "p1", full_name: "Alpha One", position: "MID", hr_max: null, date_of_birth: "1994-01-01" }],
    player_external_load_daily: beltRowsMax("p1", 165), // never maxed: 165 < Tanaka(208−0.7·32=186)
    session_rpe_entries: [],
    teams: [{ gender: "M" }],
  });
  const { reads } = await loadHrForTeam(client, "team1");
  assert.equal(reads[0].hrMaxSource, "estimated");
  assert.equal(reads[0].effectiveHrMax, 186); // Tanaka wins over the sub-max observed peak
  assert.equal(reads[0].latestHr?.pctMax, 89); // 165 / 186 → 88.7 → 89, honest
  assert.equal(reads[0].read.dataCoverage.hasPctMax, false); // an estimate never counts as calibrated
});

test("women get the Gulati formula, not Tanaka", async () => {
  const client = stubClient({
    players: [{ id: "p1", full_name: "Alpha One", position: "MID", hr_max: null, date_of_birth: "1994-01-01" }],
    player_external_load_daily: beltRowsMax("p1", 150), // sub-max so the estimate wins
    session_rpe_entries: [],
    teams: [{ gender: "F" }],
  });
  const { reads } = await loadHrForTeam(client, "team1");
  assert.equal(reads[0].effectiveHrMax, 178); // Gulati 206 − 0.88·32 = 177.8 → 178 (not Tanaka's 186)
  assert.equal(reads[0].hrMaxSource, "estimated");
});

// ─── summarizeLatestTeamSession (pure aggregation of the latest team session) ───

// Build a minimal PlayerHrRead the summary can read (it only touches latestHr, dist,
// hrMaxSource). bands: [band, seconds] pairs; everything else is a benign stub.
function stubRead(
  date: string,
  bands: Array<[number, number]>,
  hr: { avgHr: number | null; maxHr: number | null; pctAvg: number | null },
  hrMaxSource: PlayerHrRead["hrMaxSource"],
): PlayerHrRead {
  const dist: HrBand[] = Array.from({ length: 8 }, (_, i) => {
    const found = bands.find(([b]) => b === i + 1);
    return { band: i + 1, timeS: found ? found[1] : 0, pct: null, avgBpm: null };
  });
  return {
    playerId: `p-${date}-${Math.round(hr.avgHr ?? 0)}`,
    name: "P", position: null,
    read: {} as PlayerHrRead["read"],
    dist, hrMax: null, effectiveHrMax: 190, hrMaxSource,
    latestHr: { date, avgHr: hr.avgHr, maxHr: hr.maxHr, pctAvg: hr.pctAvg, pctMax: null },
    matchIntensity: null,
  };
}

test("summarizeLatestTeamSession aggregates only the newest date's belt-wearers", () => {
  const reads = [
    // Newest date — both included.
    stubRead("2026-07-23", [[3, 300], [5, 300], [7, 600]], { avgHr: 150, maxHr: 180, pctAvg: 85 }, "set"),
    stubRead("2026-07-23", [[2, 600]], { avgHr: 120, maxHr: 150, pctAvg: 70 }, "observed"),
    // Older session — excluded from "the latest team session".
    stubRead("2026-07-20", [[8, 1200]], { avgHr: 175, maxHr: 195, pctAvg: 95 }, "set"),
  ];
  const s = summarizeLatestTeamSession(reads);
  assert.ok(s);
  assert.equal(s!.date, "2026-07-23");
  assert.equal(s!.playerCount, 2);           // the older read is dropped
  assert.equal(s!.totalMinutes, 30);          // (300+300+600 + 600) / 60
  const low = s!.tiers.find((t) => t.key === "low")!;
  const high = s!.tiers.find((t) => t.key === "high")!;
  assert.equal(low.minutes, 15);              // band3 300 + band2 600
  assert.equal(low.pct, 50);
  assert.equal(high.minutes, 10);             // band7 600
  assert.equal(high.pct, 33);
  assert.equal(s!.avgHrBpm, 135);             // (150 + 120) / 2
  assert.equal(s!.peakHrBpm, 180);            // max(180, 150)
  assert.equal(s!.avgPctHrMax, 78);           // (85 + 70) / 2 → 77.5 → 78
  assert.equal(s!.calibratedCount, 2);
  // Drivers: only the band-7 player has high-band (6–8) time; the band-2 player is out.
  assert.equal(s!.drivers.length, 1);
  assert.equal(s!.drivers[0].highMinutes, 10); // band7 600s → 10 min
});

test("summarizeLatestTeamSession ranks intensity drivers by high-band minutes, top 3", () => {
  const reads = [
    stubRead("2026-08-10", [[7, 300]], { avgHr: 160, maxHr: 185, pctAvg: 88 }, "set"), // 5 min high
    stubRead("2026-08-10", [[8, 720]], { avgHr: 170, maxHr: 195, pctAvg: 92 }, "set"), // 12 min high (top)
    stubRead("2026-08-10", [[6, 540]], { avgHr: 150, maxHr: 175, pctAvg: 82 }, "set"), // 9 min high
    stubRead("2026-08-10", [[4, 600]], { avgHr: 130, maxHr: 160, pctAvg: 70 }, "set"), // 0 min high → excluded
  ];
  const s = summarizeLatestTeamSession(reads);
  assert.ok(s);
  assert.equal(s!.drivers.length, 3);                 // capped at 3, band-4 player dropped
  assert.deepEqual(s!.drivers.map((d) => d.highMinutes), [12, 9, 5]); // sorted desc
  assert.deepEqual(s!.drivers.map((d) => d.pctAvgHrMax), [92, 82, 88]); // calibrated → avg %HRmax kept
});

test("driver %HRmax is withheld for an age-estimated HRmax (only calibrated gets a %)", () => {
  const reads = [
    stubRead("2026-08-11", [[8, 600]], { avgHr: 170, maxHr: 195, pctAvg: 90 }, "estimated"), // no %
    stubRead("2026-08-11", [[7, 300]], { avgHr: 160, maxHr: 185, pctAvg: 84 }, "observed"),   // %
  ];
  const s = summarizeLatestTeamSession(reads);
  assert.ok(s);
  assert.equal(s!.drivers[0].highMinutes, 10);        // the estimated player still ranks by minutes
  assert.equal(s!.drivers[0].pctAvgHrMax, null);      // …but no %HRmax from a guess
  assert.equal(s!.drivers[1].pctAvgHrMax, 84);        // observed HRmax → % shown
});

test("summarizeLatestTeamSession counts age-estimated HRmax in the team %HRmax, and says how many", () => {
  const reads = [
    stubRead("2026-07-23", [[5, 600]], { avgHr: 150, maxHr: 180, pctAvg: 88 }, "estimated"),
    stubRead("2026-07-23", [[5, 600]], { avgHr: 140, maxHr: 170, pctAvg: 80 }, "set"),
  ];
  const s = summarizeLatestTeamSession(reads);
  assert.ok(s);
  assert.equal(s!.avgPctHrMax, 84);   // both count (group mean — user-approved 2026-12-02)
  assert.equal(s!.calibratedCount, 1); // measured / set
  assert.equal(s!.estimatedCount, 1);  // from age, labelled
  assert.equal(s!.avgHrBpm, 145);
});

test("summarizeLatestTeamSession returns null with no belt sessions", () => {
  assert.equal(summarizeLatestTeamSession([]), null);
});

// ─── aggregateTeamHrTrend (per-date team-average HR series) ───

test("aggregateTeamHrTrend averages avg HR per date, tracks peak, sorts ascending", () => {
  const trend = aggregateTeamHrTrend([
    { date: "2026-08-02", avgHr: 150, maxHr: 180 },
    { date: "2026-08-01", avgHr: 140, maxHr: 175 },
    { date: "2026-08-01", avgHr: 160, maxHr: 190 }, // same day → averaged with the above
  ]);
  assert.equal(trend.length, 2);
  assert.equal(trend[0].date, "2026-08-01"); // ascending
  assert.equal(trend[0].avgBpm, 150);        // (140 + 160) / 2
  assert.equal(trend[0].peakBpm, 190);       // max(175, 190)
  assert.equal(trend[0].playerCount, 2);
  assert.equal(trend[1].date, "2026-08-02");
  assert.equal(trend[1].avgBpm, 150);
});

test("aggregateTeamHrTrend keeps a date with a peak but no avg HR (avgBpm null)", () => {
  const trend = aggregateTeamHrTrend([{ date: "2026-08-05", avgHr: null, maxHr: 170 }]);
  assert.equal(trend.length, 1);
  assert.equal(trend[0].avgBpm, null);   // never fabricated
  assert.equal(trend[0].peakBpm, 170);
  assert.equal(trend[0].playerCount, 0);
});
