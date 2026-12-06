/**
 * The VALD Assessment page's SmartSpeed card (2026-12-06): the player's SmartSpeed 10 m / 30 m sprints, read from
 * `player_fitness_test` rows whose source starts with `vald_smartspeed` (written by the VALD sync, smartspeed.ts).
 * Pure and client-safe. Descriptive test data compared with the player's own best — no norm, never the readiness
 * colour. Lower time = faster.
 */

export type SmartSpeedRow = {
  test_date: string;
  test_type: string;
  result_value: number | null;
  source: string | null;
  notes: string | null;
};

export type SmartSpeedDistanceRead = {
  type: "sprint_10m" | "sprint_30m";
  label: string;
  latest: { date: string; seconds: number; note: string | null };
  best: { date: string; seconds: number };
  /** % slower than the own best (0 when the latest is the best). */
  vsBestPct: number;
  testDays: number;
  /** Best time per test day, newest first. */
  history: { date: string; seconds: number }[];
};

export type SmartSpeedRead = {
  present: boolean;
  verdict: string;
  facts: string[];
  distances: SmartSpeedDistanceRead[];
};

const LABEL = { sprint_10m: "10 m", sprint_30m: "30 m" } as const;
const s2 = (n: number) => `${n.toFixed(2)} s`;

function readDistance(rows: SmartSpeedRow[], type: "sprint_10m" | "sprint_30m"): SmartSpeedDistanceRead | null {
  const byDay = new Map<string, { seconds: number; note: string | null }>();
  for (const r of rows) {
    if (r.test_type !== type || r.result_value == null || !(r.result_value > 0)) continue;
    const cur = byDay.get(r.test_date);
    if (!cur || r.result_value < cur.seconds) byDay.set(r.test_date, { seconds: r.result_value, note: r.notes });
  }
  if (!byDay.size) return null;
  const history = [...byDay.entries()].map(([date, v]) => ({ date, seconds: v.seconds })).sort((a, b) => b.date.localeCompare(a.date));
  const latestDay = history[0];
  const best = history.reduce((a, b) => (b.seconds < a.seconds ? b : a));
  return {
    type,
    label: LABEL[type],
    latest: { date: latestDay.date, seconds: latestDay.seconds, note: byDay.get(latestDay.date)?.note ?? null },
    best,
    vsBestPct: Math.round(((latestDay.seconds - best.seconds) / best.seconds) * 1000) / 10,
    testDays: history.length,
    history,
  };
}

function verdictFor(d: SmartSpeedDistanceRead): string {
  if (d.testDays === 1) return `First SmartSpeed ${d.label} sprint: ${s2(d.latest.seconds)}`;
  if (d.latest.seconds <= d.best.seconds) return `New best ${d.label} sprint: ${s2(d.latest.seconds)}`;
  return `${d.label} sprint ${s2(d.latest.seconds)} — ${d.vsBestPct}% slower than own best`;
}

export function buildSmartSpeedRead(rows: SmartSpeedRow[]): SmartSpeedRead {
  const mine = rows.filter((r) => (r.source ?? "").startsWith("vald_smartspeed"));
  const distances = (["sprint_10m", "sprint_30m"] as const)
    .map((t) => readDistance(mine, t))
    .filter((d): d is SmartSpeedDistanceRead => d != null);
  if (!distances.length) return { present: false, verdict: "", facts: [], distances: [] };
  const facts = distances.map((d) =>
    d.testDays === 1
      ? `${d.label}: ${s2(d.latest.seconds)} on ${d.latest.date}`
      : `${d.label}: ${s2(d.latest.seconds)} on ${d.latest.date} · own best ${s2(d.best.seconds)} (${d.best.date}) · ${d.testDays} test days`,
  );
  return { present: true, verdict: verdictFor(distances[0]), facts, distances };
}
