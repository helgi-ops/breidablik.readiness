/**
 * The goal plan's sprint times from both stores (2026-12-05, the coach's call before the 10–30 m test). Pure.
 *
 * The acceleration plan lists the player's 10 m time as data it rests on. It used to read only an uploaded physical
 * assessment (5 / 10 / 20 m), so a 10 m typed on the team test day (`player_fitness_test` `sprint_10m`, the hub's
 * test card) never reached it. Now: the newest test day within 12 months from either store; on the same date the
 * team table's 10 m wins (it is what the coach typed — the same rule as Total Player Analysis, fieldTestSignals.ts)
 * and the assessment's 5 / 20 m are kept. Nothing else changes: the time is listed, it does not pick the start.
 */
import type { GoalPlanInput } from "./types";

export type AssessmentSprintDay = { date: string; s5: number | null; s10: number | null; s20: number | null };
export type TestDaySprint = { date: string; s10: number };

const day = (d: string) => d.slice(0, 10);
const pos = (v: number | null | undefined): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

export function pickSprintTimes(
  assessments: AssessmentSprintDay[],
  testDays: TestDaySprint[],
  isFresh: (date: string) => boolean,
): GoalPlanInput["sprintTimes"] {
  const byDate = new Map<string, { s5: number | null; s10: number | null; s20: number | null }>();
  for (const a of assessments) {
    const d = day(a.date);
    if (!isFresh(d)) continue;
    const v = { s5: pos(a.s5), s10: pos(a.s10), s20: pos(a.s20) };
    if (v.s5 == null && v.s10 == null && v.s20 == null) continue;
    if (!byDate.has(d)) byDate.set(d, v); // newest assessment of a day first (caller orders newest first)
  }
  for (const t of testDays) {
    const d = day(t.date);
    const s10 = pos(t.s10);
    if (!isFresh(d) || s10 == null) continue;
    const cur = byDate.get(d);
    byDate.set(d, { s5: cur?.s5 ?? null, s10, s20: cur?.s20 ?? null });
  }
  const newest = [...byDate.keys()].sort().at(-1);
  return newest ? { ...byDate.get(newest)!, date: newest } : null;
}
