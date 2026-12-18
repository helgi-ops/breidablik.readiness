/**
 * Test profile, the pieces around the engine (index.ts, untouched): raw rows → scores, repeat pairs for the typical
 * error, the soft note when the jump strategy and the goal point different ways, and the words for an outcome. Pure.
 *
 * CMJ score = the mean of the two best valid jumps of a test (by jump height), every number from those same two jumps:
 * the engine's trial CVs were measured on that score (brief 2026-12-18). Repeat pairs = the same player's two tests of
 * the same kind ≤ 14 days apart with no goal start in between (Hopkins 2000: the typical error from test–retest pairs).
 */
import { REPEAT_PAIR_MAX_DAYS, type Bi, type ChangeBand, type CmjScore, type CmjStrategy, type GoalOutcome as TpOutcome, type MetricKey } from "./index";

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};
const mean = (xs: Array<number | null>): number | null => {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export type CmjTestScore = CmjScore & { date: string; testId: string; relPowerWkg: number | null; trials: number };

/** Every valid CMJ-family jump → one score per test (mean of the two best by height). */
export function cmjScoresFromTrials(rows: ReadonlyArray<Record<string, unknown>>): CmjTestScore[] {
  const byTest = new Map<string, Array<Record<string, unknown>>>();
  for (const r of rows) {
    if (r.is_valid === false || !(r.test_type == null || /cmj/i.test(String(r.test_type)))) continue;
    const id = r.raw_test_id ? String(r.raw_test_id) : null;
    if (!id || !r.test_timestamp || num(r.jump_height_cm) == null) continue;
    (byTest.get(id) ?? byTest.set(id, []).get(id)!).push(r);
  }
  const out: CmjTestScore[] = [];
  for (const [testId, trials] of byTest) {
    const best = [...trials].sort((a, b) => (num(b.jump_height_cm) ?? 0) - (num(a.jump_height_cm) ?? 0)).slice(0, 2);
    const m = (k: string) => mean(best.map((r) => num(r[k])));
    // rsi_mod is the ratio (~0.3–0.7); a legacy ×100 value is scaled back, as everywhere else.
    const rsi = mean(best.map((r) => { const v = num(r.rsi_mod); return v != null && v > 3 ? v / 100 : v; }));
    out.push({
      date: String(trials[0].test_timestamp).slice(0, 10), testId, trials: trials.length,
      jumpHeightCm: m("jump_height_cm"), timeToTakeoffMs: m("time_to_takeoff_ms"), eccentricMs: m("eccentric_duration_ms"),
      concentricMs: m("concentric_duration_ms"), concentricImpulseNs: m("concentric_impulse_n_s"),
      peakVelocity: m("concentric_peak_velocity_m_s"), rsiMod: rsi, relPowerWkg: m("relative_peak_power_w_kg"),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/** One player's dated values of one test (oldest first, one per day) → pairs of consecutive tests ≤ 14 days apart,
 *  never across a goal start (the training changed, so the difference is not only noise). */
export function repeatPairsOf(series: Array<{ date: string; value: number }>, goalStarts: string[] = []): Array<[number, number]> {
  const s = [...series].filter((p) => Number.isFinite(p.value) && p.value > 0).sort((a, b) => a.date.localeCompare(b.date));
  const out: Array<[number, number]> = [];
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i];
    const d = days(a.date, b.date);
    if (d < 1 || d > REPEAT_PAIR_MAX_DAYS) continue;
    if (goalStarts.some((g) => g > a.date && g <= b.date)) continue;
    out.push([a.value, b.value]);
  }
  return out;
}

/** One value per day (best of the day for a sprint, else the newest test of the day). */
export function onePerDay(points: Array<{ date: string; value: number }>, lowerIsBetter = false): Array<{ date: string; value: number }> {
  const by = new Map<string, number>();
  for (const p of points) {
    const cur = by.get(p.date);
    if (cur == null || (lowerIsBetter ? p.value < cur : p.value > cur)) by.set(p.date, p.value);
  }
  return [...by.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

// ─── The soft note: strategy vs goal ───────────────────────────────────────────────────────────────────────────────

/** When the way he jumps and the goal point different ways (brief §3). A prompt for the coach, never a change. Goal
 *  keys are the goal plan's (`max_strength`, `strength_power`, `explosive`, `jump`, …). */
export function strategyGoalNote(type: CmjStrategy["type"], quality: string | null | undefined): Bi | null {
  if (!quality) return null;
  const strength = quality === "max_strength" || quality === "strength_power";
  const reactive = quality === "explosive" || quality === "jump";
  if (type === "slow_strategy" && strength) return {
    en: "Worth a look: he jumps high but slowly, so quicker reactive work may pay more than max strength. The coach decides.",
    is: "Vert að skoða: hann stekkur hátt en hægt, svo snarpari viðbragðsæfingar gætu skilað meiru en hámarksstyrkur. Þjálfarinn ákveður.",
  };
  if (type === "low_and_slow" && reactive) return {
    en: "Worth a look: the jump is low and slow, so building strength first may pay more than reactive work. The coach decides.",
    is: "Vert að skoða: stökkið er lágt og hægt, svo að byggja styrk fyrst gæti skilað meiru en viðbragðsæfingar. Þjálfarinn ákveður.",
  };
  if (type === "low_output" && reactive) return {
    en: "Worth a look: the jump is quick but low, so more force (heavy strength) may pay more than more reactive work. The coach decides.",
    is: "Vert að skoða: stökkið er snöggt en lágt, svo meiri kraftur (þung styrktarþjálfun) gæti skilað meiru en fleiri viðbragðsæfingar. Þjálfarinn ákveður.",
  };
  return null;
}

export const STRATEGY_LABEL: Record<CmjStrategy["type"], Bi> = {
  efficient: { en: "Efficient", is: "Skilvirkur" },
  slow_strategy: { en: "High but slow", is: "Hátt en hægt" },
  low_output: { en: "Quick but low", is: "Snöggt en lágt" },
  low_and_slow: { en: "Low and slow", is: "Lágt og hægt" },
  unknown: { en: "Not enough data", is: "Ekki nóg gögn" },
};

// ─── Outcome words ─────────────────────────────────────────────────────────────────────────────────────────────────

export const OUTCOME_LABEL: Record<TpOutcome["status"], Bi> = {
  achieved: { en: "Goal worked", is: "Markmiðið virkaði" },
  partly: { en: "Partly", is: "Að hluta" },
  no_change: { en: "No real change", is: "Engin raunveruleg breyting" },
  worse: { en: "Went down", is: "Lækkaði" },
  too_early: { en: "Too early", is: "Of snemmt" },
  no_retest: { en: "No retest yet", is: "Ekkert endurpróf ennþá" },
  no_baseline: { en: "No baseline test", is: "Ekkert grunnpróf" },
};

/** How a change is read, one line for every surface that shows a test-noise outcome or badge. */
export const TEST_NOISE_RULE: Bi = {
  en: "A change is read against the test's normal noise (its typical error): twice the noise or more is a real change, once is likely, less is within noise (Hopkins 2000; Weir 2005). The noise comes from the team's own repeat tests ≤ 14 days apart when there are 10 or more pairs, else a provisional MicroPulse value. Tests are the yardstick for whether training works (Bok 2026).",
  is: "Breyting er lesin á móti eðlilegri sveiflu prófsins (dæmigerðri skekkju): tvöföld sveifla eða meira er raunveruleg breyting, einföld er líkleg, minna er innan sveiflu (Hopkins 2000; Weir 2005). Sveiflan kemur úr endurteknum prófum liðsins með ≤ 14 daga millibili þegar pörin eru 10 eða fleiri, annars bráðabirgðagildi MicroPulse. Próf eru mælikvarðinn á hvort þjálfun virkar (Bok 2026).",
};

/** One player on the coach's test-profile views (the route sends these). */
export type TestProfileRow = {
  playerId: string;
  name: string;
  strategy: { type: CmjStrategy["type"]; label: Bi; verdict: Bi; facts: Bi[]; focus: Bi; date: string } | null;
  goal: {
    quality: string; label: Bi; status: string; startDate: string; endDate: string;
    outcome: {
      status: TpOutcome["status"]; label: Bi; verdict: Bi; facts: Bi[]; nextStep: Bi; dueRetest: boolean;
      /** Each of the goal's tests with a before and after: primary (the goal's own) or guard (must not drop). */
      changes?: Array<{ metric: MetricKey; primary: boolean; band: ChangeBand; changePct: number; tePct: number; teSource: "repeat_pairs" | "provisional" }>;
    } | null;
    note: Bi | null;
  } | null;
};

export const TEST_PROFILE_CITATIONS = ["Hopkins 2000", "Hopkins 2004", "Weir 2005", "Bok 2026"] as const;

/** The engine's metrics that have a test score in the loader (robustness tests are read on My profile only). */
export const LOADED_METRICS: MetricKey[] = [
  "cmj_jump_height", "cmj_rsi_mod", "cmj_peak_power_rel", "cmj_time_to_takeoff", "imtp_peak_force_rel", "imtp_rfd_100", "dsi", "sprint_10m", "sprint_30m",
];
