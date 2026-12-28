/**
 * Load spike — ONE engine for "has this player's load jumped beyond what is normal for HIM?".
 *
 * Why a new engine: the app had 13 separate spike checks with 6 ACWR formulas and thresholds from 1.1 to 1.8,
 * none of which knew how much a given player's load normally swings. A single session or a single match says little
 * (match running varies 14–89 % game to game — Bok et al. 2026), so this engine only calls a spike from SEVERAL
 * sessions, and only when the jump is bigger than the player's own usual week-to-week swing.
 *
 * Three questions per metric (PlayerLoad, high-speed running, sprint distance, decelerations, explosive efforts):
 *  1. Ratio — this week's daily mean (7) ÷ EWMA chronic (28), UNCOUPLED (chronic stops the day before the acute week starts),
 *     rest days = 0, EWMA seeded with the mean of the first week instead of day 1 (Williams 2017; Lolli 2019 on
 *     coupling). Lines 0.8 / 1.3 / 1.5 (Gabbett 2016).
 *  2. Own swing — this 7-day total against his previous complete weeks: z = (week − mean) ÷ SD of his weekly totals
 *     over up to 8 weeks. A ratio of 1.5 in a player whose weeks normally swing ±40 % is not the same as in one who
 *     swings ±10 % (personal-norm logic; Impellizzeri 2020 — the ratio alone is a size of change, not a risk score).
 *  3. Week-on-week — % change vs the previous 7 days (Gabbett 2016b: how you get there matters).
 *
 * Verdict per metric: spike = ratio ≥ 1.5 AND z ≥ 1.5 (beyond his own swing); rising = ratio ≥ 1.3 AND z ≥ 1.0, OR
 * ratio ≥ 1.5 but still inside his usual swing (labelled as such); low = ratio < 0.8; else in line.
 * A single-session outlier (last session ≥ 2 SD above his own training sessions, matches excluded) is reported
 * separately as "big session" — never on its own a spike.
 * Match share: how much of the acute week came from matches, so the coach sees "the spike is the match" vs "training".
 *
 * Descriptive. Rules decide, never changes the readiness colour by itself. Pure; no IO.
 */

export type SpikeMetric = "player_load" | "hsr" | "sprint" | "decel" | "explosive";

export type SpikeDay = {
  date: string; // YYYY-MM-DD, one row per date (caller dedupes sources with oneRowPerDate)
  isMatch?: boolean;
  /** Imputed/estimated day (away, national team). Counted, but lowers confidence. */
  estimated?: boolean;
  /** A session day even when none of the listed metrics has a value (a caller reading one metric only). */
  session?: boolean;
  values: Partial<Record<SpikeMetric, number | null>>;
};

export type SpikeBand = "spike" | "rising" | "in_line" | "low" | "building";

export type MetricSpike = {
  metric: SpikeMetric;
  band: SpikeBand;
  ratio: number | null;
  acute: number | null;
  chronic: number | null;
  /** This 7-day total vs his previous weeks, in his own SDs. */
  z: number | null;
  /** True when the ratio passes 1.5 but the week is inside his usual swing (z < 1.5). */
  withinOwnSwing: boolean;
  weekTotal: number;
  prevWeekTotal: number | null;
  weekChangePct: number | null;
  /** His usual week-to-week swing as a % of his mean week (CV of weekly totals). */
  usualSwingPct: number | null;
  /** Share of the 7-day total that came from matches (0–1). */
  matchShare: number | null;
  /** 7-day total that would put him back in line (ratio ≤ 1.3), for the counterfactual. */
  clearsAtWeekTotal: number | null;
  bigSession: { date: string; value: number; z: number } | null;
  /** Days without load right before this week (≥ 14 = back after a break: his base has dropped, z is not used). */
  daysOffBefore: number;
  returnFromBreak: boolean;
};

export type PlayerSpike = {
  band: SpikeBand;
  metrics: MetricSpike[];
  /** Metrics in spike, worst first. */
  drivers: SpikeMetric[];
  confidence: "low" | "medium" | "high";
  sessionDays28: number;
  weeksOfHistory: number;
  estimatedShare: number;
  /** Back after ≥ 14 days without load — his base has dropped, so a normal week is a jump for him now. */
  returnFromBreak: { daysOff: number } | null;
  headline: { en: string; is: string };
  counterfactual: { en: string; is: string } | null;
};

export const SPIKE_RATIO = 1.5;
export const RISING_RATIO = 1.3;
export const LOW_RATIO = 0.8;
export const SPIKE_Z = 1.5;
export const RISING_Z = 1.0;
export const BIG_SESSION_Z = 2.0;
/** Session days in the last 28 before any verdict (same bar as the PlayerLoad ACWR). */
export const MIN_SESSION_DAYS = 8;
/** Complete weeks before the own-swing check counts. */
export const MIN_WEEKS = 3;
export const MAX_WEEKS = 8;
/** Days of history fed to the EWMA (≈ 2 × chronic span + the acute week). */
export const SERIES_DAYS = 63;
/** A run of days without load this long, right before the acute week, = back after a break. */
export const BREAK_DAYS = 14;

export const SPIKE_CITATIONS = [
  "Williams 2017 (EWMA ACWR)",
  "Lolli 2019 (uncoupled ratio)",
  "Gabbett 2016 (0.8 / 1.3 / 1.5 lines)",
  "Gabbett 2016b (week-to-week change)",
  "Impellizzeri 2020 (ratio is a size of change, not a risk score)",
  "Bok et al. 2026 (single matches vary 14–89 %)",
];

const METRIC_LABEL: Record<SpikeMetric, { en: string; is: string }> = {
  player_load: { en: "training load", is: "æfingaálag" },
  hsr: { en: "high-speed running", is: "háhraðahlaup" },
  sprint: { en: "sprinting", is: "spretti" },
  decel: { en: "braking", is: "hemlanir" },
  explosive: { en: "explosive efforts", is: "sprengikraftsátök" },
};
export const spikeMetricLabel = (m: SpikeMetric) => METRIC_LABEL[m];

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};
const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** EWMA seeded with the mean of the first `seedDays` values (not day 1, which is often a rest-day 0). */
export function seededEwma(daily: number[], span: number, seedDays = 7): number | null {
  if (!daily.length) return null;
  const alpha = 2 / (span + 1);
  const seedN = Math.min(seedDays, daily.length);
  let e = mean(daily.slice(0, seedN));
  for (let i = seedN; i < daily.length; i++) e = alpha * daily[i] + (1 - alpha) * e;
  return e;
}

/** Daily 0-filled series ending on `today` (inclusive), oldest → newest. */
function dailySeries(days: SpikeDay[], metric: SpikeMetric, today: string, n: number) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const end = toMs(today);
  const out: { date: string; v: number; observed: boolean; has: boolean; isMatch: boolean }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = iso(end - i * DAY);
    const row = byDate.get(date);
    const raw = row?.values[metric];
    const v = raw != null && Number.isFinite(raw) ? Number(raw) : 0;
    // A session day = the player has a row with any load that day (a 0-sprint training is still a session).
    const session = !!row && (row.session === true || Object.values(row.values).some((x) => x != null && Number(x) > 0));
    out.push({ date, v, observed: session, has: raw != null && Number.isFinite(raw), isMatch: !!row?.isMatch });
  }
  return out;
}

export function computeMetricSpike(days: SpikeDay[], metric: SpikeMetric, today: string): MetricSpike {
  const s = dailySeries(days, metric, today, SERIES_DAYS);
  const acuteDays = s.slice(-7);
  const before = s.slice(0, -7);
  const sessionDays28 = s.slice(-28).filter((x) => x.observed).length;

  const weekTotal = acuteDays.reduce((a, x) => a + x.v, 0);
  // Complete previous weeks, newest first.
  const weeks: number[] = [];
  for (let w = 1; w <= MAX_WEEKS; w++) {
    const slice = s.slice(-(7 * (w + 1)), -(7 * w));
    if (slice.length < 7) break;
    weeks.push(slice.reduce((a, x) => a + x.v, 0));
  }
  const prevWeekTotal = weeks.length ? weeks[0] : null;
  // Only weeks with some load count as "his weeks" (an injury week of zeros is not his normal).
  const loadedWeeks = weeks.filter((w) => w > 0);

  const base: MetricSpike = {
    metric, band: "building", ratio: null, acute: null, chronic: null, z: null, withinOwnSwing: false,
    weekTotal: round(weekTotal, 1), prevWeekTotal: prevWeekTotal == null ? null : round(prevWeekTotal, 1),
    weekChangePct: prevWeekTotal && prevWeekTotal > 0 ? round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100, 0) : null,
    usualSwingPct: null,
    matchShare: weekTotal > 0 ? round(acuteDays.filter((x) => x.isMatch).reduce((a, x) => a + x.v, 0) / weekTotal, 2) : null,
    clearsAtWeekTotal: null, bigSession: null, daysOffBefore: 0, returnFromBreak: false,
  };
  // Back after a break: a run of ≥ 14 days without sessions that ended within the last 21 days (off-season, injury,
  // a gap without data). His chronic base is still low for ~3 weeks after he returns.
  let run = 0, lastBreak = 0, lastBreakEnd = -1, seenSession = false;
  s.forEach((x, i) => {
    if (!x.observed) { if (seenSession) run++; return; } // a new player's empty start is not a break
    if (run >= BREAK_DAYS) { lastBreak = run; lastBreakEnd = i; }
    run = 0; seenSession = true;
  });
  const daysSinceReturn = lastBreakEnd >= 0 ? s.length - 1 - lastBreakEnd : Infinity;
  base.daysOffBefore = lastBreak;
  base.returnFromBreak = lastBreak >= BREAK_DAYS && daysSinceReturn <= 21 && acuteDays.some((x) => x.observed);

  // Big single session: last observed TRAINING session vs his previous training sessions (matches excluded).
  const training = s.filter((x) => x.observed && !x.isMatch);
  const last = training[training.length - 1];
  if (last && acuteDays.some((x) => x.date === last.date)) {
    const prior = training.slice(-29, -1).map((x) => x.v);
    if (prior.length >= MIN_SESSION_DAYS) {
      const m = mean(prior);
      const sdev = Math.max(sd(prior), 0.1 * m); // same 10 % floor as the weekly check
      const z = sdev > 0 ? (last.v - m) / sdev : 0;
      if (z >= BIG_SESSION_Z) base.bigSession = { date: last.date, value: round(last.v, 1), z: round(z, 1) };
    }
  }

  // Enough sessions to judge: 8 in the last 28 days — or, back after a break, 8 across the whole series (his old
  // base) and 3 this week. A return from a break is the classic spike, so it must not hide behind "building".
  const seriesSessions = s.filter((x) => x.observed).length;
  const enough = base.returnFromBreak
    ? seriesSessions >= MIN_SESSION_DAYS && acuteDays.filter((x) => x.observed).length >= 3
    : sessionDays28 >= MIN_SESSION_DAYS;
  // The metric itself must have history: a parameter that only started arriving recently (e.g. explosive efforts
  // B2-B3 from Dec 2026) would otherwise read its missing past as zeros → a fake spike.
  const metricDaysBefore = before.filter((x) => x.has).length;
  if (!enough || metricDaysBefore < MIN_SESSION_DAYS) return base;

  // Acute = this week's daily mean (rolling 7): plain "this week", and free of the weekday phase an EWMA-7 has with
  // rest days. Chronic = EWMA-28 that ends the day before this week (uncoupled).
  const acute = weekTotal / 7;
  const chronic = seededEwma(before.map((x) => x.v), 28); // uncoupled: ends the day before the acute week
  if (acute == null || chronic == null || chronic <= 0) return base;
  const ratio = acute / chronic;
  base.acute = round(acute, 2);
  base.chronic = round(chronic, 2);
  base.ratio = round(ratio, 2);
  // Week total that would bring the ratio back to 1.3: scale this week's load down proportionally (linear in EWMA).
  base.clearsAtWeekTotal = ratio > RISING_RATIO ? round(weekTotal * (RISING_RATIO / ratio), 1) : null;

  if (loadedWeeks.length >= MIN_WEEKS) {
    const m = mean(loadedWeeks);
    const sdev = sd(loadedWeeks);
    base.usualSwingPct = m > 0 ? round((sdev / m) * 100, 0) : null;
    // Floor the SD at 10 % of his mean week so a very steady player isn't flagged for a tiny change.
    const sdFloor = Math.max(sdev, 0.1 * m);
    base.z = sdFloor > 0 ? round((weekTotal - m) / sdFloor, 2) : null;
  }

  const z = base.returnFromBreak ? null : base.z; // after a break his old weeks are not today's base
  if (ratio < LOW_RATIO) base.band = "low";
  else if (ratio >= SPIKE_RATIO && (z == null || z >= SPIKE_Z)) base.band = "spike";
  else if (ratio >= SPIKE_RATIO) { base.band = "rising"; base.withinOwnSwing = true; }
  else if (ratio >= RISING_RATIO && (z == null || z >= RISING_Z)) base.band = "rising";
  else base.band = "in_line";
  return base;
}

const BAND_RANK: Record<SpikeBand, number> = { spike: 4, rising: 3, in_line: 2, low: 1, building: 0 };
const fmtN = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1));
/** Ratios above 3 are arithmetic after a long break (his base is near zero) — say "over 3×", not "14×". */
const fmtR = (r: number | null) => (r == null ? "–" : r > 3 ? "over 3" : String(r));
const fmtRIs = (r: number | null) => (r == null ? "–" : r > 3 ? "yfir 3" : String(r).replace(".", ","));

export function computePlayerSpike(
  days: SpikeDay[],
  today: string,
  metrics: SpikeMetric[] = ["player_load", "hsr", "sprint", "decel", "explosive"],
): PlayerSpike {
  const per = metrics.map((m) => computeMetricSpike(days, m, today));
  const scored = per.filter((m) => m.band !== "building");
  const pl = per.find((m) => m.metric === "player_load") ?? per[0];

  const last28 = days.filter((d) => toMs(d.date) > toMs(today) - 28 * DAY && toMs(d.date) <= toMs(today));
  const sessionDays28 = last28.filter((d) => metrics.some((m) => (d.values[m] ?? 0) > 0)).length;
  const estimatedShare = last28.length ? round(last28.filter((d) => d.estimated).length / last28.length, 2) : 0;
  const firstMs = days.length ? Math.min(...days.map((d) => toMs(d.date))) : toMs(today);
  const weeksOfHistory = Math.max(0, Math.floor((toMs(today) - firstMs) / (7 * DAY)));

  let band: SpikeBand = "building";
  if (scored.length) band = scored.reduce((b, m) => (BAND_RANK[m.band] > BAND_RANK[b] ? m.band : b), "low" as SpikeBand);
  // Three or more metrics merely "rising" (outside their own swing) together = the whole week went up → treat as a spike.
  if (band === "rising" && scored.filter((m) => m.band === "rising" && !m.withinOwnSwing).length >= 3) band = "spike";

  const drivers = per
    .filter((m) => m.band === "spike" || (band === "spike" && m.band === "rising"))
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))
    .map((m) => m.metric);

  const confidence: PlayerSpike["confidence"] =
    sessionDays28 >= 14 && weeksOfHistory >= 8 && estimatedShare < 0.25 ? "high"
    : sessionDays28 >= MIN_SESSION_DAYS && weeksOfHistory >= 4 ? "medium" : "low";

  const lead = per.find((m) => m.metric === drivers[0]) ?? pl;
  const leadLabel = METRIC_LABEL[lead.metric];
  const matchNoteEn = lead.matchShare != null && lead.matchShare >= 0.5 ? " Most of it came from the match." : "";
  const matchNoteIs = lead.matchShare != null && lead.matchShare >= 0.5 ? " Mest af því kom úr leiknum." : "";
  const swing = lead.usualSwingPct != null ? ` (his weeks usually swing ±${lead.usualSwingPct}%)` : "";
  const swingIs = lead.usualSwingPct != null ? ` (vikurnar hans sveiflast venjulega ±${lead.usualSwingPct}%)` : "";

  let headline: PlayerSpike["headline"];
  if (band === "building") headline = { en: "Not enough sessions yet to judge a spike — needs 8 session days in 28.", is: "Ekki nógu margar æfingar enn til að meta spike — þarf 8 æfingadaga á 28 dögum." };
  else if (band === "spike") headline = {
    en: `Load spike: ${drivers.map((d) => METRIC_LABEL[d].en).join(", ")} jumped beyond his normal range this week — ${leadLabel.en} ${fmtR(lead.ratio)}× his usual${swing}.${matchNoteEn}`,
    is: `Álagsspike: ${drivers.map((d) => METRIC_LABEL[d].is).join(", ")} ${drivers.length > 1 ? "hækkuðu" : "hækkaði"} út fyrir hans eðlilega bil í vikunni — ${leadLabel.is} ${fmtRIs(lead.ratio)}× venjulegt${swingIs}.${matchNoteIs}`,
  };
  else if (band === "rising") {
    const r = per.filter((m) => m.band === "rising").sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0];
    const inside = r.withinOwnSwing;
    headline = {
      en: inside ? `Rising: ${METRIC_LABEL[r.metric].en} ${fmtR(r.ratio)}× his usual, but still inside his normal week-to-week swing.` : `Rising: ${METRIC_LABEL[r.metric].en} ${fmtR(r.ratio)}× his usual — watch the next sessions.`,
      is: inside ? `Á uppleið: ${METRIC_LABEL[r.metric].is} ${fmtRIs(r.ratio)}× venjulegt, en enn innan hans venjulegu sveiflu.` : `Á uppleið: ${METRIC_LABEL[r.metric].is} ${fmtRIs(r.ratio)}× venjulegt — fylgstu með næstu æfingum.`,
    };
  } else if (band === "low") headline = { en: "Load well below his usual — he may need building back up.", is: "Álag vel undir venjulegu — gæti þurft að byggja hann upp aftur." };
  else headline = { en: "Load in line with his usual weeks.", is: "Álag í takt við venjulegar vikur hans." };

  const breakM = per.find((m) => m.returnFromBreak);
  const returnFromBreak = breakM ? { daysOff: breakM.daysOffBefore } : null;
  if (returnFromBreak && (band === "spike" || band === "rising")) {
    const wk = Math.round(returnFromBreak.daysOff / 7);
    headline = {
      en: `Back after ${returnFromBreak.daysOff} days (~${wk} weeks) without load: his base has dropped, so this week is a jump for him even if it looks like a normal week. ${drivers.length ? `Biggest jump: ${drivers.map((d) => METRIC_LABEL[d].en).join(", ")}.` : ""}`.trim(),
      is: `Kominn aftur eftir ${returnFromBreak.daysOff} daga (~${wk} vikur) án álags: grunnurinn hans hefur lækkað, svo þessi vika er stökk fyrir hann þótt hún líti út eins og venjuleg vika. ${drivers.length ? `Mesta stökkið: ${drivers.map((d) => METRIC_LABEL[d].is).join(", ")}.` : ""}`.trim(),
    };
  }

  const big = per.find((m) => m.bigSession)?.bigSession;
  if (big && band !== "spike") {
    headline = {
      en: `${headline.en} One big session on ${big.date} — a single session is not a spike on its own.`,
      is: `${headline.is} Ein stór æfing ${big.date} — ein æfing er ekki spike ein og sér.`,
    };
  }

  const cfMetric = band === "spike" || band === "rising" ? per.filter((m) => m.clearsAtWeekTotal != null).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0] : undefined;
  const counterfactual = returnFromBreak && (band === "spike" || band === "rising")
    ? {
        en: "It reads in line once his recent weeks catch up — about 3–4 weeks of steady, gradually rising training rebuilds the base.",
        is: "Það verður í takt þegar síðustu vikur hans ná sér — um 3–4 vikur af jafnri, smám saman vaxandi æfingu byggja grunninn aftur.",
      }
    : cfMetric && cfMetric.clearsAtWeekTotal != null
    ? {
        en: `If his ${METRIC_LABEL[cfMetric.metric].en} this week had been ≤ ${fmtN(cfMetric.clearsAtWeekTotal)} (it was ${fmtN(cfMetric.weekTotal)}), it would read in line.`,
        is: `Ef ${METRIC_LABEL[cfMetric.metric].is} í vikunni hefði verið ≤ ${fmtN(cfMetric.clearsAtWeekTotal)} (var ${fmtN(cfMetric.weekTotal)}), væri það í takt.`,
      }
    : null;

  return { band, metrics: per, drivers, confidence, sessionDays28, weeksOfHistory, estimatedShare, returnFromBreak, headline, counterfactual };
}
