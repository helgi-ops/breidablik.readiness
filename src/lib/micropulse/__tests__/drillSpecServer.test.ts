import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { drillsFromPeriodNames, ensureDrill } from "../drillSpecServer";
import type { PeriodGroup } from "../drillActuals";
import { normPeriodName } from "../drillActuals/names";

type Row = Record<string, unknown>;
/** drill_library in memory, with the unique (team, code) rule. `steal` = a code someone else takes first. */
function fakeSb(rows: Row[], steal?: string) {
  const db = [...rows];
  const inserted: Row[] = [];
  const sb = {
    from: () => ({
      select: () => {
        let out = db;
        const chain = {
          eq: (k: string, v: unknown) => { out = out.filter((r) => r[k] === v); return chain; },
          in: (k: string, v: unknown[]) => { out = out.filter((r) => v.includes(r[k])); return chain; },
          is: (k: string) => { out = out.filter((r) => r[k] == null); return chain; },
          order: () => chain,
          range: async (a: number, b: number) => ({ data: out.slice(a, b + 1), error: null }),
          then: (res: (v: unknown) => unknown) => Promise.resolve({ data: out, error: null }).then(res),
        };
        return chain;
      },
      insert: (r: Row) => ({ select: () => ({ single: async () => {
        if (steal && r.drill_code === steal && !db.some((x) => x.drill_code === steal)) db.push({ id: "other", team_id: r.team_id, drill_code: steal, category: "finishing", source: "coach", deleted_at: null });
        if (db.some((x) => x.team_id === r.team_id && x.drill_code === r.drill_code)) return { data: null, error: { code: "23505", message: "dup" } };
        const row = { id: `new-${inserted.length + 1}`, deleted_at: null, ...r };
        db.push(row); inserted.push(row);
        return { data: row, error: null };
      } }) }),
    }),
  };
  return { sb, inserted };
}
const row = (id: string, code: string | null, format: string, l: number, w: number, o: Row = {}): Row => ({ id, team_id: "T", drill_code: code, drill_name: id, category: "ssg", drill_format: format, field_length_m: l, field_width_m: w, source: "coach", deleted_at: null, ...o });
const groups = (...names: string[]): PeriodGroup[] => names.map((n, i) => ({ periodName: n, norm: normPeriodName(n), order: i, nPlayers: 10, perPlayer: {} as PeriodGroup["perPlayer"] }));
const none = { taken: new Set<string>(), planned: [], itemDrillIds: [] };
const S = { kind: "ssg" as const, format: "6v6", lengthM: 40, widthM: 25 };

describe("ensureDrill", () => {
  it("uses the drill that is there, also the other way round", async () => {
    const { sb, inserted } = fakeSb([row("a", "S14", "6v6", 25, 40)]);
    expect(await ensureDrill(sb, "T", S, { source: "coach" })).toEqual({ drill: { id: "a", code: "S14", name: "a" }, created: false });
    expect(inserted).toHaveLength(0);
  });
  it("makes it with the next free code, counting deleted ones, and never another team's", async () => {
    const { sb, inserted } = fakeSb([row("a", "S14", "4v4", 25, 30), row("b", "S15", "5v5", 30, 30, { deleted_at: "2026-12-01" }), row("c", "S40", "6v6", 40, 25, { team_id: "U" })]);
    const r = await ensureDrill(sb, "T", S, { source: "coach", sets: 4 });
    expect(r).toMatchObject({ created: true, drill: { code: "S16" } });
    expect(inserted[0]).toMatchObject({ team_id: "T", source: "coach", reps: "4 sets" });
  });
  it("takes the next code when someone else gets it first", async () => {
    const { sb } = fakeSb([row("a", "S14", "4v4", 25, 30)], "S15");
    expect((await ensureDrill(sb, "T", S, { source: "coach" }))?.drill.code).toBe("S16");
  });
  it("the sync does not make again what the coach deleted; the form does", async () => {
    const gone = row("a", "S15", "6v6", 40, 25, { deleted_at: "2026-12-01", source: "catapult" });
    expect(await ensureDrill(fakeSb([gone]).sb, "T", S, { source: "catapult" })).toBeNull();
    expect((await ensureDrill(fakeSb([gone]).sb, "T", S, { source: "coach" }))?.created).toBe(true);
  });
});

describe("drillsFromPeriodNames", () => {
  it("one drill for all its sets, with set numbers", async () => {
    const { sb, inserted } = fakeSb([]);
    const m = await drillsFromPeriodNames(sb, "T", "2026-12-17", groups("Warm Up", "SSG 6v6 40x25 L1", "SSG 6v6 40x25 L2", "SSG 7v7"), none);
    expect(inserted).toHaveLength(1);
    expect([...m.values()].map((x) => [x.drillCode, x.boutNo, x.matchedBy])).toEqual([["S01", 1, "name"], ["S01", 2, "name"]]);
  });
  it("leaves coded, hand-tied and planned periods alone", async () => {
    const { sb, inserted } = fakeSb([]);
    const g = groups("SSG 6v6 40x25 L1", "SSG 5v5 30x30 2");
    expect((await drillsFromPeriodNames(sb, "T", "2026-12-17", g, { taken: new Set([g[0].norm]), planned: ["SSG 5v5 30x30"], itemDrillIds: [] })).size).toBe(0);
    expect(inserted).toHaveLength(0);
  });
});
