/**
 * "System suggestions" on /coach/goal-requests (2026-12-07): which 8-week goal the jump and pull tests point each player
 * to, explained in full for the coach. Pure and client-safe. Fixed text, not AI.
 *
 * It only DESCRIBES what the rules already decided: the suggestion itself is `suggestGoalFromDsi`
 * (strengthProgramming/goalSuggestion.ts, the same one the player sees on My goal), and the numbers are the DSI page's
 * overview (dsiOverview.ts). Nothing here picks a goal, and nothing is sent until the coach starts a plan.
 *
 * Layered read per player: (0) the suggested goal in one line → (1) what decided it, the reason the player sees, and the
 * numbers against the team → (2) what the goal trains (QUALITY_WHY, with citations), confidence, the tests, and what
 * the research does not show.
 */

import type { DsiOverview, DsiOverviewPlayer, DsiPlayerStatus } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import { DSI_MISSING, dsiDoesWhat, dsiFmt, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";
import { QUALITY_LABEL } from "./common";
import { QUALITY_WHY, refShort } from "./qualityWhy";
import type { Bi, GoalQuality } from "./types";

/** The suggestion as the API sends it (the rule's own object; newer rule versions may add fields). */
export type SuggestionWire = {
  goal: GoalQuality;
  reasonEN: string;
  reasonIS: string;
  cmjDate: string | null;
  imtpDate: string;
  basis?: "imtp" | "dsi" | "profile" | string;
  borderline?: boolean;
  tested: number;
  confidence: "high" | "moderate";
  source: string;
};

export type OpenGoalWire = { id: string; quality: GoalQuality; status: string };

export type SuggestionGroupKey = GoalQuality | "none" | "missing";

export type SuggestionRow = {
  player: DsiOverviewPlayer;
  suggestion: SuggestionWire | null;
  openGoal: OpenGoalWire | null;
  group: SuggestionGroupKey;
};

export type SuggestionGroup = { key: SuggestionGroupKey; title: string; what: string; rows: SuggestionRow[] };

export type WhyItem = { text: string; refs: string };

export type SuggestionDetail = {
  /** One line, first and boldest. */
  headline: string;
  /** What decided it, in plain words ("The pull test (per kg) decided it"). Null when there is no suggestion. */
  decidedBy: string | null;
  /** The rule's reason, word for word as the player sees it on My goal. */
  playerSees: string | null;
  /** 2–4 plain facts: the player's numbers against the team. */
  facts: string[];
  /** Borderline: one more test can flip it. */
  borderline: string | null;
  /** Already has an open goal (the plan panel then shows it instead of a send form). */
  openGoal: string | null;
  /** What the team session already does with the heavy lift (a separate, daily rule). */
  teamSession: string | null;
  /** What to do when there is no suggestion yet. */
  nextStep: string | null;
  confidence: string | null;
  tests: string[];
  /** Behind a toggle: why the goal matters and what improves it, with citations; what the research does not show. */
  why: { title: string; matters: WhyItem; improvesTitle: string; improves: WhyItem[]; limit: WhyItem | null } | null;
  source: string | null;
};

const ORDER: SuggestionGroupKey[] = ["explosive", "max_strength", "acceleration", "strength_power", "jump", "top_speed", "braking", "none", "missing"];

/** What each group means for the coach, one line. */
const GROUP_WHAT: Record<SuggestionGroupKey, Bi> = {
  explosive: { en: "Strong for how explosive they are: fast force is the next gain.", is: "Sterkir miðað við sprengikraft: hraður kraftur er næsti ávinningur." },
  max_strength: { en: "Already use their strength fast, or their pull is low for their weight: more strength is the next gain.", is: "Nýta styrkinn hratt nú þegar, eða togið er lágt miðað við þyngd: meiri styrkur er næsti ávinningur." },
  acceleration: { en: "Already strong and explosive: turning it into speed is the next gain.", is: "Nú þegar sterkir og sprengikraftsmiklir: að breyta því í hraða er næsti ávinningur." },
  strength_power: { en: "Strength and power together.", is: "Styrkur og sprengikraftur saman." },
  jump: { en: "The jump is the gap.", is: "Stökkið er bilið." },
  top_speed: { en: "Top speed is the gap.", is: "Hámarkshraði er bilið." },
  braking: { en: "Braking is the gap.", is: "Bremsun er bilið." },
  none: { en: "Tested, but no clear gap: jump and strength are in step. The player can pick any goal.", is: "Prófaðir, en ekkert skýrt bil: stökk og styrkur í takt. Leikmaðurinn getur valið hvaða markmið sem er." },
  missing: { en: "No suggestion until the missing test is done.", is: "Engin tillaga fyrr en prófið sem vantar er tekið." },
};

const NEXT_STEP: Record<Exclude<DsiPlayerStatus, "read">, Bi> = {
  no_tests: { en: "Do a jump test (CMJ) and a strength test (mid-thigh pull, IMTP).", is: "Taka stökkpróf (CMJ) og styrkpróf (tog frá miðju læri, IMTP)." },
  no_imtp: { en: "Do a strength test (mid-thigh pull, IMTP). The pull alone can already give a suggestion.", is: "Taka styrkpróf (tog frá miðju læri, IMTP). Togið eitt getur þegar gefið tillögu." },
  no_cmj: { en: "Do a jump test (CMJ) that records peak force.", is: "Taka stökkpróf (CMJ) sem mælir hámarkskraft." },
  old_test: { en: "Retest: a test older than 12 months does not count.", is: "Prófa aftur: próf eldra en 12 mánaða telst ekki með." },
};

const goalLabel = (q: GoalQuality, lang: DsiLang) => (lang === "IS" ? QUALITY_LABEL[q].is : QUALITY_LABEL[q].en);

/** "2 Dec" this year, "2 Dec 2025" another year — a test date must never look newer than it is. */
export function testDate(iso: string | null, todayIso: string, lang: DsiLang): string {
  if (!iso) return "–";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  const IS_MONTH = ["jan", "feb", "mar", "apr", "maí", "jún", "júl", "ágú", "sep", "okt", "nóv", "des"];
  const EN_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = lang === "IS" ? `${d.getUTCDate()}. ${IS_MONTH[d.getUTCMonth()]}` : `${d.getUTCDate()} ${EN_MONTH[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === Number(todayIso.slice(0, 4)) ? day : `${day} ${d.getUTCFullYear()}`;
}

/** Every player on the roster in one group: the suggested goal, tested with no suggestion, or a test missing. */
export function suggestionRows(o: DsiOverview, suggestions: Record<string, SuggestionWire>, openGoals: Record<string, OpenGoalWire>): SuggestionRow[] {
  return o.players.map((p) => {
    const s = suggestions[p.playerId] ?? null;
    const group: SuggestionGroupKey = s ? s.goal : p.status === "read" ? "none" : "missing";
    return { player: p, suggestion: s, openGoal: openGoals[p.playerId] ?? null, group };
  });
}

export function suggestionGroups(rows: SuggestionRow[], lang: DsiLang): SuggestionGroup[] {
  const L = (b: Bi) => (lang === "IS" ? b.is : b.en);
  const T = (en: string, is: string) => (lang === "IS" ? is : en);
  const out: SuggestionGroup[] = [];
  for (const key of ORDER) {
    const rs = rows.filter((r) => r.group === key);
    if (!rs.length) continue;
    // Within a group: lowest DSI first (the DSI page's order), players without a ratio last, then by name.
    rs.sort((a, b) => (a.player.ratio ?? 9) - (b.player.ratio ?? 9) || a.player.name.localeCompare(b.player.name));
    const title = key === "none" ? T("No clear gap", "Ekkert skýrt bil")
      : key === "missing" ? T("A test is missing", "Próf vantar")
      : `${goalLabel(key, lang)} ${T("(8-week goal)", "(8 vikna markmið)")}`;
    out.push({ key, title, what: L(GROUP_WHAT[key]), rows: rs });
  }
  return out;
}

/** The team in one sentence, plus the scope line (nothing is sent; rules, not AI). */
export function suggestionVerdict(rows: SuggestionRow[], lang: DsiLang): { headline: string; scope: string } {
  const { T, nN } = dsiFmt(lang);
  const n = rows.length;
  const withS = rows.filter((r) => r.suggestion);
  const byGoal = new Map<GoalQuality, number>();
  for (const r of withS) byGoal.set(r.suggestion!.goal, (byGoal.get(r.suggestion!.goal) ?? 0) + 1);
  const parts = [...byGoal.entries()]
    .sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
    .map(([q, c]) => `${c} ${goalLabel(q, lang).toLowerCase()}`);
  const none = rows.filter((r) => r.group === "none").length;
  const missing = rows.filter((r) => r.group === "missing").length;
  const rest = [
    none ? T(`${none} with no clear gap`, `${none} án skýrs bils`) : "",
    missing ? T(`${missing} need a test first`, `${missing} þurfa próf fyrst`) : "",
  ].filter(Boolean).join(T(", ", ", "));
  const headline = withS.length
    ? T(`${withS.length} of ${n} players have a suggested 8-week goal: ${parts.join(", ")}.${rest ? ` ${cap(rest)}.` : ""}`,
      `${withS.length} af ${n} leikmönnum eru með tillögu að 8 vikna markmiði: ${parts.join(", ")}.${rest ? ` ${cap(rest)}.` : ""}`)
    : T(`No suggestions yet for the ${nN(n)} players.${rest ? ` ${cap(rest)}.` : ""}`, `Engar tillögur enn fyrir ${nN(n)} leikmenn.${rest ? ` ${cap(rest)}.` : ""}`);
  const scope = T(
    "A suggestion, not a plan: nothing reaches a player until you start it. The player sees the same suggestion on My goal and can pick another goal.",
    "Tillaga, ekki plan: ekkert fer til leikmanns fyrr en þú byrjar það. Leikmaðurinn sér sömu tillögu undir Markmiðið mitt og getur valið annað markmið.",
  );
  return { headline, scope };
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** One player, explained in full. */
export function suggestionDetail(row: SuggestionRow, o: DsiOverview, lang: DsiLang): SuggestionDetail {
  const { player: p, suggestion: s, openGoal } = row;
  const { T, L, n2, n1, nN } = dsiFmt(lang);
  const date = (iso: string | null) => testDate(iso, o.today, lang);

  // The numbers against the team: the same three reads the rules use.
  const facts: string[] = [];
  if (p.ratio != null && p.cmjPeakForceN != null && p.imtpPeakForceN != null) {
    const pct = Math.round((p.cmjPeakForceN / p.imtpPeakForceN) * 100);
    const place = !o.cutoffs || p.status !== "read" ? null
      : p.tier === "ballistic" ? T(`lower third of the team (under ${n2(o.cutoffs.lower)})`, `neðsti þriðjungur liðsins (undir ${n2(o.cutoffs.lower)})`)
      : p.tier === "max_strength" ? T(`upper third of the team (over ${n2(o.cutoffs.upper)})`, `efsti þriðjungur liðsins (yfir ${n2(o.cutoffs.upper)})`)
      : T(`middle third of the team (${n2(o.cutoffs.lower)}–${n2(o.cutoffs.upper)})`, `miðjuþriðjungur liðsins (${n2(o.cutoffs.lower)}–${n2(o.cutoffs.upper)})`);
    facts.push(T(
      `Jump ÷ pull (DSI) ${n2(p.ratio)}: force in the jump is ${pct}% of the force in the pull${place ? `, ${place}` : " (not counted: a test is too old)"}.`,
      `Stökk ÷ tog (DSI) ${n2(p.ratio)}: kraftur í stökkinu er ${pct}% af kraftinum í toginu${place ? `, ${place}` : " (telst ekki: próf of gamalt)"}.`,
    ));
  }
  if (p.imtpRelNkg != null) {
    const cut = o.relCut;
    facts.push(cut
      ? T(`Pull per kg of body weight ${n1(p.imtpRelNkg)} N/kg: ${p.imtpRelNkg < cut.lower ? "in" : "above"} the team's lower third (under ${n1(cut.lower)} N/kg, ${cut.n} tested).`,
        `Tog á hvert kg líkamsþyngdar ${n1(p.imtpRelNkg)} N/kg: ${p.imtpRelNkg < cut.lower ? "í" : "yfir"} neðsta þriðjungi liðsins (undir ${n1(cut.lower)} N/kg, ${cut.n} prófaðir).`)
      : T(`Pull per kg of body weight ${n1(p.imtpRelNkg)} N/kg (fewer than 4 team-mates tested: no team comparison).`,
        `Tog á hvert kg líkamsþyngdar ${n1(p.imtpRelNkg)} N/kg (færri en 4 prófaðir: enginn samanburður við liðið).`));
  }
  if (p.imtpRfd100Ns != null) {
    const up = o.rfdUpper;
    facts.push(up != null
      ? T(`Early force (first 0.1 s of the pull) ${nN(p.imtpRfd100Ns)} N/s: ${p.imtpRfd100Ns > up ? "in" : "not in"} the team's upper third (over ${nN(up)} N/s).`,
        `Snemmkraftur (fyrstu 0,1 sek togsins) ${nN(p.imtpRfd100Ns)} N/s: ${p.imtpRfd100Ns > up ? "í" : "ekki í"} efsta þriðjungi liðsins (yfir ${nN(up)} N/s).`)
      : T(`Early force (first 0.1 s of the pull) ${nN(p.imtpRfd100Ns)} N/s.`, `Snemmkraftur (fyrstu 0,1 sek togsins) ${nN(p.imtpRfd100Ns)} N/s.`));
  }

  const tests: string[] = [];
  if (p.cmjTestDate || p.cmjPeakForceN != null) {
    tests.push(T(`Jump test (CMJ): ${p.cmjPeakForceN != null ? `${nN(p.cmjPeakForceN)} N peak force` : "no peak force"} on ${date(p.cmjTestDate)}${p.cmjTrials ? ` · ${p.cmjTrials} tries` : ""}`,
      `Stökkpróf (CMJ): ${p.cmjPeakForceN != null ? `${nN(p.cmjPeakForceN)} N hámarkskraftur` : "enginn hámarkskraftur"} ${date(p.cmjTestDate)}${p.cmjTrials ? ` · ${p.cmjTrials} tilraunir` : ""}`));
  }
  if (p.imtpTestDate || p.imtpPeakForceN != null) {
    tests.push(T(`Strength test (mid-thigh pull, IMTP): ${p.imtpPeakForceN != null ? `${nN(p.imtpPeakForceN)} N peak force` : "–"} on ${date(p.imtpTestDate)}${p.imtpTrials ? ` · ${p.imtpTrials} tries` : ""}${p.imtpTrialsLeftOut ? ` · ${p.imtpTrialsLeftOut} failed pull left out` : ""}`,
      `Styrkpróf (tog frá miðju læri, IMTP): ${p.imtpPeakForceN != null ? `${nN(p.imtpPeakForceN)} N hámarkskraftur` : "–"} ${date(p.imtpTestDate)}${p.imtpTrials ? ` · ${p.imtpTrials} tilraunir` : ""}${p.imtpTrialsLeftOut ? ` · ${p.imtpTrialsLeftOut} misheppnuðu togi sleppt` : ""}`));
  }

  const open = openGoal
    ? T(`Already has an open goal: ${goalLabel(openGoal.quality, lang)}. One goal at a time — it is shown below instead of a send form.`,
      `Er nú þegar með opið markmið: ${goalLabel(openGoal.quality, lang)}. Eitt markmið í einu — það er sýnt hér fyrir neðan í stað sendingar.`)
    : null;
  const teamSession = p.status === "read" && p.tier
    ? T(`Meanwhile in the team session (a separate daily rule): heavy lift ${lower1(dsiDoesWhat(p, o, lang))}. The 8-week goal is an add-on and does not change that.`,
      `Á meðan í liðsæfingunni (sérstök dagleg regla): þunga lyftan ${lower1(dsiDoesWhat(p, o, lang))}. 8 vikna markmiðið er viðbót og breytir því ekki.`)
    : null;

  if (!s) {
    const missing = p.status !== "read";
    const headline = missing
      ? T(`No suggestion yet: ${lower1(L(DSI_MISSING[p.status as Exclude<DsiPlayerStatus, "read">]))}.`, `Engin tillaga enn: ${lower1(L(DSI_MISSING[p.status as Exclude<DsiPlayerStatus, "read">]))}.`)
      : T("No suggestion: no clear gap between jump and strength.", "Engin tillaga: ekkert skýrt bil milli stökks og styrks.");
    return {
      headline, decidedBy: null, playerSees: null, facts, borderline: null, openGoal: open, teamSession,
      nextStep: missing ? L(NEXT_STEP[p.status as Exclude<DsiPlayerStatus, "read">])
        : T("Nothing to fix from these tests: the player can pick any goal on My goal, and you can still start one below.",
          "Ekkert að laga út frá þessum prófum: leikmaðurinn getur valið hvaða markmið sem er undir Markmiðið mitt, og þú getur samt byrjað eitt hér fyrir neðan."),
      confidence: null, tests, why: null, source: null,
    };
  }

  const decidedBy = s.basis === "imtp"
    ? T("Decided by the strength test: the pull per kg of body weight is read first, before the jump ÷ pull ratio.",
      "Styrkprófið réð: tog á kg líkamsþyngdar er lesið fyrst, á undan hlutfallinu stökk ÷ tog.")
    : s.basis === "profile"
      ? T("Decided by the strength × speed profile: how strong the pull is and how fast the force comes, against the team.",
        "Styrkur × hraði réð: hversu sterkt togið er og hversu hratt krafturinn kemur, borið saman við liðið.")
      : T("Decided by the jump ÷ pull ratio (DSI), read against the team in thirds.",
        "Hlutfallið stökk ÷ tog (DSI) réð, borið saman við liðið í þriðjungum.");
  const w = QUALITY_WHY[s.goal];
  const titles = whyTitlesFor(s.goal, lang);
  const item = (x: { text: Bi; refs: string[] }): WhyItem => ({ text: L(x.text), refs: refShort(x.refs) });
  return {
    headline: T(`Suggested: ${goalLabel(s.goal, lang)} (8 weeks).`, `Tillaga: ${goalLabel(s.goal, lang)} (8 vikur).`),
    decidedBy,
    playerSees: lang === "IS" ? s.reasonIS : s.reasonEN,
    facts,
    borderline: s.borderline
      ? T("Borderline: the player sits close to a team line, so one more test can change the suggestion.",
        "Tæpt: leikmaðurinn er nálægt línu liðsins, svo eitt próf í viðbót getur breytt tillögunni.")
      : null,
    openGoal: open,
    teamSession,
    nextStep: null,
    confidence: s.confidence === "high"
      ? T(`Confidence: high — 3 or more good tries in the tests behind it; ${s.tested} team-mates tested.`, `Vissa: há — 3 eða fleiri góðar tilraunir í prófunum að baki; ${s.tested} prófaðir í liðinu.`)
      : T(`Confidence: moderate — few tries in a test, treat it as provisional; ${s.tested} team-mates tested.`, `Vissa: miðlungs — fáar tilraunir í prófi, taktu henni með fyrirvara; ${s.tested} prófaðir í liðinu.`),
    tests,
    why: { title: titles.matters, matters: item(w.matters), improvesTitle: titles.improves, improves: w.improves.map(item), limit: w.limit ? item(w.limit) : null },
    source: s.source,
  };
}

const lower1 = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

function whyTitlesFor(q: GoalQuality, lang: DsiLang): { matters: string; improves: string } {
  const en = QUALITY_LABEL[q].en.toLowerCase();
  const is = QUALITY_LABEL[q].is.toLowerCase();
  return lang === "IS"
    ? { matters: `Af hverju skiptir þetta máli (${is})`, improves: "Hvað bætir þetta" }
    : { matters: `Why ${en} matters`, improves: `What improves ${en}` };
}

/** How the system picks a goal — the method behind every row, in order. */
export function suggestionMethod(o: DsiOverview, lang: DsiLang): string[] {
  const { T, n2, n1 } = dsiFmt(lang);
  return [
    T(`1. The strength test first: a mid-thigh pull per kg of body weight in the team's lower third${o.relCut ? ` (under ${n1(o.relCut.lower)} N/kg)` : ""} suggests Maximal strength, whatever the jump says. Suchomel 2020 advises reading the ratio together with the strength test: a weak pull is the gap.`,
      `1. Styrkprófið fyrst: tog á kg líkamsþyngdar í neðsta þriðjungi liðsins${o.relCut ? ` (undir ${n1(o.relCut.lower)} N/kg)` : ""} bendir á Hámarksstyrk, óháð stökkinu. Suchomel 2020 ráðleggur að lesa hlutfallið með styrkprófinu: veikt tog er bilið.`),
    T(`2. Then the jump ÷ pull ratio (DSI = jump peak force ÷ pull peak force, Suchomel 2016), in thirds of the team${o.cutoffs ? ` (${n2(o.cutoffs.lower)} and ${n2(o.cutoffs.upper)})` : ""}: lower third → Explosive power (strong, slower to use it), upper third → Maximal strength (already uses it fast).`,
      `2. Svo hlutfallið stökk ÷ tog (DSI = hámarkskraftur í stökki ÷ hámarkskraftur í togi, Suchomel 2016), í þriðjungum liðsins${o.cutoffs ? ` (${n2(o.cutoffs.lower)} og ${n2(o.cutoffs.upper)})` : ""}: neðsti þriðjungur → Sprengikraftur (sterkur, hægari að nýta það), efsti þriðjungur → Hámarksstyrkur (nýtir hann hratt nú þegar).`),
    T("3. Exceptions and the middle third: each player's own reason says which applied. No clear gap → no suggestion.",
      "3. Undantekningar og miðjuþriðjungurinn: ástæða hvers leikmanns segir hvað átti við. Ekkert skýrt bil → engin tillaga."),
    T(`Only tests from the last 12 months count, and the team needs at least ${o.minSquad} tested players. A suggestion is "borderline" when one more test could flip it.`,
      `Aðeins próf frá síðustu 12 mánuðum teljast og liðið þarf a.m.k. ${o.minSquad} prófaða leikmenn. Tillaga er „tæp“ þegar eitt próf í viðbót gæti snúið henni.`),
    T("What the research does not show: the textbook DSI cut-offs (0.6 / 0.8) were not tested in training, and splitting the team into thirds is MicroPulse's rule, not a study's. The plan itself is built from the player's own data when you start it.",
      "Það sem rannsóknir sýna ekki: kennslubókarmörk DSI (0,6 / 0,8) voru ekki prófuð í þjálfun, og skipting liðsins í þriðjunga er regla MicroPulse, ekki rannsóknar. Planið sjálft er byggt á gögnum leikmannsins þegar þú byrjar það."),
  ];
}
