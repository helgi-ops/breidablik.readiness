import { describe, expect, it } from "vitest";
import { throttleAsync } from "../throttleAsync";

describe("throttleAsync", () => {
  it("drops calls while one is running and within the gap, then runs again", async () => {
    let t = 0;
    let runs = 0;
    let release: () => void = () => {};
    const fn = throttleAsync(() => { runs += 1; return new Promise<void>((r) => { release = r; }); }, 4000, () => t);

    const first = fn();
    await fn(); // in flight → dropped
    release();
    await first;
    t = 3999;
    await fn(); // within the gap → dropped
    expect(runs).toBe(1);
    t = 4000;
    const third = fn();
    release();
    await third;
    expect(runs).toBe(2);
  });

  it("frees itself after the wrapped call throws", async () => {
    let t = 0;
    let runs = 0;
    const fn = throttleAsync(async () => { runs += 1; throw new Error("x"); }, 1000, () => t);
    await expect(fn()).rejects.toThrow("x");
    t = 1000;
    await expect(fn()).rejects.toThrow("x");
    expect(runs).toBe(2);
  });
});
