/**
 * VALD SmartSpeed (timing gates) → the team test table's 10 m and 30 m sprints (2026-12-06). Pure, no I/O.
 *
 * Read from the External SmartSpeed API's test summaries (`GET /v1/test/tests-by-modified-date`). Kept: one-way
 * sprints over 10 m or 30 m, valid in VALD, one lap, from a standing start (`Standard` = the clock starts at the first
 * gate, `InBeam` = standing in the beam). Traffic-light and reactive starts are left out: their time includes the
 * reaction.
 *
 * Per player and day the best valid time wins:
 *   - 10 m = the faster of a 10 m sprint and the 10 m split of a 30 m sprint. A 30 m sprint gives a split only with
 *     exactly three gates (start, middle, finish); VALD does not send where the middle gate stood, so it is read as
 *     10 m, the set-up the coach uses (said in the row's note).
 *   - 30 m = the fastest 30 m total, with its 10 m split and 10–30 m time in the note.
 *
 * A time faster than any standing-start sprint a person runs is a gate set-up or a trial run, not a result, and is
 * dropped (with the whole 30 m run when its total is impossible). The bounds are sanity checks, not norms:
 * 10 m under 1.40 s (> 7.1 m/s average from standing) or 30 m under 3.40 s (> 8.8 m/s average). Slower than 3 s /
 * 7 s is a walk-through or a stopped run. Descriptive test data — never the readiness colour.
 */

export type SmartSpeedSummary = {
  id: string;
  profileId: string;
  testDateUtc: string;
  isValid?: boolean | null;
  testTypeName?: string | null;
  deviceCount?: number | null;
  additionalOptionsFields?: { startType?: string | null; lapCount?: number | null } | null;
  runningSummaryFields?: {
    totalTimeSeconds?: number | null;
    velocityFields?: { distance?: number | null } | null;
    gateSummaryFields?: { cumulativeOne?: number | null } | null;
  } | null;
};

export type SmartSpeedResult = {
  profileId: string;
  date: string;
  type: "sprint_10m" | "sprint_30m";
  seconds: number;
  distanceM: 10 | 30;
  /** On a 30 m row: the 10 m split of the SAME run (middle gate at 10 m), when timed. */
  split10?: number;
  note: string;
};

export const SMARTSPEED_BOUNDS = {
  10: { min: 1.4, max: 3.0 },
  30: { min: 3.4, max: 7.0 },
} as const;

const STANDING_STARTS = new Set(["Standard", "InBeam"]);

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const fmt = (n: number) => n.toFixed(2);
const inBounds = (d: 10 | 30, t: number) => t >= SMARTSPEED_BOUNDS[d].min && t <= SMARTSPEED_BOUNDS[d].max;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

type Day = {
  ten: { t: number; fromSplit: boolean }[];
  thirty: { t: number; split: number | null }[];
  dropped: number;
};

/** Best valid 10 m / 30 m per player and day, plus how many trials were dropped as impossible. */
export function pickSmartSpeedResults(summaries: SmartSpeedSummary[]): { results: SmartSpeedResult[]; dropped: number; days: { profileId: string; date: string }[] } {
  const days = new Map<string, Day>();
  let dropped = 0;
  for (const s of summaries) {
    if (!s?.profileId || !s.testDateUtc || s.isValid === false) continue;
    if ((s.testTypeName ?? "OneWay") !== "OneWay") continue;
    const opts = s.additionalOptionsFields ?? {};
    if (opts.startType && !STANDING_STARTS.has(opts.startType)) continue;
    if ((opts.lapCount ?? 1) > 1) continue;
    const run = s.runningSummaryFields ?? {};
    const distance = num(run.velocityFields?.distance);
    const total = num(run.totalTimeSeconds);
    if ((distance !== 10 && distance !== 30) || total == null) continue;

    const key = `${s.profileId}|${s.testDateUtc.slice(0, 10)}`;
    const day = days.get(key) ?? { ten: [], thirty: [], dropped: 0 };
    days.set(key, day);

    if (distance === 10) {
      if (inBounds(10, total)) day.ten.push({ t: total, fromSplit: false });
      else { day.dropped += 1; dropped += 1; }
      continue;
    }
    if (!inBounds(30, total)) { day.dropped += 1; dropped += 1; continue; }
    const c1 = s.deviceCount === 3 ? num(run.gateSummaryFields?.cumulativeOne) : null;
    const split = c1 != null && c1 < total && inBounds(10, c1) ? c1 : null;
    day.thirty.push({ t: total, split });
    if (split != null) day.ten.push({ t: split, fromSplit: true });
  }

  const results: SmartSpeedResult[] = [];
  const seen: { profileId: string; date: string }[] = [];
  for (const [key, day] of days) {
    const [profileId, date] = key.split("|");
    seen.push({ profileId, date });
    const droppedNote = day.dropped ? ` · ${day.dropped} impossible time${day.dropped === 1 ? "" : "s"} left out` : "";
    if (day.ten.length) {
      const best = day.ten.reduce((a, b) => (b.t < a.t ? b : a));
      results.push({
        profileId, date, type: "sprint_10m", seconds: r3(best.t), distanceM: 10,
        note: `SmartSpeed · best of ${day.ten.length} valid · ${best.fromSplit ? "10 m split of the 30 m sprint (middle gate at 10 m)" : "10 m sprint"}${droppedNote}`,
      });
    }
    if (day.thirty.length) {
      const best = day.thirty.reduce((a, b) => (b.t < a.t ? b : a));
      const splits = best.split != null ? ` · 10 m ${fmt(best.split)} s · 10–30 m ${fmt(best.t - best.split)} s` : "";
      results.push({
        profileId, date, type: "sprint_30m", seconds: r3(best.t), distanceM: 30,
        ...(best.split != null ? { split10: r3(best.split) } : {}),
        note: `SmartSpeed · best of ${day.thirty.length} valid${splits}${droppedNote}`,
      });
    }
  }
  return { results, dropped, days: seen };
}
