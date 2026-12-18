/**
 * My profile (player app, 2026-12-07): every test result a player has, each with what it means. Pure and
 * client-safe. Rules only, no AI. English only (the coach's call).
 *
 * The layered read per test: name + what it measures → the result, when and how it was measured → one line against
 * the player's own best → 1–2 facts (the change since the last test, a published reference group where one exists) →
 * how many tests it rests on → "Behind the numbers" (all tests, how it is measured, caveats, why it matters).
 *
 * What it compares against (coach's choice, 2026-12-07): the player's own history and published research groups.
 * Never the team, never another player's number, never a medical or injury field, never the readiness colour.
 *
 * "A real change" uses only marks the system already has, each named where it is used:
 *  - timing gates: sprint times on gates usually vary by under 3% between tests (Altmann 2019);
 *  - endurance tests: MicroPulse's 3% (speed tests) / 5% (Yo-Yo, beep) marks from the fitness trend;
 *  - Nordic / pull strength: MicroPulse's personal-best margins (more than 15 N and 3%; 3% of the pull);
 *  - jump height 3.2%, jump quickness 5.4%, jump power per kg 10.4%: between-session variation (Carroll 2019); groin
 *    squeeze: 6.3% (Ryan 2019).
 * Where there is no such mark the difference is shown without calling it better or worse than noise.
 */
import { realChange, typicalErrorPct, type ChangeBand, type MetricKey } from "@/lib/micropulse/testProfile";
import { QUALITY_WHY, refShort } from "@/lib/micropulse/goalPlan/qualityWhy";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";
import { buildStrengthPower, type StrengthPower } from "./strengthPower";
import { SECTION_MISSING, SECTION_ORDER, SECTION_TITLE, TEST_COPY, type ProfileSection } from "./testCopy";

/** A result older than this is marked "old result". */
export const PROFILE_OLD_DAYS = 183;
/** New bests in this many days are named at the top. */
export const PROFILE_RECENT_DAYS = 30;

/** The smallest change that counts as real, with where the mark comes from. */
export type ChangeMark = { pct: number; abs?: number; source: string; /** Who set the mark, for the coach's table: a paper or "MicroPulse". */ by?: string };

export type ProfileMetricInput = {
  /** Key into TEST_COPY. */
  copyKey: string;
  /** Unique card key (two endurance tests share copy). */
  key: string;
  /** Overrides the copy's name (endurance tests carry their own). */
  name?: string;
  measures?: string;
  how: string;
  unit: string;
  decimals: number;
  lowerIsBetter: boolean;
  /** One value per test day (best or mean of the day, as the adapter decides). */
  history: { date: string; value: number }[];
  /** The total (N or W) behind a per-kilo value, per test day, for the strength and power table. */
  totals?: { date: string; value: number }[];
  change?: ChangeMark | null;
  /** The test profile's metric for this test (2026-12-18): when set, the change is read against the test's normal noise
   *  (realChange: twice the noise = real, once = likely). `pairs` = the team's repeat tests ≤ 14 days apart, from which
   *  the noise is measured once there are 10 or more; else the engine's provisional value. */
  noiseMetric?: MetricKey;
  pairs?: Array<[number, number]>;
  /** A published group or band for the latest value, already worded, with its citation. */
  reference?: { text: string; citation: string | null } | null;
  /** Small numbers from the same test, right under the result (e.g. max force and the share of it reached early). Not judged. */
  stats?: { label: string; value: string }[];
  /** Extra plain facts shown without a click (e.g. left vs right). */
  extraFacts?: string[];
  /** Caveats and how-it-is-counted lines behind "Behind the numbers". */
  notes?: string[];
  /** Replaces the result line (top speed is not a test). */
  verdictOverride?: string;
  /** The value shown, when it is not the newest history point (top speed = 3rd-fastest day). */
  valueOverride?: { value: number; date: string };
  confidenceOverride?: string;
  /** Format the value (default: fixed decimals + unit). */
  format?: (v: number) => string;
};

export type ProfileWhy = { matters: string; improves: string[]; limit: string | null; footer: string };

export type ProfileCard = {
  key: string;
  section: ProfileSection;
  name: string;
  measures: string;
  how: string;
  value: string;
  date: string;
  stats: { label: string; value: string }[];
  verdict: string;
  facts: string[];
  confidence: string;
  old: boolean;
  /** New best on the latest test, more than one test. */
  newBest: boolean;
  /** Latest vs the test before: better / same / worse (judged), changed (no mark), first. null for top speed. */
  retest: RetestStatus | null;
  tests: number;
  history: { date: string; value: string }[];
  notes: string[];
  citations: string[];
  why: ProfileWhy | null;
};

export type PlayerProfile = {
  present: boolean;
  verdict: string;
  facts: string[];
  confidence: string;
  sections: { key: ProfileSection; title: string; cards: ProfileCard[] }[];
  missing: string[];
  /** Pull and jump power in total and per kilo, own results only; null without a test that has both. */
  strengthPower: StrengthPower | null;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "7 Dec 2026". */
export function profileDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

const fmtNum = (v: number, decimals: number) => v.toFixed(decimals);

/** The value as the player's card prints it (fixed decimals + unit, or the test's own format). */
export function defaultFormat(m: ProfileMetricInput): (v: number) => string {
  return m.format ?? ((v) => `${fmtNum(v, m.decimals)}${m.unit ? (m.unit === "%" ? "%" : ` ${m.unit}`) : ""}`);
}

/** "0.04 s faster" / "2.1 cm higher" / "1.5% worse": direction words follow the unit. */
function diffWords(diff: number, m: ProfileMetricInput, fmt: (v: number) => string): string {
  const abs = fmt(Math.abs(diff));
  if (m.unit === "s") return `${abs} ${diff < 0 ? "faster" : "slower"}`;
  if (m.lowerIsBetter) return `${abs} ${diff < 0 ? "better" : "worse"}`;
  return `${abs} ${diff > 0 ? "higher" : "lower"}`;
}

const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** Latest test against the one before it:
 *  - tests the test profile knows (noiseMetric): against the test's normal noise (typical error, Hopkins 2000) —
 *    better / worse = twice the noise or more, likely_better / likely_worse = once, same = less;
 *  - other tests: better / worse = bigger than the test's "real change" mark, same = inside it;
 *  - changed: the test has no published or MicroPulse mark, so the difference is shown and not judged;
 *  - first: only one test so far.
 *  The player's My profile and the coach's Retests page both read this, so they always agree. */
export type RetestStatus = "better" | "likely_better" | "same" | "likely_worse" | "worse" | "changed" | "first";
const BAND_STATUS: Record<ChangeBand, RetestStatus> = {
  real_better: "better", likely_better: "likely_better", within_noise: "same", likely_worse: "likely_worse", real_worse: "worse",
};
export type RetestRead = {
  status: RetestStatus;
  latest: { date: string; value: number };
  previous: { date: string; value: number } | null;
  /** latest − previous, in the test's unit. */
  diff: number | null;
  /** |diff| as % of the previous value. */
  pct: number | null;
  days: number | null;
  mark: ChangeMark | null;
};

/** One value per test day, newest first. */
function profilePoints(m: ProfileMetricInput): { date: string; value: number }[] {
  return m.history
    .filter((h) => h.date && Number.isFinite(h.value))
    .map((h) => ({ date: h.date.slice(0, 10), value: h.value }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** null when there is nothing to compare, or the metric is not a dated test (top speed from GPS). */
export function compareWithLast(m: ProfileMetricInput): RetestRead | null {
  if (m.valueOverride) return null;
  const pts = profilePoints(m);
  if (!pts.length) return null;
  const latest = pts[0];
  let mark = m.change ?? null;
  if (pts.length === 1) return { status: "first", latest, previous: null, diff: null, pct: null, days: null, mark: m.noiseMetric ? noiseMark(m.noiseMetric, m.pairs) : mark };
  const previous = pts[1];
  const diff = latest.value - previous.value;
  const pct = previous.value !== 0 ? (Math.abs(diff) / Math.abs(previous.value)) * 100 : 0;
  const days = daysBetween(previous.date, latest.date);
  let status: RetestStatus;
  if (m.noiseMetric && previous.value > 0) {
    const rc = realChange(m.noiseMetric, previous.value, latest.value, { pairs: m.pairs });
    mark = noiseMark(m.noiseMetric, m.pairs);
    status = diff === 0 ? "same" : BAND_STATUS[rc.band];
  } else if (diff === 0) status = "same";
  else if (!mark) status = "changed";
  else {
    const real = pct > mark.pct && (mark.abs == null || Math.abs(diff) > mark.abs);
    const improved = m.lowerIsBetter ? diff < 0 : diff > 0;
    status = !real ? "same" : improved ? "better" : "worse";
  }
  // Judged on the exact values; the difference shown is that of the printed ones, so "46.2, was 46.8" always says 0.6.
  const printed = (v: number) => Number(v.toFixed(m.decimals));
  return { status, latest, previous, diff: Number((printed(latest.value) - printed(previous.value)).toFixed(m.decimals)), pct, days, mark };
}

/** The test's noise as a change mark: real at twice the typical error (the noise itself is shown in the source). */
export function noiseMark(metric: MetricKey, pairs?: Array<[number, number]>): ChangeMark {
  const { te, source } = typicalErrorPct(metric, pairs);
  const n = Math.round(te * 10) / 10;
  return {
    pct: Math.round(2 * te * 10) / 10,
    by: "Hopkins 2000",
    source: `this test's normal noise between two test days is about ±${n}% (${source === "repeat_pairs" ? "measured from repeat tests taken a few days apart" : "a provisional MicroPulse value until there are 10 repeat tests taken a few days apart"}). A change of twice that or more is real, once that is likely, less is within the noise (Hopkins 2000).`,
  };
}

/** The player's pill on a card: only for a judged change. */
export const RETEST_PILL: Partial<Record<RetestStatus, string>> = {
  better: "Real improvement since last test",
  likely_better: "Likely better than last test",
  same: "Within normal test noise",
  likely_worse: "Likely worse than last test",
  worse: "Real drop since last test",
};

function whyFor(q: GoalQuality | null): { why: ProfileWhy | null; citations: string[] } {
  if (!q) return { why: null, citations: [] };
  const w = QUALITY_WHY[q];
  const keys = [...w.matters.refs, ...w.improves.flatMap((l) => l.refs), ...(w.limit?.refs ?? [])];
  const withRefs = (text: string, refs: string[]) => {
    const r = refShort(refs);
    return r ? `${text} ${r}` : text;
  };
  return {
    why: {
      matters: withRefs(w.matters.text.en, w.matters.refs),
      improves: w.improves.map((l) => withRefs(l.text.en, l.refs)),
      limit: w.limit ? withRefs(w.limit.text.en, w.limit.refs) : null,
      footer: "From the studies behind MicroPulse's goal plans. Fixed text, not AI.",
    },
    citations: [...new Set(keys)].map((k) => refShort([k]).replace(/[()]/g, "")).filter(Boolean),
  };
}

/** One test card. null when there is no usable value. */
export function buildProfileCard(m: ProfileMetricInput, todayIso: string): ProfileCard | null {
  const copy = TEST_COPY[m.copyKey];
  if (!copy) return null;
  const pts = profilePoints(m);
  if (!pts.length) return null;
  const fmt = defaultFormat(m);
  const latest = m.valueOverride ?? pts[0];
  const prior = m.valueOverride ? [] : pts.slice(1);
  const better = (a: number, b: number) => (m.lowerIsBetter ? a < b : a > b);
  const priorBest = prior.length ? prior.reduce((a, b) => (better(b.value, a.value) ? b : a)) : null;
  const best = priorBest && better(priorBest.value, latest.value) ? priorBest : latest;
  const newBest = !!priorBest && better(latest.value, priorBest.value);

  let verdict: string;
  if (m.verdictOverride) verdict = m.verdictOverride;
  else if (!priorBest) verdict = "First test: this is your starting point.";
  else if (newBest) verdict = `New best. Your previous best was ${fmt(priorBest.value)} (${profileDate(priorBest.date)}).`;
  else if (latest.value === priorBest.value) verdict = `Equal to your best (${profileDate(priorBest.date)}).`;
  else verdict = cap(`${diffWords(latest.value - best.value, m, fmt)} than your best (${fmt(best.value)}, ${profileDate(best.date)}).`);

  const facts: string[] = [];
  const retest = compareWithLast(m);
  if (!m.verdictOverride && retest?.previous && retest.diff != null) {
    const prev = retest.previous;
    const since = `since your last test (${profileDate(prev.date)})`;
    if (retest.diff === 0) facts.push(`Same as your last test (${profileDate(prev.date)}).`);
    else if (retest.status === "changed") facts.push(cap(`${diffWords(retest.diff, m, fmt)} ${since}.`));
    else if (m.noiseMetric) {
      const how = retest.status === "same" ? "within the test's normal noise"
        : retest.status === "likely_better" || retest.status === "likely_worse" ? "more than the test's normal noise, not yet twice it"
          : "twice the test's normal noise or more, so a real change";
      facts.push(cap(`${diffWords(retest.diff, m, fmt)} ${since}: ${how}.`));
    } else facts.push(cap(`${diffWords(retest.diff, m, fmt)} ${since}: ${retest.status === "same" ? "within" : "more than"} the usual difference between two tests.`));
  }
  for (const f of m.extraFacts ?? []) facts.push(f);
  if (m.reference) facts.push(m.reference.citation ? `${m.reference.text} (${m.reference.citation}).` : `${m.reference.text}.`);

  // Top speed (valueOverride) is a running GPS read, not a dated test: it is never "old".
  const old = !m.valueOverride && daysBetween(latest.date, todayIso) > PROFILE_OLD_DAYS;
  const n = pts.length;
  const confidence = m.confidenceOverride
    ?? (n === 1 ? "1 test: a starting point, not yet a trend." : `${n} tests since ${profileDate(pts[n - 1].date)}.`);

  const notes = [...(m.notes ?? [])];
  if (m.noiseMetric) notes.push(`"The test's normal noise": ${noiseMark(m.noiseMetric, m.pairs).source}`);
  else if (m.change) notes.push(`"The usual difference between two tests": ${m.change.source}`);
  const { why, citations } = whyFor(copy.why);
  const allCitations = [...new Set([...(m.reference?.citation ? [m.reference.citation] : []), ...citations])];

  return {
    key: m.key,
    section: copy.section,
    name: m.name ?? copy.name,
    measures: m.measures ?? copy.measures,
    how: m.how,
    value: fmt(latest.value),
    date: latest.date,
    stats: m.stats ?? [],
    verdict,
    facts: facts.slice(0, 3),
    confidence,
    old,
    newBest,
    retest: m.verdictOverride ? null : retest?.status ?? null,
    tests: n,
    history: pts.map((p) => ({ date: p.date, value: fmt(p.value) })),
    notes,
    citations: allCitations,
    why,
  };
}

/** The whole page: verdict at the top, then one section per kind of test the player has. */
export function buildPlayerProfile(metrics: ProfileMetricInput[], todayIso: string, opts: { gpsCardKeys?: string[] } = {}): PlayerProfile {
  const cards = metrics.map((m) => buildProfileCard(m, todayIso)).filter((c): c is ProfileCard => c != null);
  const sections = SECTION_ORDER
    .map((key) => ({ key, title: SECTION_TITLE[key], cards: cards.filter((c) => c.section === key) }))
    .filter((s) => s.cards.length);
  const missing = SECTION_ORDER.filter((k) => k !== "cod" && !sections.some((s) => s.key === k)).map((k) => SECTION_MISSING[k]);

  if (!cards.length) {
    return {
      present: false,
      verdict: "No test results yet. When your coach records a test, it shows up here with what it means.",
      facts: [],
      confidence: "",
      sections: [],
      missing,
      strengthPower: null,
    };
  }

  // Top speed from GPS updates every session, so it is not "the latest test".
  const gps = new Set(opts.gpsCardKeys ?? []);
  const tests = cards.filter((c) => !gps.has(c.key));
  const latest = [...(tests.length ? tests : cards)].sort((a, b) => b.date.localeCompare(a.date))[0];
  const count = tests.length;
  const latestLine = latest.newBest ? "a new best" : latest.tests === 1 ? "your first one" : null;
  const verdict = count
    ? `${count} test result${count === 1 ? "" : "s"} on record. Latest: ${latest.name} ${latest.value} on ${profileDate(latest.date)}${latestLine ? `, ${latestLine}` : ""}.`
    : `Your top speed is on record; no tests yet.`;

  const facts: string[] = [];
  const recentBests = tests.filter((c) => c.newBest && daysBetween(c.date, todayIso) <= PROFILE_RECENT_DAYS);
  if (recentBests.length) facts.push(`New best in the last ${PROFILE_RECENT_DAYS} days: ${recentBests.map((c) => c.name.toLowerCase()).join(", ")}.`);
  const oldCards = tests.filter((c) => c.old).sort((a, b) => a.date.localeCompare(b.date));
  if (oldCards.length === 1) {
    const o = oldCards[0];
    facts.push(`${o.name} was last tested on ${profileDate(o.date)}, over 6 months ago. A retest would show where you are now.`);
  } else if (oldCards.length > 1) {
    const first = oldCards[0].date;
    const last = oldCards[oldCards.length - 1].date;
    const when = first === last ? `last tested ${profileDate(first)}` : `the oldest from ${profileDate(first)}`;
    facts.push(`${oldCards.length} of your results are over 6 months old (${when}). A retest would show where you are now.`);
  }
  facts.push("Each result is compared with your own earlier tests and, where one is published, a research group. Never with your teammates.");

  const days = new Set(tests.flatMap((c) => c.history.map((h) => h.date)));
  const first = [...days].sort()[0];
  const confidence = days.size
    ? `Based on ${days.size} test day${days.size === 1 ? "" : "s"}${first ? ` since ${profileDate(first)}` : ""}.`
    : "";

  return { present: true, verdict, facts: facts.slice(0, 3), confidence, sections, missing, strengthPower: buildStrengthPower(metrics, todayIso) };
}
