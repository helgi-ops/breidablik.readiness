import { describe, expect, it, vi } from "vitest";

// The season periodization itself is not under test: an empty plan (no phases → no block).
vi.mock("@/lib/micropulse/periodization/loader", () => ({ loadSeasonBlockInputs: vi.fn(async () => ({ phases: [], loadCurve: [], matchLoad: null, matchLoadTeam: null, fixtures: [], fixturesEstimated: false })) }));

import { resolveCurrentBlock } from "../resolveCurrentBlock";

/** A fake client: counts season_plans reads (one per resolve); answers empty rows, or an error for season_plans. */
function fakeSb(opts: { fail?: () => boolean } = {}) {
  let reads = 0;
  const sb = {
    from(table: string) {
      if (table === "season_plans") reads += 1;
      const res = () => (table === "season_plans" && opts.fail?.() ? { data: null, error: { message: "timeout" } } : { data: [], error: null });
      // Any query method chains; awaiting it answers. Every other table is empty, so the season read finds no block.
      const b: object = new Proxy({}, {
        get: (_t, m) => (m === "then" ? (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res()).then(ok, bad) : () => b),
      });
      return b;
    },
  };
  return { sb: sb as never, reads: () => reads };
}

describe("resolveCurrentBlock memo (2026-12-04)", () => {
  it("callers at the same time share one read, and a repeat is not read again", async () => {
    const f = fakeSb();
    const [a, b] = await Promise.all([resolveCurrentBlock(f.sb, "t1", "2026-12-04"), resolveCurrentBlock(f.sb, "t1", "2026-12-04")]);
    expect(a).toBeNull();
    expect(b).toBeNull();
    await resolveCurrentBlock(f.sb, "t1", "2026-12-04");
    expect(f.reads()).toBe(1);
  });

  it("another day or team is its own read", async () => {
    const f = fakeSb();
    await resolveCurrentBlock(f.sb, "t1", "2026-12-04");
    await resolveCurrentBlock(f.sb, "t1", "2026-12-05");
    await resolveCurrentBlock(f.sb, "t2", "2026-12-04");
    expect(f.reads()).toBe(3);
  });

  it("a failed read answers null and is not kept", async () => {
    let fail = true;
    const f = fakeSb({ fail: () => fail });
    expect(await resolveCurrentBlock(f.sb, "t1", "2026-12-04")).toBeNull();
    fail = false;
    expect(await resolveCurrentBlock(f.sb, "t1", "2026-12-04")).toBeNull();
    expect(f.reads()).toBe(2);
  });

  it("separate fake clients never share answers", async () => {
    const a = fakeSb(), b = fakeSb();
    await resolveCurrentBlock(a.sb, "t1", "2026-12-04");
    await resolveCurrentBlock(b.sb, "t1", "2026-12-04");
    expect([a.reads(), b.reads()]).toEqual([1, 1]);
  });
});
