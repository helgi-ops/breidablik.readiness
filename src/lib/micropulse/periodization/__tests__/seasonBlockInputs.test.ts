import { describe, expect, it } from "vitest";
import { loadPeriodization, loadSeasonBlockInputs } from "../loader";

/**
 * Drift guard (2026-12-04): today's block is found from the lean `loadSeasonBlockInputs`, the Periodization Hub
 * from the full `loadPeriodization`. Both must give the same phases, load curve, match load and fixtures, or the
 * block the player gets would differ from the block the coach plans. Same fake data → same fields.
 */

type Row = Record<string, unknown>;
/** A fake client: every query on a table answers its rows (filters ignored); tables not given are empty. */
function fakeSb(tables: Record<string, Row[]>) {
  const answer = (table: string, single: boolean) => {
    const rows = tables[table] ?? [];
    return single ? { data: rows[0] ?? null, error: null } : { data: rows, error: null };
  };
  const builder = (table: string, range: [number, number] | null = null, single = false): object => new Proxy({}, {
    get: (_t, m) => {
      if (m === "then") return (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => {
        const a = answer(table, single);
        const data = range && Array.isArray(a.data) ? a.data.slice(range[0], range[1] + 1) : a.data;
        return Promise.resolve({ ...a, data }).then(ok, bad);
      };
      if (m === "range") return (from: number, to: number) => builder(table, [from, to], single);
      if (m === "maybeSingle" || m === "single") return () => builder(table, range, true);
      return () => builder(table, range, single);
    },
  });
  return { from: (t: string) => builder(t), rpc: () => Promise.resolve({ data: null, error: null }) } as never;
}

const pick = (p: Record<string, unknown>) => ({
  phases: p.phases, loadCurve: p.loadCurve, matchLoad: p.matchLoad, matchLoadTeam: p.matchLoadTeam, fixtures: p.fixtures, fixturesEstimated: p.fixturesEstimated,
});

const day = (i: number) => new Date(Date.UTC(2026, 0, 12) + i * 86_400_000).toISOString().slice(0, 10);
const fixtures = Array.from({ length: 12 }, (_, i) => ({ match_date: day(90 + i * 7), opponent: `Opp ${i}`, competition: "League", is_home: i % 2 === 0, is_friendly: false }));

describe("loadSeasonBlockInputs = loadPeriodization for the block's fields", () => {
  it("GPS team (IMA)", async () => {
    const gps: Row[] = [];
    for (let i = 0; i < 250; i++) for (const p of ["p1", "p2", "p3"]) gps.push({ date: day(i), player_id: p, player_load: 300 + ((i * 7 + p.length) % 200), ima_accel: 20, accelerations: null, total_distance: 5000 });
    const sb = fakeSb({ match_schedule: fixtures, player_external_load_daily: gps, teams: [{ name: "T", gps_provider: "catapult" }] });
    const args = { teamId: "t1", seasonYear: 2026 };
    expect(pick(await loadSeasonBlockInputs(sb, args))).toEqual(pick(await loadPeriodization(sb, args) as never));
  });

  it("sRPE-only team, coach dates set", async () => {
    const rpe: Row[] = [];
    for (let i = 0; i < 200; i += 2) rpe.push({ session_date: day(i), session_load_au: i % 6 === 0 ? null : 400 + i, rpe: 6, duration_min: 70 });
    const sb = fakeSb({ match_schedule: fixtures, player_session_rpe: rpe, teams: [{ name: "T", gps_provider: null }] });
    const args = { teamId: "t1", seasonYear: 2026, preseasonStart: "2025-12-01", seasonEnd: "2026-10-10", offseasonWeeks: 6 };
    expect(pick(await loadSeasonBlockInputs(sb, args))).toEqual(pick(await loadPeriodization(sb, args) as never));
  });

  it("no fixtures and no load: same estimate-free empty read", async () => {
    const sb = fakeSb({});
    const args = { teamId: "t1", seasonYear: 2027 };
    expect(pick(await loadSeasonBlockInputs(sb, args))).toEqual(pick(await loadPeriodization(sb, args) as never));
  });
});
