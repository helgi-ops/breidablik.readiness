/**
 * Development levers — rule-based "what to do to improve this weakness".
 *
 * Pure, IO-free. The manifesto rule holds: RULES decide (which qualities are weak,
 * which lever applies), the AI only phrases. Each lever is a plain-language coaching/
 * S&C action with a short rationale and, where clean, a citation. PERFORMANCE ONLY —
 * these are training/coaching levers, never medical or injury advice; the asymmetry
 * lever explicitly hands the medical read back to the RTP module.
 *
 * Levers are attached to a player's actual weaknesses (verdict==="weakness") by
 * `leversForProfile`, so a coach sees a remedy next to every flagged gap — overridable,
 * cited, never a black box.
 */

import type { QualityId, AthleteProfile } from "./athleteProfile";
import type { PlayerAnalysis, Category } from "./index";
import { FLYING_RUN_PHRASE, FLYING_SPRINT_DOSE } from "@/lib/micropulse/speedMethods/flyingDose";

export type Lever = { en: string; is: string; cite?: string };

/** One S&C lever per athlete quality — the training that generally raises it. */
export const ATHLETE_LEVERS: Record<QualityId, Lever> = {
  speed: {
    en: `Expose him to true top-speed running — flying sprints (${FLYING_RUN_PHRASE.en}) and sprint-mechanics drills. Max speed only improves when it is regularly reached.`,
    is: `Láttu hann ná raunverulegum hámarkshraða — fljúgandi spretti (${FLYING_RUN_PHRASE.is}) og spretttækni-æfingar. Hámarkshraði batnar bara þegar hann er reglulega snertur.`,
    cite: `${FLYING_SPRINT_DOSE.cite} (sprint exposure)`,
  },
  acceleration: {
    en: "Short accelerations from a standstill (10–20 m), resisted sprints / sled pushes and plyometrics build first-step explosiveness.",
    is: "Stuttar hröðunar-æfingar frá kyrrstöðu (10–20 m), mótstöðu-sprettir / sleðaýtingar og stökkæfingar byggja fyrsta-skref sprengikraft.",
  },
  deceleration: {
    en: "Eccentric strength and deceleration technique — planned stops, decel-to-cut drills — improve braking and protect it under load.",
    is: "Sérhæfð hemlunar-tækni og eccentrískur styrkur — skipulögð stopp, hemlun-í-stefnubreytingu — bæta hemlun og vernda hana undir álagi.",
    cite: "McBurnie 2022",
  },
  reactive_power: {
    en: "Plyometrics using the stretch-shortening cycle — drop jumps, bounds, pogo hops — raise reactive strength (RSI).",
    is: "Stökkæfingar sem nýta teygju-styttingu vöðva — fallstökk, skopp, pogo-hopp — hækka viðbragðskraft (RSI).",
  },
  max_strength: {
    en: "A dedicated strength block — heavy compound lifting (≥85% 1RM, low reps) — raises maximal and relative force.",
    is: "Sérstakt styrktar-tímabil — þungar samsettar lyftingar (≥85% 1RM, fáar endurtekningar) — hækkar hámarks- og hlutfallslegan kraft.",
  },
  vbt_power: {
    en: "Power/ballistic work at the optimal load (velocity-based) — jump squats, trap-bar jumps, Olympic derivatives — lifts bar power output.",
    is: "Afl-/ballistískar æfingar á kjörálagi (hraðastýrt) — stökk-hnébeygjur, trap-bar stökk, ólympískar afleiður — hækka aflframleiðslu.",
  },
  change_of_direction: {
    en: "Change-of-direction technique plus reactive agility — cutting mechanics and small-sided reactive games — improve turning off both feet.",
    is: "Stefnubreytinga-tækni ásamt viðbragðs-lipurð — skurðtækni og lítil viðbragðs-leikform — bæta snúninga af báðum fótum.",
    cite: "McBurnie 2022",
  },
  work_capacity: {
    en: "Repeated-sprint and high-intensity interval conditioning raise running fitness; more high-speed running in matches can follow, but does not always.",
    is: "Endurteknir sprettir og háákafa-þrekþjálfun auka hlaupaþol; meira háhraðahlaup í leik getur fylgt, en gerir það ekki alltaf.",
    cite: "Buchheit & Laursen 2013",
  },
  mechanical_power: {
    en: "Build tolerance for high-cost mechanical actions — plyometrics, eccentric/decel work and multidirectional drills build the braking and cutting strength he needs to produce and absorb cuts, accelerations and decelerations.",
    is: "Byggðu þol fyrir hákostnaðar-vélrænar aðgerðir — stökkæfingar, eccentrísk/hemlunar-vinna og fjölstefnu-æfingar byggja upp hemlunar- og skurðarstyrkinn sem hann þarf til að framleiða og taka á móti skurðum, hröðun og hemlun.",
    cite: "McBurnie 2022 · Harper 2022",
  },
  peak_demands: {
    en: "Expose him to game-simulation on his own worst-case demands — repeated high-intensity blocks at the intensity of the match's most demanding passages — so he is prepared for them.",
    is: "Láttu hann mæta leik-eftirlíkingu á eigin versta-tilfellis kröfum — endurteknar háákafa-lotur á ákefð erfiðustu kafla leiksins — svo hann sé undirbúinn fyrir þá.",
    cite: "Delaney 2017",
  },
  aerobic_endurance: {
    en: "Raise Critical Speed with threshold and high-intensity aerobic work — tempo runs and long intervals around CS, plus 4-min max efforts — so he sustains a higher speed before fatigue.",
    is: "Hækkaðu Critical Speed með þröskuld- og háákafri loftháðri vinnu — tempó-hlaup og löng interval kringum CS, auk 4-mín hámarks-átaka — svo hann haldi út meiri hraða áður en þreyta segir til sín.",
    cite: "Jones & Vanhatalo 2017",
  },
  anaerobic_reserve: {
    en: "Grow D′ with supra-CS repeated-sprint and short high-intensity intervals (above Critical Speed), with adequate recovery, so his finite above-CS tank is larger and refills faster.",
    is: "Stækkaðu D′ með yfir-CS endurteknum sprettum og stuttum háákafa-intervölum (yfir Critical Speed), með nægri hvíld, svo endanlegi yfir-CS tankurinn sé stærri og fyllist hraðar.",
    cite: "Skiba 2012",
  },
  robustness: {
    en: "Close the left–right gap with unilateral strength work — single-leg press/RDL, split squats. If the asymmetry persists, the RTP module holds the medical read.",
    is: "Minnkaðu vinstri–hægri muninn með einfættum styrk — einfætt pressa/RDL, klofnar hnébeygjur. Haldist ósamhverfan er læknis-lesturinn í RTP-modúlinu.",
  },
  // Analysis-only qualities (2026-11-30): a lever on the analysis page, never a plan steer.
  hamstring_strength: {
    en: "Eccentric hamstring work — Nordic hamstring exercise and hip-extension lifts (e.g. 45° hip extension, RDL) — raises eccentric hamstring force.",
    is: "Eccentrísk aftanlærisvinna — Nordic-æfingin og mjaðmaréttulyftur (t.d. 45° mjaðmarétta, RDL) — hækka eccentrískan aftanlæriskraft.",
    cite: "Bourne 2017",
  },
  adductor_strength: {
    en: "Copenhagen adduction work, progressed from short to long lever, raises eccentric hip-adduction strength.",
    is: "Copenhagen-aðfærsluæfingin, frá stuttri vogarstöng upp í langa, hækkar eccentrískan aðfærslukraft í mjöðm.",
    cite: "Ishøi 2016",
  },
  sprint_10m: {
    en: "Short accelerations from a standstill (5–20 m), resisted sprints / sled pushes and plyometrics build first-step speed.",
    is: "Stuttar hraðanir úr kyrrstöðu (5–20 m), mótstöðusprettir / sleðaýtingar og stökkæfingar byggja upp hraða fyrstu skrefanna.",
  },
  cod_505: {
    en: "Change-of-direction technique — deceleration into the plant, a low centre of mass through the turn — plus eccentric strength, off both feet.",
    is: "Stefnubreytingatækni — hemlun inn í snúninginn, lágur þyngdarpunktur í gegnum hann — ásamt eccentrískum styrk, á báðum fótum.",
    cite: "McBurnie 2022",
  },
  cod_deficit: {
    en: "The turn itself, not straight speed — deceleration into the plant, a low centre of mass through the turn and re-acceleration out of it, plus eccentric strength, off both feet.",
    is: "Snúningurinn sjálfur, ekki beini hraðinn — hemlun inn í snúninginn, lágur þyngdarpunktur í gegnum hann og hröðun út úr honum, ásamt eccentrískum styrk, á báðum fótum.",
    cite: "McBurnie 2022",
  },
  match_durability: {
    en: "Repeated high-intensity conditioning near the end of sessions, in match-like blocks. Check his minutes and the game state too: a second-half drop is also tactics and score, not only fitness.",
    is: "Endurtekin háákefðarþjálfun undir lok æfinga, í leikjalíkum lotum. Skoðaðu líka mínútur og stöðu leiksins: fall í seinni hálfleik er líka taktík og staða, ekki bara form.",
  },
};

/** Coarser guidance for a weak footballer area (per-category). */
export const FOOTBALLER_LEVERS: Record<Category, Lever> = {
  attacking: {
    en: "Add end-product with finishing and final-third reps, and get him into higher-value positions — or lean on teammates to supply the goals.",
    is: "Bættu lokaafurð með klárunar- og lokaþriðjungs-æfingum og komdu honum í verðmætari stöður — eða treystu á samherja fyrir mörkin.",
  },
  possession: {
    en: "Grow his involvement in build-up — receiving between the lines, third-man combinations, more touches in central zones.",
    is: "Auktu þátttöku hans í uppbyggingu — móttaka milli lína, þriðja-manns samspil, fleiri snertingar á miðsvæðum.",
  },
  defending: {
    en: "Sharpen pressing triggers and defensive positioning; or pair him with a genuine ball-winner so the balance holds.",
    is: "Skerptu pressu-merki og varnarstöðu; eða paraðu hann með raunverulegum bolta-vinnara svo jafnvægið haldi.",
  },
};

export type DevelopmentItem = {
  axis: "athlete" | "footballer";
  key: string;         // quality id or footballer category
  label: string;       // human label for the weak area (engine-agnostic; UI localises quality labels)
  percentile: number | null;
  lever: Lever;
};

/** Attach a lever to each real weakness on either axis (most-severe first). The analysis page lists
 *  every weakness (`allWeaknesses`, incl. the analysis-only qualities); plans read `weaknesses`. */
export function leversForProfile(footballer: PlayerAnalysis | null, athlete: AthleteProfile | null): DevelopmentItem[] {
  const items: DevelopmentItem[] = [];

  if (athlete) {
    for (const q of athlete.allWeaknesses ?? athlete.weaknesses) {
      items.push({ axis: "athlete", key: q.id, label: q.id, percentile: q.positionPercentile, lever: ATHLETE_LEVERS[q.id] });
    }
  }
  if (footballer && !footballer.goalkeeper) {
    // Weak footballer CATEGORIES (bottom third by mean percentile), deduped to the area.
    const cats: Category[] = ["attacking", "possession", "defending"];
    for (const c of cats) {
      const p = footballer.byCategory[c];
      if (p != null && p <= 30) items.push({ axis: "footballer", key: c, label: c, percentile: p, lever: FOOTBALLER_LEVERS[c] });
    }
  }
  return items.sort((a, b) => (a.percentile ?? 100) - (b.percentile ?? 100));
}
