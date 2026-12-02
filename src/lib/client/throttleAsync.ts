/**
 * Wrap an async refresh so it runs at most once at a time and not again within `gapMs` of the last start.
 * Calls in between are dropped (not queued). Used for "app came back to the foreground" refreshes, where
 * pageshow + visibilitychange + focus all fire together on one return to the app.
 */
export function throttleAsync(fn: () => Promise<void>, gapMs: number, now: () => number = Date.now): () => Promise<void> {
  let running = false;
  let lastStart = -Infinity;
  return async () => {
    if (running || now() - lastStart < gapMs) return;
    running = true;
    lastStart = now();
    try {
      await fn();
    } finally {
      running = false;
    }
  };
}
