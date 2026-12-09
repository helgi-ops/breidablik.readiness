/**
 * The GPS Data tab's one-line verdict — today's squad average for the primary metric (total distance, or Player
 * Load indoors) against the team's own recent 28-day norm. One wording source: GpsVerdictBanner renders it on
 * screen, GpsDataPdf prints it. Rules decide; a workload-change flag, never an injury prediction.
 */
type Bi = { EN: string; IS: string };

export type GpsVerdictInput = {
  isBasketball: boolean;
  dateLabel: string;
  /** Players with a GPS row for the viewed date. */
  tracked: number;
  /** Active roster size — the coverage denominator. */
  rosterCount: number;
  /** Plain name of the primary metric being judged. */
  primaryLabel: Bi;
  /** Today's squad average of the primary metric (null = no data). */
  todayAvg: number | null;
  /** todayAvg ÷ the team's recent 28-day norm (null = not enough history). */
  ratio: number | null;
  /** Top movers by the primary metric today (first names). */
  topMovers: string[];
};

export type GpsVerdict = { tone: "good" | "watch" | "concern" | "neutral"; sentence: Bi; subtitle?: Bi; action?: Bi };

export function gpsVerdictOf(input: GpsVerdictInput, IS: boolean): GpsVerdict {
  const { isBasketball, dateLabel, tracked, primaryLabel, ratio } = input;
  const pick = (b: Bi) => (IS ? b.IS : b.EN);
  // Indoor (basketball) has no GPS — the day is a movement/IMA day, not a "GPS day".
  const dayNoun = (): string => (isBasketball ? (IS ? "hreyfidagur" : "movement day") : (IS ? "GPS-dagur" : "GPS day"));
  return (() => {
    if (tracked === 0) {
      return isBasketball
        ? { tone: "neutral", sentence: { EN: `No movement session for ${dateLabel} — appears when a Catapult session syncs.`, IS: `Engin hreyfi-lota fyrir ${dateLabel} — birtist þegar Catapult-lota samstillist.` }, action: { EN: "Pick another date, or check the unit was worn.", IS: "Veldu annan dag, eða athugaðu að einingin hafi verið borin." } }
        : { tone: "neutral", sentence: { EN: `No GPS session for ${dateLabel} — appears when a Catapult session syncs.`, IS: `Engin GPS-lota fyrir ${dateLabel} — birtist þegar Catapult-lota samstillist.` }, action: { EN: "Pick another date, or check the unit was worn and GPS-locked.", IS: "Veldu annan dag, eða athugaðu að einingin hafi verið borin og GPS-læst." } };
    }
    const primary = pick(primaryLabel).toLowerCase();
    const dn = dayNoun();
    if (ratio == null) {
      return { tone: "neutral", sentence: { EN: `Session logged for ${tracked} player${tracked > 1 ? "s" : ""} — not enough history yet to compare to the norm.`, IS: `Lota skráð fyrir ${tracked} leikm. — ekki næg saga enn til að bera við venjuna.` }, subtitle: { EN: "Coverage varies — indoor and no-lock rows show as no-data.", IS: "Þekja er breytileg — innandyra og læsingar-lausar raðir sýnast sem engin-gögn." } };
    }
    if (ratio >= 1.5) {
      return {
        tone: "watch",
        sentence: { EN: `A heavy ${dn} — the squad's ${primary} is ${ratio.toFixed(1)}× its recent norm.`, IS: `Þungur ${dn} — ${primary} liðsins er ${ratio.toFixed(1)}× nýlega venju.` },
        subtitle: { EN: "A workload-change flag, not an injury prediction.", IS: "Merki um álagsbreytingu, ekki meiðsla-spá." },
        action: { EN: "Fine if it was planned (a match or peak session). If not, plan recovery in and watch tomorrow's load.", IS: "Í lagi ef það var planað (leikur eða topp-lota). Annars skipuleggðu endurheimt og fylgstu með álagi morgundagsins." },
      };
    }
    if (ratio <= 0.5) {
      return {
        tone: "good",
        sentence: { EN: `A light ${dn} — ${primary} is ${ratio.toFixed(1)}× the recent norm.`, IS: `Léttur ${dn} — ${primary} er ${ratio.toFixed(1)}× nýlega venju.` },
        action: { EN: "Expected on a recovery or tactical day. Nothing to action.", IS: "Væntanlegt á endurheimtar- eða taktískum degi. Ekkert að aðhafast." },
      };
    }
    return {
      tone: "good",
      sentence: { EN: `A typical ${dn} — ${primary} is in line with the recent norm (${ratio.toFixed(1)}×).`, IS: `Dæmigerður ${dn} — ${primary} í takt við nýlega venju (${ratio.toFixed(1)}×).` },
      action: { EN: "Nothing unusual — external load is in range.", IS: "Ekkert óvenjulegt — ytra álag í jafnvægi." },
    };
  })();
}
