/**
 * The club's own evidence (roadmap 2027 item 9): after a few retest rounds, which goal worked for which kind of jumper
 * IN THIS SQUAD — "at our club, low-and-slow jumpers improved most on max strength first". Pure.
 *
 * Every goal the squad has run (noise-read goals only: max strength, explosive, acceleration, top speed) is one case:
 * the player's jump style when the goal STARTED (his CMJ before the start, ≤ 12 months, against the squad's thirds) and
 * the goal's outcome read against each test's normal noise (the same engine as the goal card, Hopkins 2000). Cases are
 * grouped by goal × jump style.
 *
 * MicroPulse's choices (in the method text; the coach can ask to change them):
 *  - "Improved" = the engine's "Goal worked" (most of the goal's own tests a real change, ≥ 2 × the noise). Judged =
 *    worked / partly / no real change / went down; running, too early and no baseline are not judged.
 *  - A round = the month the retest was taken. A group needs 5+ judged goals from 2+ rounds before it is compared,
 *    so one lucky block or one test day never makes a finding.
 *  - A finding compares two groups that share a jump style (which goal worked better for these jumpers) or share a goal
 *    (which jumpers it worked better for), with a gap of 30+ points. "Clear" when the 90% interval of the gap (Newcombe's
 *    method on Wilson intervals) stays above zero; otherwise "leaning". Every finding shows its counts.
 *  - A finding is never a rule: nothing in the plans reads it. The coach can accept it as "our finding" or reject it,
 *    both with a reason, logged. An accepted finding is re-read every time, and flagged when the data no longer holds it.
 * Shown only: never the readiness colour, never a plan change. Rules, not AI.
 */
import type { Bi } from "./index";
import { STRATEGY_LABEL } from "./scores";

export type EvidenceStyle = "efficient" | "slow_strategy" | "low_output" | "low_and_slow" | "unknown";
export type EvidenceQuality = "max_strength" | "explosive" | "acceleration" | "top_speed";
export type EvidenceStatus = "achieved" | "partly" | "no_change" | "worse" | "too_early" | "no_retest" | "no_baseline";

export type EvidenceCase = {
  playerId: string;
  name: string;
  quality: EvidenceQuality;
  startDate: string;
  style: EvidenceStyle;
  status: EvidenceStatus;
  /** About when the retest was taken (start + weeks), for the round. Null when not judged. */
  retestDate: string | null;
};

export const MIN_JUDGED = 5;
export const MIN_ROUNDS = 2;
export const MIN_GAP = 0.3;
export const Z90 = 1.6449;

/** The goal inside a sentence (Icelandic dative: "markmið í sprengikrafti"). */
export const QUALITY_WORD: Record<EvidenceQuality, Bi> = {
  max_strength: { en: "max strength", is: "hámarksstyrk" },
  explosive: { en: "explosive power", is: "sprengikrafti" },
  acceleration: { en: "acceleration", is: "hröðun" },
  top_speed: { en: "top speed", is: "hámarkshraða" },
};
/** The goal as a label (Icelandic nominative). */
export const QUALITY_LABEL: Record<EvidenceQuality, Bi> = {
  max_strength: { en: "Max strength", is: "Hámarksstyrkur" },
  explosive: { en: "Explosive power", is: "Sprengikraftur" },
  acceleration: { en: "Acceleration", is: "Hröðun" },
  top_speed: { en: "Top speed", is: "Hámarkshraði" },
};
/** The jumpers, as a plural noun ("low-and-slow jumpers"). */
export const STYLE_PLURAL: Record<EvidenceStyle, Bi> = {
  efficient: { en: "efficient jumpers", is: "skilvirkir stökkvarar" },
  slow_strategy: { en: "high-but-slow jumpers", is: "háir en hægir stökkvarar" },
  low_output: { en: "quick-but-low jumpers", is: "snöggir en lágir stökkvarar" },
  low_and_slow: { en: "low-and-slow jumpers", is: "lágir og hægir stökkvarar" },
  unknown: { en: "players without a jump style", is: "leikmenn án stökkstíls" },
};
/** Icelandic dative after "hjá": "hjá lágum og hægum stökkvurum". */
const STYLE_DAT_IS: Record<EvidenceStyle, string> = {
  efficient: "skilvirkum stökkvurum", slow_strategy: "háum en hægum stökkvurum", low_output: "snöggum en lágum stökkvurum",
  low_and_slow: "lágum og hægum stökkvurum", unknown: "leikmönnum án stökkstíls",
};

export const EVIDENCE_CITATIONS = ["Hopkins 2000", "Hopkins 2004", "Bok 2026"] as const;

const JUDGED: EvidenceStatus[] = ["achieved", "partly", "no_change", "worse"];
export const isJudged = (s: EvidenceStatus) => JUDGED.includes(s);

/** Wilson score interval for k of n (z = 1.645 → 90%). */
export function wilson(k: number, n: number, z = Z90): [number, number] {
  if (!n) return [0, 1];
  const p = k / n, z2 = z * z;
  const mid = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
/** Newcombe's hybrid interval for p1 − p2 from the two Wilson intervals. */
export function gapInterval(k1: number, n1: number, k2: number, n2: number): [number, number] {
  const p1 = k1 / n1, p2 = k2 / n2;
  const [l1, u1] = wilson(k1, n1), [l2, u2] = wilson(k2, n2);
  const d = p1 - p2;
  return [d - Math.sqrt((p1 - l1) ** 2 + (u2 - p2) ** 2), d + Math.sqrt((u1 - p1) ** 2 + (p2 - l2) ** 2)];
}

export type EvidenceCell = {
  quality: EvidenceQuality;
  style: EvidenceStyle;
  goals: number;
  running: number;
  judged: number;
  improved: number;
  partly: number;
  rounds: number;
  rate: number | null;
  interval: [number, number] | null;
  /** 5+ judged from 2+ rounds. */
  readable: boolean;
  names: string[];
};

export type EvidenceFinding = {
  key: string;
  kind: "same_style" | "same_goal";
  strength: "clear" | "leaning";
  better: { quality: EvidenceQuality; style: EvidenceStyle; improved: number; judged: number };
  worse: { quality: EvidenceQuality; style: EvidenceStyle; improved: number; judged: number };
  gap: number;
  gapInterval: [number, number];
  text: Bi;
};

export type EvidenceDecision = {
  findingKey: string; decision: "accepted" | "rejected"; reason: string; decidedAt: string; byName: string | null; text: Bi;
};

export type ClubEvidence = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  cells: EvidenceCell[];
  findings: Array<EvidenceFinding & { decision: EvidenceDecision | null }>;
  /** Decisions whose finding the data no longer shows (accepted or rejected earlier). */
  staleDecisions: EvidenceDecision[];
  totals: { goals: number; judged: number; improved: number; running: number; rounds: number; nextRetest: string | null };
  method: Bi;
  citations: readonly string[];
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const DAY = 86_400_000;
const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * DAY).toISOString().slice(0, 10);
const STYLE_ORDER: EvidenceStyle[] = ["low_and_slow", "low_output", "slow_strategy", "efficient", "unknown"];
const QUALITY_ORDER: EvidenceQuality[] = ["max_strength", "explosive", "acceleration", "top_speed"];

/** A stable key, so a coach's decision follows the same comparison when the counts grow. */
export const findingKey = (kind: EvidenceFinding["kind"], a: { quality: EvidenceQuality; style: EvidenceStyle }, b: { quality: EvidenceQuality; style: EvidenceStyle }) =>
  kind === "same_style" ? `style:${a.style}:${[a.quality, b.quality].sort().join("|")}` : `goal:${a.quality}:${[a.style, b.style].sort().join("|")}`;

function findingText(kind: EvidenceFinding["kind"], b: EvidenceFinding["better"], w: EvidenceFinding["worse"]): Bi {
  const of = (x: { improved: number; judged: number }, is: boolean) => `${x.improved} ${is ? "af" : "of"} ${x.judged}`;
  if (kind === "same_style") {
    return {
      en: `At our club, ${STYLE_PLURAL[b.style].en} improved more on a ${QUALITY_WORD[b.quality].en} goal (${of(b, false)}) than on ${QUALITY_WORD[w.quality].en} (${of(w, false)}).`,
      is: `Hjá okkur bættu ${STYLE_PLURAL[b.style].is} sig meira á markmiði í ${QUALITY_WORD[b.quality].is} (${of(b, true)}) en í ${QUALITY_WORD[w.quality].is} (${of(w, true)}).`,
    };
  }
  return {
    en: `At our club, a ${QUALITY_WORD[b.quality].en} goal worked better for ${STYLE_PLURAL[b.style].en} (${of(b, false)}) than for ${STYLE_PLURAL[w.style].en} (${of(w, false)}).`,
    is: `Hjá okkur virkaði markmið í ${QUALITY_WORD[b.quality].is} betur hjá ${STYLE_DAT_IS[b.style]} (${of(b, true)}) en hjá ${STYLE_DAT_IS[w.style]} (${of(w, true)}).`,
  };
}

export function buildClubEvidence(cases: EvidenceCase[], opts: { today: string; decisions?: EvidenceDecision[] }): ClubEvidence {
  const cellMap = new Map<string, { c: EvidenceCell; months: Set<string> }>();
  for (const x of cases) {
    const k = `${x.quality}::${x.style}`;
    const e = cellMap.get(k) ?? cellMap.set(k, {
      c: { quality: x.quality, style: x.style, goals: 0, running: 0, judged: 0, improved: 0, partly: 0, rounds: 0, rate: null, interval: null, readable: false, names: [] },
      months: new Set(),
    }).get(k)!;
    e.c.goals++;
    if (!e.c.names.includes(x.name)) e.c.names.push(x.name);
    if (x.status === "no_retest" || x.status === "too_early") e.c.running++;
    if (!isJudged(x.status)) continue;
    e.c.judged++;
    if (x.status === "achieved") e.c.improved++;
    if (x.status === "partly") e.c.partly++;
    if (x.retestDate) e.months.add(x.retestDate.slice(0, 7));
  }
  const cells: EvidenceCell[] = [...cellMap.values()].map(({ c, months }) => {
    c.rounds = months.size;
    if (c.judged) { c.rate = c.improved / c.judged; c.interval = wilson(c.improved, c.judged); }
    c.readable = c.judged >= MIN_JUDGED && c.rounds >= MIN_ROUNDS;
    c.names.sort((a, b) => a.localeCompare(b));
    return c;
  }).sort((a, b) => STYLE_ORDER.indexOf(a.style) - STYLE_ORDER.indexOf(b.style) || QUALITY_ORDER.indexOf(a.quality) - QUALITY_ORDER.indexOf(b.quality));

  // Findings: two readable groups sharing a style (not "unknown") or a goal, 30+ points apart.
  const readable = cells.filter((c) => c.readable);
  const raw: EvidenceFinding[] = [];
  for (let i = 0; i < readable.length; i++) for (let j = i + 1; j < readable.length; j++) {
    const a = readable[i], b = readable[j];
    const kind: EvidenceFinding["kind"] | null = a.style === b.style && a.style !== "unknown" ? "same_style"
      : a.quality === b.quality && a.style !== "unknown" && b.style !== "unknown" ? "same_goal" : null;
    if (!kind) continue;
    const [hi, lo] = (a.rate ?? 0) >= (b.rate ?? 0) ? [a, b] : [b, a];
    const gap = (hi.rate ?? 0) - (lo.rate ?? 0);
    if (gap < MIN_GAP) continue;
    const gi = gapInterval(hi.improved, hi.judged, lo.improved, lo.judged);
    const better = { quality: hi.quality, style: hi.style, improved: hi.improved, judged: hi.judged };
    const worse = { quality: lo.quality, style: lo.style, improved: lo.improved, judged: lo.judged };
    raw.push({ key: findingKey(kind, hi, lo), kind, strength: gi[0] > 0 ? "clear" : "leaning", better, worse, gap, gapInterval: gi, text: findingText(kind, better, worse) });
  }
  raw.sort((a, b) => (a.strength === b.strength ? 0 : a.strength === "clear" ? -1 : 1) || b.gap - a.gap);

  // The newest decision per finding.
  const latest = new Map<string, EvidenceDecision>();
  for (const d of [...(opts.decisions ?? [])].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt))) latest.set(d.findingKey, d);
  const findings = raw.map((f) => ({ ...f, decision: latest.get(f.key) ?? null }));
  const shown = new Set(raw.map((f) => f.key));
  const staleDecisions = [...latest.values()].filter((d) => !shown.has(d.findingKey));

  const judged = cases.filter((x) => isJudged(x.status));
  const improved = judged.filter((x) => x.status === "achieved").length;
  const running = cases.filter((x) => x.status === "no_retest" || x.status === "too_early").length;
  const rounds = new Set(judged.map((x) => x.retestDate?.slice(0, 7)).filter(Boolean)).size;
  // When the running goals reach 8 weeks (the retest window), the earliest first.
  const nextRetest = cases.filter((x) => x.status === "no_retest" || x.status === "too_early").map((x) => addDays(x.startDate, 56)).sort()[0] ?? null;
  const nextIso = nextRetest && nextRetest < opts.today ? opts.today : nextRetest;
  const dateWord = (iso: string, is: boolean) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

  const accepted = findings.filter((f) => f.decision?.decision === "accepted");
  const verdict: Bi = !cases.length
    ? { en: "No goals with a test yet: the club's own evidence starts with the first goals and their retests.", is: "Engin markmið með prófi enn: eigin sönnunargögn félagsins byrja með fyrstu markmiðunum og endurprófum þeirra." }
    : !judged.length
      ? { en: `Collecting: ${running} goal${running === 1 ? "" : "s"} running, none retested yet${nextIso ? ` — the first retests are due from ${dateWord(nextIso, false)}` : ""}.`, is: `Söfnun í gangi: ${running} markmið í gangi, ekkert endurprófað enn${nextIso ? ` — fyrstu endurprófin eru á dagskrá frá ${dateWord(nextIso, true)}` : ""}.` }
      : !raw.length
        ? { en: `No club finding yet: ${judged.length} goal${judged.length === 1 ? "" : "s"} judged from ${rounds} retest round${rounds === 1 ? "" : "s"}; a comparison needs ${MIN_JUDGED}+ judged goals from ${MIN_ROUNDS}+ rounds in each group.`, is: `Engin niðurstaða félagsins enn: ${judged.length} markmið metin úr ${rounds} endurprófalotu${rounds === 1 ? "" : "m"}; samanburður þarf ${MIN_JUDGED}+ metin markmið úr ${MIN_ROUNDS}+ lotum í hvorum hópi.` }
        : { en: `${raw.length} club finding${raw.length === 1 ? "" : "s"}: ${raw[0].text.en.replace(/^At our club, /, "")}`, is: `${raw.length} ${raw.length === 1 ? "niðurstaða" : "niðurstöður"} félagsins: ${raw[0].text.is.replace(/^Hjá okkur /, "")}` };

  const facts: Bi[] = [];
  if (judged.length) facts.push({ en: `${improved} of ${judged.length} judged goals improved beyond the test's noise (${pct(improved / judged.length)}).`, is: `${improved} af ${judged.length} metnum markmiðum bættu sig umfram sveiflu prófsins (${pct(improved / judged.length)}).` });
  if (running) {
    const groups = cells.filter((c) => c.running).sort((x, y) => y.running - x.running);
    const top = groups[0];
    facts.push({
      en: `Running now: ${running} goal${running === 1 ? "" : "s"} in ${groups.length} group${groups.length === 1 ? "" : "s"} of goal × jump style; the biggest: ${QUALITY_LABEL[top.quality].en} · ${STYLE_PLURAL[top.style].en} (${top.running}).`,
      is: `Í gangi núna: ${running} markmið í ${groups.length} ${groups.length === 1 ? "hópi" : "hópum"} markmiðs × stökkstíls; stærstur: ${QUALITY_LABEL[top.quality].is} · ${STYLE_PLURAL[top.style].is} (${top.running}).`,
    });
  }
  const noBase = cases.filter((x) => x.status === "no_baseline").length;
  if (noBase) facts.push({ en: `${noBase} goal${noBase === 1 ? " has" : "s have"} no baseline test near the start and cannot be judged.`, is: `${noBase} markmið ${noBase === 1 ? "hefur" : "hafa"} ekkert grunnpróf nálægt upphafi og ${noBase === 1 ? "verður" : "verða"} ekki metin.` });
  if (accepted.length) facts.push({ en: `Accepted by the coach as our finding: ${accepted.length}. Nothing in the plans reads them.`, is: `Samþykkt af þjálfara sem okkar niðurstaða: ${accepted.length}. Ekkert í plönunum les þær.` });
  else if (raw.length > 1) facts.push({ en: raw[1].text.en, is: raw[1].text.is });
  if (facts.length < 3) facts.push({ en: "A finding is never a rule: it is shown with its counts, and the coach accepts or rejects it with a reason.", is: "Niðurstaða er aldrei regla: hún er sýnd með fjöldanum, og þjálfarinn samþykkir eða hafnar henni með ástæðu." });

  const confidence: Bi = !judged.length
    ? { en: `Nothing judged yet. A group needs ${MIN_JUDGED}+ judged goals from ${MIN_ROUNDS}+ retest rounds — in practice 2–3 rounds of retests.`, is: `Ekkert metið enn. Hópur þarf ${MIN_JUDGED}+ metin markmið úr ${MIN_ROUNDS}+ endurprófalotum — í reynd 2–3 lotur af endurprófum.` }
    : { en: `${judged.length} judged goals from ${rounds} round${rounds === 1 ? "" : "s"}; ${readable.length} group${readable.length === 1 ? "" : "s"} big enough to compare. With so few players, "leaning" means the gap could still be chance; "clear" means its 90% range stays above zero.`, is: `${judged.length} metin markmið úr ${rounds} lotu${rounds === 1 ? "" : "m"}; ${readable.length} ${readable.length === 1 ? "hópur" : "hópar"} nógu stór${readable.length === 1 ? "" : "ir"} til samanburðar. Með svo fáa leikmenn þýðir „hallar“ að munurinn gæti enn verið tilviljun; „skýrt“ að 90% bil hans er allt yfir núlli.` };

  return {
    verdict, facts: facts.slice(0, 3), confidence, cells, findings, staleDecisions,
    totals: { goals: cases.length, judged: judged.length, improved, running, rounds, nextRetest: nextIso },
    citations: EVIDENCE_CITATIONS,
    method: {
      en: `Each goal the squad has run is one case: the player's jump style when the goal started (his CMJ before the start, ≤ 12 months, against today's squad thirds) and the goal's outcome against each test's normal noise — the same read as the goal card (Hopkins 2000). "Improved" = the goal worked (most of its own tests a real change, twice the noise or more); judged = worked, partly, no real change or went down. A round is the month of the retest. A group (goal × jump style) is compared only with ${MIN_JUDGED}+ judged goals from ${MIN_ROUNDS}+ rounds, and a finding needs a gap of ${Math.round(MIN_GAP * 100)}+ points between two groups that share a jump style or a goal. "Clear" when the 90% interval of the gap (Wilson intervals combined by Newcombe's method) stays above zero, else "leaning". Only goals read against noise (max strength, explosive, acceleration, top speed) and players still in the squad. A finding is never a rule: nothing in the plans reads it; the coach accepts or rejects it with a reason, and both are logged. Shown only.`,
      is: `Hvert markmið sem hópurinn hefur tekið er eitt tilvik: stökkstíll leikmannsins þegar markmiðið hófst (CMJ hans fyrir upphafið, ≤ 12 mánaða, á móti þriðjungum hópsins í dag) og niðurstaða markmiðsins á móti eðlilegri sveiflu hvers prófs — sami lestur og á markmiðaspjaldinu (Hopkins 2000). „Bætti sig“ = markmiðið virkaði (flest eigin próf þess raunveruleg breyting, tvöföld sveifla eða meira); metið = virkaði, að hluta, engin raunveruleg breyting eða lækkaði. Lota er mánuður endurprófsins. Hópur (markmið × stökkstíll) er aðeins borinn saman með ${MIN_JUDGED}+ metin markmið úr ${MIN_ROUNDS}+ lotum, og niðurstaða þarf ${Math.round(MIN_GAP * 100)}+ stiga mun milli tveggja hópa sem deila stökkstíl eða markmiði. „Skýrt“ þegar 90% bil munarins (Wilson-bil sameinuð með aðferð Newcombe) er allt yfir núlli, annars „hallar“. Aðeins markmið lesin á móti sveiflu (hámarksstyrkur, sprengikraftur, hröðun, hámarkshraði) og leikmenn sem eru enn í hópnum. Niðurstaða er aldrei regla: ekkert í plönunum les hana; þjálfarinn samþykkir eða hafnar með ástæðu og hvort tveggja er skráð. Aðeins sýnt.`,
    },
  };
}

export const STYLE_LABEL = STRATEGY_LABEL;
