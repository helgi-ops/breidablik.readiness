/**
 * The retest outcome report (roadmap 2027, item 1): one page that says how many players improved beyond the test's
 * normal noise on their goal, by goal and by how they jump. Pure; it only counts what the test profile already read
 * (route /api/coach/test-profile → TestProfileRow). Rules, not AI. Shown only: never a plan change, never the
 * readiness colour.
 *
 *   - Counted: goals the test profile reads against noise (max strength, explosive, acceleration, top speed). Braking,
 *     jump and strength + power keep the goal page's fixed marks and are named as left out.
 *   - "Improved" = the engine's "Goal worked" (most of the goal's own tests a real change, ≥ 2 × the noise). "Partly",
 *     "No real change" and "Went down" are the engine's words. Too early / no retest = waiting.
 *   - Each test's noise says where it comes from: the squad's own repeat tests (≥ 10 pairs ≤ 14 days apart) or the
 *     provisional MicroPulse value — so the reader sees which numbers are still provisional (Hopkins 2000).
 *   - Without names: the same counts with no player table and no names in the text, for showing other clubs with the
 *     club's consent. Groups are by goal and by jump style separately, never crossed, so a small cell does not point
 *     at one player.
 */
import { METRICS, type Bi, type ChangeBand, type MetricKey } from "./index";
import type { TestProfileRow } from "./scores";

export type NoiseRow = { metric: MetricKey; label: Bi; tePct: number; source: "repeat_pairs" | "provisional"; pairs: number };
export type OutcomeBucket = "improved" | "partly" | "no_change" | "worse" | "waiting" | "no_baseline";
export type GroupRow = { key: string; label: Bi; goals: number } & Record<OutcomeBucket, number>;
export type ReportPlayer = {
  name: string; goal: Bi; startDate: string; endDate: string;
  bucket: OutcomeBucket; outcome: Bi; change: Bi | null; style: Bi | null; note: Bi | null;
};
export type OutcomeReport = {
  today: string;
  anonymous: boolean;
  tone: "green" | "amber" | "neutral";
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  totals: GroupRow;
  byGoal: GroupRow[];
  byStyle: GroupRow[];
  /** Empty without names. */
  players: ReportPlayer[];
  noise: NoiseRow[];
  retestWindow: { from: string; to: string } | null;
  /** Goals on fixed marks (not in the report). */
  leftOut: number;
};

const BUCKET_OF: Record<string, OutcomeBucket> = {
  achieved: "improved", partly: "partly", no_change: "no_change", worse: "worse",
  too_early: "waiting", no_retest: "waiting", no_baseline: "no_baseline",
};

const BAND_WORD: Record<ChangeBand, Bi> = {
  real_better: { en: "real gain", is: "raunveruleg framför" },
  likely_better: { en: "likely gain", is: "líklega betra" },
  within_noise: { en: "within noise", is: "innan sveiflu" },
  likely_worse: { en: "likely drop", is: "líklega lakara" },
  real_worse: { en: "real drop", is: "raunveruleg lækkun" },
};

const NO_JUMP: Bi = { en: "No jump test", is: "Ekkert stökkpróf" };
const emptyGroup = (key: string, label: Bi): GroupRow => ({ key, label, goals: 0, improved: 0, partly: 0, no_change: 0, worse: 0, waiting: 0, no_baseline: 0 });
const judgedOf = (g: GroupRow) => g.improved + g.partly + g.no_change + g.worse;
const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const pct = (x: number) => `${x >= 0 ? "+" : ""}${Math.round(x * 10) / 10}`;
const isNum = (s: string) => s.replace(".", ",");
const listBi = (xs: Bi[]): Bi => ({ en: xs.map((x) => x.en).join(", "), is: xs.map((x) => x.is).join(", ") });

/** The goal's own tests as one short line: "max strength (IMTP, per kg) +6.1% · real gain". */
export function changeLine(changes: NonNullable<NonNullable<NonNullable<TestProfileRow["goal"]>["outcome"]>["changes"]>): Bi | null {
  const prim = changes.filter((c) => c.primary);
  if (!prim.length) return null;
  return {
    en: prim.map((c) => `${METRICS[c.metric].label.en} ${pct(c.changePct)}% · ${BAND_WORD[c.band].en}`).join("; "),
    is: prim.map((c) => `${METRICS[c.metric].label.is} ${isNum(pct(c.changePct))}% · ${BAND_WORD[c.band].is}`).join("; "),
  };
}

export function goalOutcomeReport(rows: TestProfileRow[], noise: NoiseRow[], opts: { today: string; anonymous?: boolean }): OutcomeReport {
  const anonymous = !!opts.anonymous;
  const withGoal = rows.filter((r) => r.goal);
  const read = withGoal.filter((r) => r.goal!.outcome);
  const leftOut = withGoal.length - read.length;

  const totals = emptyGroup("all", { en: "All goals", is: "Öll markmið" });
  const byGoal = new Map<string, GroupRow>();
  const byStyle = new Map<string, GroupRow>();
  const players: ReportPlayer[] = [];
  const usedMetrics = new Set<MetricKey>();
  let guardDrops = 0;
  const waitingEnds: string[] = [];
  const dueNames: string[] = [];
  let notes = 0;

  for (const r of read) {
    const g = r.goal!, o = g.outcome!;
    const bucket = BUCKET_OF[o.status] ?? "waiting";
    const gk = g.quality;
    const sk = r.strategy?.type ?? "none";
    if (!byGoal.has(gk)) byGoal.set(gk, emptyGroup(gk, g.label));
    if (!byStyle.has(sk)) byStyle.set(sk, emptyGroup(sk, r.strategy?.label ?? NO_JUMP));
    for (const grp of [totals, byGoal.get(gk)!, byStyle.get(sk)!]) { grp.goals += 1; grp[bucket] += 1; }
    for (const c of o.changes ?? []) usedMetrics.add(c.metric);
    if ((o.changes ?? []).some((c) => !c.primary && c.band === "real_worse")) guardDrops += 1;
    if (bucket === "waiting") waitingEnds.push(g.endDate);
    if (o.dueRetest) dueNames.push(r.name.split(" ")[0]);
    if (g.note) notes += 1;
    players.push({
      name: r.name, goal: g.label, startDate: g.startDate, endDate: g.endDate, bucket, outcome: o.label,
      change: o.changes ? changeLine(o.changes) : null, style: r.strategy?.label ?? null, note: g.note,
    });
  }

  const judged = judgedOf(totals);
  const order = (m: Map<string, GroupRow>) => [...m.values()].sort((a, b) => b.goals - a.goals || a.label.en.localeCompare(b.label.en));
  const goalRows = order(byGoal);
  // Styles in the strategy's own order, then no jump test.
  const STYLE_ORDER = ["efficient", "slow_strategy", "low_output", "low_and_slow", "unknown", "none"];
  const styleRows = [...byStyle.values()].sort((a, b) => STYLE_ORDER.indexOf(a.key) - STYLE_ORDER.indexOf(b.key));

  const ends = waitingEnds.sort();
  const retestWindow = ends.length ? { from: addDays(ends[0], -6), to: ends[ends.length - 1] } : null;

  // Verdict: one sentence, the count first.
  let verdict: Bi;
  let tone: OutcomeReport["tone"] = "neutral";
  if (!read.length) {
    verdict = { en: "No goal in the last 90 days is read against the tests yet.", is: "Ekkert markmið síðustu 90 daga er enn lesið á móti prófum." };
  } else if (!judged) {
    verdict = {
      en: `No retest yet: ${totals.waiting} goal${totals.waiting === 1 ? " is" : "s are"} running, each read when its retest comes.`,
      is: `Ekkert endurpróf ennþá: ${totals.waiting} markmið ${totals.waiting === 1 ? "er" : "eru"} í gangi og hvert er lesið þegar endurprófið kemur.`,
    };
  } else {
    tone = totals.improved * 2 >= judged ? "green" : "amber";
    verdict = {
      en: `${totals.improved} of ${judged} players with a retest improved beyond the test's normal noise on their goal.`,
      is: `${totals.improved} af ${judged} leikmönnum með endurpróf bættu sig umfram eðlilega sveiflu prófsins í sínu markmiði.`,
    };
  }

  // Facts: the rest of the count, by goal, and where the noise comes from.
  const facts: Bi[] = [];
  if (judged) {
    const wait = totals.waiting + totals.no_baseline;
    facts.push({
      en: `${totals.partly} partly, ${totals.no_change} no real change, ${totals.worse} went down${wait ? `; ${wait} still without a retest or a baseline` : ""}.`,
      is: `${totals.partly} að hluta, ${totals.no_change} engin raunveruleg breyting, ${totals.worse} lækkuðu${wait ? `; ${wait} enn án endurprófs eða grunnprófs` : ""}.`,
    });
    const g = goalRows.filter((x) => judgedOf(x) > 0);
    if (g.length) facts.push({
      en: `By goal: ${g.map((x) => `${x.label.en} ${x.improved} of ${judgedOf(x)}`).join(" · ")} improved.`,
      is: `Eftir markmiði: ${g.map((x) => `${x.label.is} ${x.improved} af ${judgedOf(x)}`).join(" · ")} bættu sig.`,
    });
  } else if (read.length) {
    if (dueNames.length && !anonymous) facts.push({ en: `Due a retest now (week 6 or later): ${dueNames.join(", ")}.`, is: `Kominn tími á endurpróf (vika 6 eða síðar): ${dueNames.join(", ")}.` });
    else if (dueNames.length) facts.push({ en: `${dueNames.length} goal${dueNames.length === 1 ? " is" : "s are"} due a retest now (week 6 or later).`, is: `${dueNames.length} markmið ${dueNames.length === 1 ? "er" : "eru"} komin á tíma fyrir endurpróf (vika 6 eða síðar).` });
    else facts.push({ en: "A goal is read from week 4 of the goal; a retest is due from week 6.", is: "Markmið er lesið frá viku 4; endurpróf er á dagskrá frá viku 6." });
    const nb = totals.no_baseline;
    if (nb) facts.push({
      en: `${nb} goal${nb === 1 ? " has" : "s have"} no baseline test near the start, so ${nb === 1 ? "it" : "they"} cannot be judged: test now.`,
      is: `${nb} markmið ${nb === 1 ? "hefur" : "hafa"} ekkert grunnpróf nálægt upphafi og ${nb === 1 ? "verður ekki metið" : "verða ekki metin"}: prófa núna.`,
    });
  }
  const shown = noise.filter((n) => usedMetrics.size === 0 || usedMetrics.has(n.metric));
  const measured = shown.filter((n) => n.source === "repeat_pairs");
  const prov = shown.filter((n) => n.source === "provisional");
  if (shown.length) {
    const m = measured.length
      ? { en: `Noise measured from the squad's own repeat tests: ${listBi(measured.map((n) => n.label)).en}`, is: `Sveifla mæld úr endurteknum prófum hópsins: ${listBi(measured.map((n) => n.label)).is}` }
      : { en: "No test has enough repeat pairs yet", is: "Ekkert próf hefur nógu mörg endurtekin pör ennþá" };
    const p = prov.length
      ? { en: `. Provisional until two tests a few days apart exist (10 pairs): ${listBi(prov.map((n) => n.label)).en}`, is: `. Bráðabirgðagildi þar til tvö próf með nokkurra daga millibili eru til (10 pör): ${listBi(prov.map((n) => n.label)).is}` }
      : { en: "", is: "" };
    facts.push({ en: `${m.en}${p.en}.`, is: `${m.is}${p.is}.` });
  }
  if (guardDrops) facts.push({
    en: `Watch: a test the goal must not lower dropped for ${guardDrops} player${guardDrops === 1 ? "" : "s"} (jump height or quickness).`,
    is: `Athugið: próf sem markmiðið má ekki lækka féll hjá ${guardDrops} ${guardDrops === 1 ? "leikmanni" : "leikmönnum"} (stökkhæð eða snerpa).`,
  });
  if (notes && !judged) facts.push({
    en: `${notes} player${notes === 1 ? "'s" : "s'"} jump and goal point different ways; the coach decides.`,
    is: `Hjá ${notes} ${notes === 1 ? "leikmanni" : "leikmönnum"} vísa stökkið og markmiðið sitt í hvora áttina; þjálfarinn ákveður.`,
  });

  const confidence: Bi = {
    en: `${judged} of ${read.length} goals have a retest · noise measured for ${measured.length} of ${shown.length} tests`,
    is: `${judged} af ${read.length} markmiðum með endurpróf · sveifla mæld fyrir ${measured.length} af ${shown.length} prófum`,
  };

  players.sort((a, b) => a.name.localeCompare(b.name));
  return {
    today: opts.today, anonymous, tone, verdict, facts, confidence, totals,
    byGoal: goalRows, byStyle: styleRows, players: anonymous ? [] : players,
    noise: shown, retestWindow, leftOut,
  };
}

/** Words for the report's columns and buckets. */
export const BUCKET_LABEL: Record<OutcomeBucket, Bi> = {
  improved: { en: "Improved", is: "Bættu sig" },
  partly: { en: "Partly", is: "Að hluta" },
  no_change: { en: "No real change", is: "Engin breyting" },
  worse: { en: "Went down", is: "Lækkuðu" },
  waiting: { en: "Waiting", is: "Bíða" },
  no_baseline: { en: "No baseline", is: "Ekkert grunnpróf" },
};

export const NOISE_SOURCE_LABEL = (n: NoiseRow): Bi => n.source === "repeat_pairs"
  ? { en: `measured, ${n.pairs} repeat pairs`, is: `mælt, ${n.pairs} endurtekin pör` }
  : { en: n.pairs ? `provisional (${n.pairs} pair${n.pairs === 1 ? "" : "s"}, 10 needed)` : "provisional (no repeat pairs yet)", is: n.pairs ? `bráðabirgða (${n.pairs} ${n.pairs === 1 ? "par" : "pör"}, þarf 10)` : "bráðabirgða (engin endurtekin pör ennþá)" };

