import { AsyncLocalStorage } from "node:async_hooks";

/**
 * One shared read per run. Several signal loaders read the same team-wide data (the squad's whole GPS
 * history for top speed, the fitness tests for MAS, the athlete profiles). Inside `withRunCache` the
 * first caller's read is shared with every later caller for the same key, so the signals job asks
 * once instead of three times. Outside a run nothing is cached — every page keeps reading fresh.
 */
const store = new AsyncLocalStorage<Map<string, Promise<unknown>>>();

export function withRunCache<T>(fn: () => Promise<T>): Promise<T> {
  return store.run(new Map(), fn);
}

export function runMemo<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const cache = store.getStore();
  if (!cache) return fn();
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const p = fn();
  cache.set(key, p);
  return p;
}
