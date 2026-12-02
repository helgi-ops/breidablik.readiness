import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getJsonCached, invalidateJsonCached } from "../getJsonCached";

let calls = 0;
let status = 200;
beforeEach(() => {
  calls = 0;
  status = 200;
  invalidateJsonCached("");
  vi.stubGlobal("fetch", vi.fn(async () => {
    calls += 1;
    const n = calls;
    return { ok: status < 400, status, json: async () => ({ n }) } as Response;
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("getJsonCached", () => {
  it("collapses concurrent requests into one and, without a ttl, re-fetches afterwards", async () => {
    const [a, b] = await Promise.all([getJsonCached("/x", "t"), getJsonCached("/x", "t")]);
    expect(a.json).toEqual({ n: 1 });
    expect(b.json).toEqual({ n: 1 });
    expect((await getJsonCached("/x", "t")).json).toEqual({ n: 2 });
  });

  it("keeps a successful response for ttlMs, then fetches fresh", async () => {
    vi.useFakeTimers();
    await getJsonCached("/y", "t", { ttlMs: 5000 });
    expect((await getJsonCached("/y", "t", { ttlMs: 5000 })).json).toEqual({ n: 1 });
    vi.advanceTimersByTime(5001);
    expect((await getJsonCached("/y", "t", { ttlMs: 5000 })).json).toEqual({ n: 2 });
  });

  it("never keeps an error response", async () => {
    status = 500;
    expect((await getJsonCached("/z", "t", { ttlMs: 5000 })).ok).toBe(false);
    status = 200;
    expect((await getJsonCached("/z", "t", { ttlMs: 5000 })).json).toEqual({ n: 2 });
  });

  it("invalidateJsonCached drops kept responses by prefix", async () => {
    await getJsonCached("/api/a?d=1", "t", { ttlMs: 60000 });
    invalidateJsonCached("/api/a");
    expect((await getJsonCached("/api/a?d=1", "t", { ttlMs: 60000 })).json).toEqual({ n: 2 });
  });
});
