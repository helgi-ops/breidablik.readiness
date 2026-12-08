/**
 * Every word the Jump vs strength (DSI) page says, in one place (2026-12-07): the screen, the PDF and the facts the AI
 * explanation is written from all read these functions, so the three can never word the rule differently. Pure.
 *
 * Reads only the DsiOverview (dsiOverview.ts → the same functions as the daily session). Describes the rule; changes
 * nothing. The thirds are a training emphasis, never a readiness colour.
 */

import type { DsiOverview, DsiOverviewPlayer, DsiPlayerStatus } from "./dsiOverview";
import type { DsiSessionTier } from "./dsiRule";

export type DsiLang = "EN" | "IS";
type Bi = { en: string; is: string };

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Number and date formats shared by the page and the PDF.
 *  Pass `today` (ISO) so a date from another year carries its year ("2 Dec 2025") and never reads as recent. */
export function dsiFmt(lang: DsiLang, today?: string | null) {
  const IS = lang === "IS";
  const thisYear = today ? Number(today.slice(0, 4)) : null;
  return {
    IS,
    T: (en: string, is: string) => (IS ? is : en),
    L: (b: Bi) => (IS ? b.is : b.en),
    dm: (iso: string | null) => {
      if (!iso) return "—";
      const [y, m, d] = iso.split("-").map(Number);
      const yr = thisYear != null && y !== thisYear ? y : null;
      return IS ? `${d}.${m}.${yr ?? ""}` : `${d} ${MON[m - 1]}${yr ? ` ${yr}` : ""}`;
    },
    n2: (x: number | null | undefined) => (x == null ? "—" : IS ? x.toFixed(2).replace(".", ",") : x.toFixed(2)),
    n3: (x: number | null | undefined) => (x == null ? "—" : IS ? x.toFixed(3).replace(".", ",") : x.toFixed(3)),
    n1: (x: number | null | undefined) => (x == null ? "—" : IS ? x.toFixed(1).replace(".", ",") : x.toFixed(1)),
    nN: (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString(IS ? "is-IS" : "en-GB")),
  };
}

export const firstName = (name: string) => name.split(" ")[0];

/** Short names for lists: first name, plus the last name's initial when two players share a first name
 *  ("Anton E." / "Anton L."), so a short list never names the same "Anton" twice. */
export function dsiShortNames(players: Array<Pick<DsiOverviewPlayer, "playerId" | "name">>): Map<string, string> {
  const count = new Map<string, number>();
  for (const p of players) count.set(firstName(p.name), (count.get(firstName(p.name)) ?? 0) + 1);
  return new Map(players.map((p) => {
    const f = firstName(p.name);
    const last = p.name.trim().split(/\s+/).slice(-1)[0];
    return [p.playerId, (count.get(f) ?? 0) > 1 && last !== f ? `${f} ${last[0]}.` : f];
  }));
}

export const DSI_MISSING: Record<Exclude<DsiPlayerStatus, "read">, Bi> = {
  no_tests: { en: "No jump or strength test", is: "Ekkert stökk- eða styrkpróf" },
  no_imtp: { en: "No strength test (IMTP)", is: "Ekkert styrkpróf (IMTP)" },
  no_cmj: { en: "Jump test without peak force (CMJ)", is: "Stökkpróf án hámarkskrafts (CMJ)" },
  old_test: { en: "A test is older than 12 months", is: "Próf eldra en 12 mánaða" },
};

/** The three group cards (and the "no read" card), in the order the page shows them. */
export const DSI_GROUPS: Array<{ tier: DsiSessionTier; title: Bi; body: Bi }> = [
  { tier: "ballistic", title: { en: "Move the heavy lift faster", is: "Hreyfa þungu lyftuna hraðar" }, body: { en: "Strong, slower to use it: lighter and fast", is: "Sterkir, hægari að nýta það: léttara og hratt" } },
  { tier: "max_strength", title: { en: "Lift heavier", is: "Lyfta þyngra" }, body: { en: "Already use their strength fast: more strength", is: "Nýta styrkinn þegar hratt: meiri styrkur" } },
  { tier: "concurrent", title: { en: "Unchanged", is: "Óbreytt" }, body: { en: "Middle third of the team", is: "Miðjuþriðjungur liðsins" } },
];
export const DSI_NO_READ: { title: Bi; body: Bi; heavierAnyway: Bi } = {
  title: { en: "No read yet", is: "Engin mæling enn" },
  body: { en: "No DSI change until both tests are in", is: "Engin DSI-breyting þar til bæði prófin eru komin" },
  heavierAnyway: { en: "Heavier anyway (pull per kg in the lowest third): ", is: "Samt þyngri (tog á kg í neðsta þriðjungi): " },
};

/** Layer 0 — the one-sentence verdict. */
export function dsiVerdict(o: DsiOverview, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  const total = o.players.length;
  return o.active
    ? T(
        `${o.squadN} of ${total} players have a read. Heavy lift today: ${o.effects.lighter} lighter and fast, ${o.effects.heavier} heavier, the rest unchanged.`,
        `${o.squadN} af ${total} leikmönnum eru með mælingu. Þunga lyftan í dag: ${o.effects.lighter} léttari og hröð, ${o.effects.heavier} þyngri, hinir óbreyttir.`,
      )
    : T(
        `Not enough tests yet: ${o.squadN} of the ${o.minSquad} players needed have both tests from the last 12 months, so every session is unchanged.`,
        `Ekki nógu mörg próf enn: ${o.squadN} af ${o.minSquad} leikmönnum sem þarf eru með bæði prófin síðustu 12 mánuði, svo allar æfingar eru óbreyttar.`,
      );
}

/** How sure the read is: enough tests for the thirds and how many players carry them. */
export function dsiConfidence(o: DsiOverview, lang: DsiLang): { level: string; line: string } {
  const { T, dm } = dsiFmt(lang, o.today);
  const total = o.players.length;
  return {
    level: !o.active ? T("Low", "Lág") : o.squadN >= 12 ? T("High", "Há") : T("Moderate", "Miðlungs"),
    line: T(
      `${o.squadN} of ${total} tested · latest strength test ${dm(o.latestImtpDate)} · thirds need ${o.minSquad}`,
      `${o.squadN} af ${total} prófaðir · nýjasta styrkpróf ${dm(o.latestImtpDate)} · þriðjungar þurfa ${o.minSquad}`,
    ),
  };
}

export const DSI_SCOPE_LINE: Bi = {
  en: "Changes only the heavy two-leg lift on heavy days. Same read as the daily session.",
  is: "Breytir aðeins þungu tveggja fóta lyftunni á þungum dögum. Sama lestur og æfing dagsins.",
};

/** What the session really does to the heavy lift (same order as the session: pull per kg first, then DSI, then the
 *  fast-RFD exception). */
export function dsiDoesWhat(p: DsiOverviewPlayer, o: DsiOverview, lang: DsiLang): string {
  const { T, nN } = dsiFmt(lang);
  if (p.heavyLift === "lighter") return T(`${Math.abs(o.shifts.ballistic)} points lighter, moved fast`, `${Math.abs(o.shifts.ballistic)} prósentustigum léttari, hreyfð hratt`);
  if (p.heavyLift === "heavier") return T(`${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%)`, `${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%)`);
  if (p.heavyLift === "heavier_strength_first") return T(`${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%): pull per kg in the team's lowest third is read first`, `${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%): tog á kg í neðsta þriðjungi liðsins er lesið fyrst`);
  if (p.heavyLift === "kept_fast_rfd") return T(`Unchanged: early force (RFD 0–0.1 s) ${nN(p.fastRfd?.rfd100 ?? null)} N/s is in the team's upper third — a very strong pull, not a slow one`, `Óbreytt: snemmkraftur (RFD 0–0,1 s) ${nN(p.fastRfd?.rfd100 ?? null)} N/s er í efsta þriðjungi liðsins — mjög sterkt tog, ekki hægt`);
  return T("Unchanged", "Óbreytt");
}

/** A third's edge as printed next to one player: 2 decimals, or 3 when 2 would look the same as the player's ratio
 *  (0.81 "over 0.81" reads as a contradiction; 0.812 over 0.808 does not). */
export function dsiEdge(p: DsiOverviewPlayer, o: DsiOverview, which: "lower" | "upper", lang: DsiLang): string {
  const { n2, n3 } = dsiFmt(lang);
  const edge = o.cutoffs?.[which] ?? null;
  const fine = o.cutoffsFine?.[which] ?? null;
  return edge != null && fine != null && p.ratio != null && n2(edge) === n2(p.ratio) ? n3(fine) : n2(edge);
}
/** The player's ratio as printed beside an edge: 3 decimals when it ties with either edge at 2. */
export function dsiRatioBesideEdges(p: DsiOverviewPlayer, o: DsiOverview, lang: DsiLang): string {
  const { n2, n3 } = dsiFmt(lang);
  const tie = p.ratio != null && o.cutoffs != null && (n2(o.cutoffs.lower) === n2(p.ratio) || n2(o.cutoffs.upper) === n2(p.ratio));
  return tie && p.ratioFine != null ? n3(p.ratioFine) : n2(p.ratio);
}

/** Counterfactual: the ratio at which this player's heavy lift would be left unchanged (outer thirds only). */
export function dsiCounterfactual(p: DsiOverviewPlayer, o: DsiOverview, lang: DsiLang): string | null {
  const { T } = dsiFmt(lang);
  if (p.middleFrom == null || p.heavyLift === "kept_fast_rfd" || p.heavyLift === "heavier_strength_first") return null;
  const at = dsiEdge(p, o, p.tier === "ballistic" ? "lower" : "upper", lang);
  return p.tier === "ballistic"
    ? T(`At ${at} or above → unchanged`, `Við ${at} eða hærra → óbreytt`)
    : T(`At ${at} or below → unchanged`, `Við ${at} eða lægra → óbreytt`);
}

/** Players in this DSI third whose heavy lift does something else today (strength first / fast RFD). */
export function dsiExceptions(o: DsiOverview, t: DsiSessionTier): DsiOverviewPlayer[] {
  return o.players.filter((p) => p.tier === t && (p.heavyLift === "kept_fast_rfd" || (p.heavyLift === "heavier_strength_first" && t !== "max_strength")));
}

export function dsiExceptionWord(p: DsiOverviewPlayer, o: DsiOverview, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  return p.heavyLift === "kept_fast_rfd"
    ? T("unchanged — fast early force", "óbreytt — hraður snemmkraftur")
    : T(`${o.shifts.maxStrength} points heavier — strength first`, `${o.shifts.maxStrength} prósentustigum þyngri — styrkur fyrst`);
}

/** "How it is worked out": the two method paragraphs. */
export function dsiMethodText(o: DsiOverview, lang: DsiLang): [string, string] {
  const { T, n2 } = dsiFmt(lang);
  return [
    T(
      `DSI = jump (CMJ) peak force ÷ mid-thigh pull (IMTP) peak force, each the mean of the latest test's trials. A pull under 70 % of the best pull of the same test is a failed trial (false start, slipped grip) and is left out of every pull value — MicroPulse's rule; Comfort 2019 asks testers to repeat pulls until they are within 250 N of each other. Only players with both tests from the last ${o.maxTestAgeDays} days count, and the team needs at least ${o.minSquad} of them. The team is split in thirds at ${n2(o.cutoffs?.lower)} and ${n2(o.cutoffs?.upper)}.`,
      `DSI = hámarkskraftur í stökki (CMJ) ÷ hámarkskraftur í togi á miðju læri (IMTP), hvort um sig meðaltal tilrauna í nýjasta prófi. Tog undir 70 % af besta togi sama prófs er misheppnuð tilraun (þjófstart, grip rann) og er sleppt úr öllum togtölum — regla MicroPulse; Comfort 2019 biður prófara að endurtaka tog þar til þau eru innan 250 N hvert frá öðru. Aðeins leikmenn með bæði próf frá síðustu ${o.maxTestAgeDays} dögum teljast með og liðið þarf a.m.k. ${o.minSquad}. Liðinu er skipt í þriðjunga við ${n2(o.cutoffs?.lower)} og ${n2(o.cutoffs?.upper)}.`,
    ),
    T(
      `On a heavy day only, and only the heavy two-leg lift: lower third ${Math.abs(o.shifts.ballistic)} points lighter with "move the bar fast"; upper third ${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%), only when a set is 4 reps or fewer. Two exceptions, read before the third: pull per kg in the team's lowest third → ${o.shifts.maxStrength} points heavier whatever the DSI (strength first); lower third but early force (RFD 0–0.1 s, mean of the two best tries) in the team's upper third → unchanged (the low ratio comes from a very strong pull). Never a goal-plan lift, never close to a match, never a light or technique day. Sets, reps, readiness and every safety rule stay as they were.`,
      `Aðeins á þungum degi og aðeins þunga tveggja fóta lyftan: neðsti þriðjungur ${Math.abs(o.shifts.ballistic)} prósentustigum léttari með „hreyfðu stöngina hratt“; efsti þriðjungur ${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%), aðeins þegar sett er 4 endurtekningar eða færri. Tvær undantekningar, lesnar á undan þriðjungnum: tog á kg í neðsta þriðjungi liðsins → ${o.shifts.maxStrength} prósentustigum þyngri óháð DSI (styrkur fyrst); neðsti þriðjungur en snemmkraftur (RFD 0–0,1 s, meðaltal tveggja bestu tilrauna) í efsta þriðjungi liðsins → óbreytt (lága hlutfallið kemur af mjög sterku togi). Aldrei lyfta úr markmiðsplani, aldrei nálægt leik, aldrei léttur dagur eða tæknidagur. Sett, endurtekningar, dagsform og allar öryggisreglur haldast óbreytt.`,
    ),
  ];
}

// ─── "Why" for one player ────────────────────────────────────────────────────────────────────────────────────────

export type DsiPlayerWhy = {
  /** Jump peak force as a share of pull peak force (the ratio × 100, rounded) — the plain-words DSI. */
  sharePct: number;
  /** One sentence: what the ratio says in plain words. */
  headline: string;
  /** Where the player sits in the team, what that means, what the heavy lift does, what would change it. */
  lines: string[];
  /** The two tests behind the number (date, trials, force). */
  tests: string[];
  confidence: { level: "high" | "moderate"; text: string };
};

/** The plain "why" behind one read player's third. Null for players without a read. */
export function dsiPlayerWhy(p: DsiOverviewPlayer, o: DsiOverview, lang: DsiLang): DsiPlayerWhy | null {
  if (!p.tier || p.ratio == null || !o.cutoffs) return null;
  const { T, n2, nN, dm } = dsiFmt(lang, o.today);
  const sharePct = Math.round(p.ratio * 100);
  const lo = dsiEdge(p, o, "lower", lang), hi = dsiEdge(p, o, "upper", lang);
  const mine = dsiRatioBesideEdges(p, o, lang);
  const yours = mine !== n2(p.ratio) ? T(` Ratio: ${mine}.`, ` Hlutfall: ${mine}.`) : "";

  const place = p.tier === "ballistic"
    ? T(`Lower third of the team (under ${lo}): strong, slower to use it.`, `Neðsti þriðjungur liðsins (undir ${lo}): sterkur, hægari að nýta það.`)
    : p.tier === "max_strength"
      ? T(`Upper third of the team (over ${hi}): already uses the strength fast.`, `Efsti þriðjungur liðsins (yfir ${hi}): nýtir styrkinn þegar hratt.`)
      : T(`Middle third of the team (${lo}–${hi}): jump and strength in step.`, `Miðjuþriðjungur liðsins (${lo}–${hi}): stökk og styrkur í takt.`);
  const lift = T(`Heavy lift: ${dsiDoesWhat(p, o, "EN")}.`, `Þunga lyftan: ${dsiDoesWhat(p, o, "IS")}.`);
  const cf = dsiCounterfactual(p, o, lang);
  const change = cf
    ? `${cf}.`
    : p.tier === "concurrent" && p.heavyLift === "unchanged"
      ? T(`Under ${lo} → lighter and fast; over ${hi} → heavier.`, `Undir ${lo} → léttari og hröð; yfir ${hi} → þyngri.`)
      : null;

  const trials = (n: number | null) => (n ? T(` · ${n} trials`, ` · ${n} tilraunir`) : "");
  const tests = [
    T(`Jump (CMJ): ${nN(p.cmjPeakForceN)} N on ${dm(p.cmjTestDate)}${trials(p.cmjTrials)}`, `Stökk (CMJ): ${nN(p.cmjPeakForceN)} N, ${dm(p.cmjTestDate)}${trials(p.cmjTrials)}`),
    T(`Pull (IMTP): ${nN(p.imtpPeakForceN)} N on ${dm(p.imtpTestDate)}${trials(p.imtpTrials)}`, `Tog (IMTP): ${nN(p.imtpPeakForceN)} N, ${dm(p.imtpTestDate)}${trials(p.imtpTrials)}`)
      + (p.imtpTrialsLeftOut > 0 ? T(` · ${p.imtpTrialsLeftOut} failed pull left out`, ` · ${p.imtpTrialsLeftOut} misheppnuðu togi sleppt`) : ""),
  ];
  // Same trial rule as deriveDsi: three valid trials in both tests → high.
  const high = (p.cmjTrials ?? 0) >= 3 && (p.imtpTrials ?? 0) >= 3;

  return {
    sharePct,
    headline: T(`Force in the jump is ${sharePct}% of the force in the pull.`, `Kraftur í stökkinu er ${sharePct}% af kraftinum í toginu.`),
    lines: [place + yours, lift, ...(change ? [change] : [])],
    tests,
    confidence: {
      level: high ? "high" : "moderate",
      text: high
        ? T("High: both tests have 3 or more trials.", "Há: bæði prófin eru með 3 tilraunir eða fleiri.")
        : T("Moderate: a test has fewer than 3 trials.", "Miðlungs: próf er með færri en 3 tilraunir."),
    },
  };
}

// ─── Facts for the AI explanation ─────────────────────────────────────────────────────────────────────────────────

const THIRD: Record<DsiSessionTier, string> = { ballistic: "lower third", concurrent: "middle third", max_strength: "upper third" };
const EFFECT: Record<DsiOverviewPlayer["heavyLift"], string> = {
  lighter: "heavy lift lighter and moved fast",
  heavier: "heavy lift heavier",
  heavier_strength_first: "heavy lift heavier because pull per kg is in the team's lowest third (read before DSI)",
  kept_fast_rfd: "heavy lift unchanged although in the lower third, because early force is in the team's upper third (a very strong pull)",
  unchanged: "heavy lift unchanged",
};
const MISSING_WHY: Record<Exclude<DsiPlayerStatus, "read">, string> = {
  no_tests: "no jump or strength test",
  no_imtp: "no strength (pull) test",
  no_cmj: "jump test without peak force",
  old_test: "a test is older than 12 months",
};

export type DsiAiFacts = {
  date: string;
  ruleActive: boolean;
  playersOnTeam: number;
  playersWithBothTests: number;
  playersNeededForThirds: number;
  testsCountWhenUnderMonths: number;
  thirds: { lowerEdge: number; upperEdge: number } | null;
  heavyDayChange: { lowerThirdPointsLighter: number; upperThirdPointsHeavier: number; upperThirdTopPercent: number; upperThirdOnlySetsOfRepsOrFewer: number };
  playersPerThird: { lower: number; middle: number; upper: number; noRead: number };
  heavyLiftToday: { lighter: number; heavier: number; unchangedWithARead: number; unchangedNoRead: number };
  latestStrengthTest: string | null;
  players: Array<{ name: string; ratio: number; jumpPercentOfPull: number; third: string; today: string; jumpTest: string | null; strengthTest: string | null }>;
  noRead: Array<{ name: string; why: string }>;
};


/** The only numbers the AI sees: the rule's counts, edges and shifts, and each player's ratio, third and effect.
 *  No forces, no body weight, no readiness, no injuries. */
export function dsiAiFacts(o: DsiOverview): DsiAiFacts {
  const names = dsiShortNames(o.players);
  return {
    date: o.today,
    ruleActive: o.active,
    playersOnTeam: o.players.length,
    playersWithBothTests: o.squadN,
    playersNeededForThirds: o.minSquad,
    testsCountWhenUnderMonths: 12,
    thirds: o.cutoffs ? { lowerEdge: o.cutoffs.lower, upperEdge: o.cutoffs.upper } : null,
    heavyDayChange: { lowerThirdPointsLighter: Math.abs(o.shifts.ballistic), upperThirdPointsHeavier: o.shifts.maxStrength, upperThirdTopPercent: o.shifts.maxStrengthTop, upperThirdOnlySetsOfRepsOrFewer: 4 },
    playersPerThird: { lower: o.counts.ballistic, middle: o.counts.concurrent, upper: o.counts.max_strength, noRead: o.counts.missing },
    heavyLiftToday: {
      lighter: o.effects.lighter,
      heavier: o.effects.heavier,
      unchangedWithARead: o.players.filter((p) => p.tier && (p.heavyLift === "unchanged" || p.heavyLift === "kept_fast_rfd")).length,
      unchangedNoRead: o.players.filter((p) => !p.tier && p.heavyLift !== "heavier_strength_first").length,
    },
    latestStrengthTest: o.latestImtpDate,
    players: o.players.filter((p) => p.tier && p.ratio != null).map((p) => ({
      name: names.get(p.playerId)!,
      ratio: p.ratio!,
      jumpPercentOfPull: Math.round(p.ratio! * 100),
      third: THIRD[p.tier!],
      today: EFFECT[p.heavyLift],
      jumpTest: p.cmjTestDate,
      strengthTest: p.imtpTestDate,
    })),
    noRead: o.players.filter((p) => !p.tier).map((p) => ({
      name: names.get(p.playerId)!,
      why: p.status === "read" ? "the team does not have enough tests for thirds yet" : MISSING_WHY[p.status],
    })),
  };
}

/** Numbers in a text, normalised (decimal comma → point, thousands separators dropped). */
function numbersIn(text: string): number[] {
  const joined = text.replace(/(?<![\d.,])([1-9]\d{0,2})[.\s  ](\d{3})(?![\d.,]\d)/g, "$1$2");
  return (joined.match(/\d+(?:[.,]\d+)?/g) ?? []).map((s) => Number(s.replace(",", ".")));
}

/** Guard on the AI text: every number in it must be one of the facts' numbers (or 1–3, for words like "two
 *  exceptions"). A number the rule never produced means the model made it up. */
export function dsiAiNumbersOk(text: string, facts: DsiAiFacts): boolean {
  const allowed = new Set<number>([1, 2, 3, ...numbersIn(JSON.stringify(facts))]);
  return numbersIn(text).every((n) => allowed.has(n));
}
