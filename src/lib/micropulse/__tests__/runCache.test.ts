import { describe, expect, it } from "vitest";
import { runMemo, withRunCache } from "@/lib/micropulse/runCache";

describe("runCache", () => {
  it("outside a run every call reads fresh", async () => {
    let calls = 0;
    const read = () => runMemo("k", async () => ++calls);
    expect(await read()).toBe(1);
    expect(await read()).toBe(2);
  });

  it("inside a run the first read is shared, also by callers running at the same time", async () => {
    let calls = 0;
    const read = () => runMemo("roster:t1", async () => { calls++; return [calls]; });
    const [a, b] = await withRunCache(() => Promise.all([read(), read()]));
    expect(calls).toBe(1);
    expect(a).toBe(b);
  });

  it("each run (each team in the job) has its own cache, and keys do not mix", async () => {
    let calls = 0;
    const read = (key: string) => runMemo(key, async () => ++calls);
    const first = await withRunCache(async () => [await read("x"), await read("x"), await read("y")]);
    const second = await withRunCache(async () => read("x"));
    expect(first).toEqual([1, 1, 2]);
    expect(second).toBe(3);
  });
});
