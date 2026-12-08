/**
 * The VALD Assessment page's SmartSpeed card (2026-12-06): the player's SmartSpeed 10 m / 30 m sprints, read from
 * `player_fitness_test` rows whose source starts with `vald_smartspeed` (written by the VALD sync, smartspeed.ts).
 * Pure and client-safe. Descriptive test data: the verdict is the player's own best; a published reference group is
 * a supporting fact. Never the readiness colour. Lower time = faster.
 *
 * Reference groups (2026-12-06). No published elite / average / below bands exist for adult football at 10 m and
 * 30 m, and start set-ups differ by as much as playing levels do, so each population gets ONE cited group with its
 * set-up said, shown as "faster / slower than", never a grade. Times read in each paper's open full text:
 *   - men 10 m / 30 m: Oleksy 2024 — 87 Polish first-league pros, VALD photocells at 0, 5, 10, 30 m (mean of 2
 *     trials; start distance not stated). The paper gives splits by subgroup (0–5 m 1.02 / 1.01 s, 5–10 m 0.72 /
 *     0.74 s, 10–30 m 2.41 / 2.45 s; n 50 / 37); 10 m ≈1.74 s and 30 m ≈4.17 s are MicroPulse's sums of those means.
 *   - women 10 m: Booysen 2019 — South African national squad, SmartSpeed gates, lead foot 15 cm behind the first
 *     gate, best of 2, grass; outfield position means 1.81 (forwards) – 1.89 s (midfielders).
 *   - women 30 m: Gepfert 2026 — 21 Polish top-division players, Microgate photocells, best of 2, indoor turf; team
 *     means 4.60–4.78 s over a season (start distance not stated).
 *   - set-up caveat: starting 100 cm instead of 30 cm behind the first gate made 10 m 0.102 s and 30 m 0.114 s faster
 *     (Bezuglov 2025, 82 elite youth players).
 */
import type { PopKey } from "@/lib/micropulse/vald/benchmarks";

export type SmartSpeedRow = {
  test_date: string;
  test_type: string;
  result_value: number | null;
  source: string | null;
  notes: string | null;
  /** On a 30 m row: the 10 m split of the same run (2026-12-08), when timed. */
  split_10m_s?: number | null;
};

export type SprintReference = {
  lo: number;
  hi: number;
  /** The reference as said on the card ("≈1.74 s", "1.81–1.89 s"). */
  value: string;
  group: string;
  setup: string;
  citation: string;
};

export const SPRINT_REFERENCE: Partial<Record<PopKey, Partial<Record<"sprint_10m" | "sprint_30m", SprintReference>>>> = {
  male_football: {
    sprint_10m: {
      lo: 1.74, hi: 1.74, value: "≈1.74 s",
      group: "87 Polish first-league professionals",
      setup: "VALD photocells, mean of 2 trials, start distance not stated; ≈1.74 s is the sum of the paper's 0–5 m and 5–10 m means",
      citation: "Oleksy 2024",
    },
    sprint_30m: {
      lo: 4.17, hi: 4.17, value: "≈4.17 s",
      group: "87 Polish first-league professionals",
      setup: "VALD photocells, mean of 2 trials, start distance not stated; ≈4.17 s is the sum of the paper's split means",
      citation: "Oleksy 2024",
    },
  },
  female_football: {
    sprint_10m: {
      lo: 1.81, hi: 1.89, value: "1.81–1.89 s",
      group: "South African national-squad outfield players",
      setup: "SmartSpeed gates, lead foot 15 cm behind the first gate, best of 2, grass; range = position means (forwards to midfielders)",
      citation: "Booysen 2019",
    },
    sprint_30m: {
      lo: 4.6, hi: 4.78, value: "4.60–4.78 s",
      group: "21 Polish top-division players",
      setup: "Microgate photocells, best of 2, indoor turf, start distance not stated; range = team means over a season",
      citation: "Gepfert 2026",
    },
  },
};

export const SPRINT_SETUP_CAVEAT =
  "Start set-up moves the time: starting 1 m instead of 0.3 m behind the first gate made 10 m about 0.10 s faster (Bezuglov 2025). Compare like-for-like set-ups only.";

/** "0.07 s faster than", "inside", "0.05 s slower than" the reference. */
export function compareToReference(seconds: number, ref: SprintReference): string {
  const r2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
  if (seconds < ref.lo - 0.005) return `${r2(ref.lo - seconds)} s faster than the reference (${ref.value})`;
  if (seconds > ref.hi + 0.005) return `${r2(seconds - ref.hi)} s slower than the reference (${ref.value})`;
  return ref.lo === ref.hi ? `same as the reference (${ref.value})` : `inside the reference range (${ref.value})`;
}

export type SmartSpeedDistanceRead = {
  type: "sprint_10m" | "sprint_30m";
  label: string;
  latest: { date: string; seconds: number; note: string | null; /** 30 m only: the 10 m split of that run. */ split10: number | null };
  best: { date: string; seconds: number };
  /** % slower than the own best (0 when the latest is the best). */
  vsBestPct: number;
  testDays: number;
  /** Best time per test day, newest first. */
  history: { date: string; seconds: number }[];
  /** The population's cited reference group, when there is one. */
  reference: SprintReference | null;
};

export type SmartSpeedRead = {
  present: boolean;
  verdict: string;
  facts: string[];
  distances: SmartSpeedDistanceRead[];
};

const LABEL = { sprint_10m: "10 m", sprint_30m: "30 m" } as const;
const s2 = (n: number) => `${n.toFixed(2)} s`;

function readDistance(rows: SmartSpeedRow[], type: "sprint_10m" | "sprint_30m", pop: PopKey | null): SmartSpeedDistanceRead | null {
  const byDay = new Map<string, { seconds: number; note: string | null; split10: number | null }>();
  for (const r of rows) {
    if (r.test_type !== type || r.result_value == null || !(r.result_value > 0)) continue;
    const cur = byDay.get(r.test_date);
    const split = r.split_10m_s != null && r.split_10m_s > 0 && r.split_10m_s < r.result_value ? Number(r.split_10m_s) : null;
    if (!cur || r.result_value < cur.seconds) byDay.set(r.test_date, { seconds: r.result_value, note: r.notes, split10: split });
  }
  if (!byDay.size) return null;
  const history = [...byDay.entries()].map(([date, v]) => ({ date, seconds: v.seconds })).sort((a, b) => b.date.localeCompare(a.date));
  const latestDay = history[0];
  const best = history.reduce((a, b) => (b.seconds < a.seconds ? b : a));
  return {
    type,
    label: LABEL[type],
    latest: { date: latestDay.date, seconds: latestDay.seconds, note: byDay.get(latestDay.date)?.note ?? null, split10: byDay.get(latestDay.date)?.split10 ?? null },
    best,
    vsBestPct: Math.round(((latestDay.seconds - best.seconds) / best.seconds) * 1000) / 10,
    testDays: history.length,
    history,
    reference: (pop && SPRINT_REFERENCE[pop]?.[type]) ?? null,
  };
}

function verdictFor(d: SmartSpeedDistanceRead): string {
  if (d.testDays === 1) return `First SmartSpeed ${d.label} sprint: ${s2(d.latest.seconds)}`;
  if (d.latest.seconds <= d.best.seconds) return `New best ${d.label} sprint: ${s2(d.latest.seconds)}`;
  return `${d.label} sprint ${s2(d.latest.seconds)} — ${d.vsBestPct}% slower than own best`;
}

export function buildSmartSpeedRead(rows: SmartSpeedRow[], pop: PopKey | null = null): SmartSpeedRead {
  const mine = rows.filter((r) => (r.source ?? "").startsWith("vald_smartspeed"));
  const distances = (["sprint_10m", "sprint_30m"] as const)
    .map((t) => readDistance(mine, t, pop))
    .filter((d): d is SmartSpeedDistanceRead => d != null);
  if (!distances.length) return { present: false, verdict: "", facts: [], distances: [] };
  const facts = distances.map((d) => {
    const own = d.testDays === 1
      ? `${d.label}: ${s2(d.latest.seconds)} on ${d.latest.date}`
      : `${d.label}: ${s2(d.latest.seconds)} on ${d.latest.date} · own best ${s2(d.best.seconds)} (${d.best.date}) · ${d.testDays} test days`;
    return d.reference ? `${own} · ${compareToReference(d.latest.seconds, d.reference)}` : own;
  });
  return { present: true, verdict: verdictFor(distances[0]), facts, distances };
}
