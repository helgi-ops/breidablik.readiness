/**
 * Every word of the "how much of the strength comes in a short time" read (imtpShortTime): the DSI page, a player's "why"
 * and the PDF all read these, so they can never word it differently. Pure. Describes; changes no session.
 */

import type { DsiOverview, DsiOverviewPlayer } from "./dsiOverview";
import { dsiFmt, type DsiLang } from "./dsiText";
import { SHORT_GROUPS, SHORT_NEAR_NKG, SHORT_NEAR_POINTS, type ShortGroup, type ShortRead, type ShortTeam } from "./imtpShortTime";

type Bi = { en: string; is: string };

export const SHORT_GROUP_TEXT: Record<ShortGroup, { title: Bi; body: Bi; next: Bi }> = {
  sooner: {
    title: { en: "Reach the strength sooner", is: "Ná kraftinum fyrr" },
    body: { en: "Strong enough for this team, but slow to reach it: fast, explosive work rather than more strength", is: "Nógu sterkir miðað við liðið en lengi að ná kraftinum upp: hröð vinna og stökk frekar en meiri styrkur" },
    next: { en: "Reach it sooner", is: "Ná kraftinum fyrr" },
  },
  strength: {
    title: { en: "Build more strength", is: "Byggja meiri styrk" },
    body: { en: "Reach it about as fast as the team, or faster: more strength, while keeping the share", is: "Ná kraftinum upp álíka hratt og liðið eða hraðar: meiri styrkur, og halda hlutfallinu" },
    next: { en: "More strength", is: "Meiri styrkur" },
  },
  both: {
    title: { en: "Both", is: "Bæði" },
    body: { en: "Clearly under the team's middle in strength and in how soon it comes", is: "Greinilega undir miðju liðsins, bæði í styrk og í því hve fljótt kraftinum er náð" },
    next: { en: "Both", is: "Bæði" },
  },
  none: {
    title: { en: "No clear gap", is: "Ekkert skýrt bil" },
    body: { en: "Near the team's middle or above it in both", is: "Nálægt miðju liðsins eða yfir henni í báðu" },
    next: { en: "No clear gap", is: "Ekkert skýrt bil" },
  },
};

export type ShortRow = DsiOverviewPlayer & { short: ShortRead };

/** Players with a read: the clear gaps first, the slowest first inside each group. */
export function shortRows(o: DsiOverview): ShortRow[] {
  return o.players.filter((p): p is ShortRow => p.short != null)
    .sort((a, b) => SHORT_GROUPS.indexOf(a.short.group) - SHORT_GROUPS.indexOf(b.short.group) || a.short.pct200 - b.short.pct200);
}

const pc = (x: number) => `${Math.round(x)}%`;

/** Layer 0. Empty without a team read. */
export function shortHeadline(o: DsiOverview, lang: DsiLang): string {
  if (!o.shortTeam) return "";
  const { T } = dsiFmt(lang);
  const n = (g: ShortGroup) => o.players.filter((p) => p.short?.group === g).length;
  return T(
    `The team's middle: ${pc(o.shortTeam.pct200)} of the strength is reached in the first 0.2 s. Clear gaps: reach it sooner ${n("sooner")}, more strength ${n("strength")}, both ${n("both")}.`,
    `Miðja liðsins: ${pc(o.shortTeam.pct200)} af styrknum næst á fyrstu 0,2 sek. Skýr bil: ná kraftinum fyrr ${n("sooner")}, meiri styrkur ${n("strength")}, bæði ${n("both")}.`,
  );
}

/** One player, plain: the share at 0.2 s and the pull per kg, each beside the team's middle. */
export function shortLine(s: ShortRead, t: ShortTeam, lang: DsiLang): string {
  const { T, n1 } = dsiFmt(lang);
  return T(
    `${pc(s.pct200)} of the strength in the first 0.2 s (team's middle ${pc(t.pct200)}), pull ${n1(s.relNkg)} N/kg (middle ${n1(t.relNkg)}).`,
    `${pc(s.pct200)} af styrknum á fyrstu 0,2 sek. (miðja liðsins ${pc(t.pct200)}), tog ${n1(s.relNkg)} N/kg (miðjan ${n1(t.relNkg)}).`,
  );
}

/** One player's shares at 0.1 and 0.2 s (the RFD card, right above the force in N). */
export function shareLine(s: { pct100: number; pct200: number }, lang: DsiLang): string {
  return dsiFmt(lang).T(`Of max force: ${pc(s.pct100)} at 0.1 s · ${pc(s.pct200)} at 0.2 s`, `Af hámarkskrafti: ${pc(s.pct100)} við 0,1 s · ${pc(s.pct200)} við 0,2 s`);
}

/** N against N/s (the coach's question, 2026-12-17). VALD's RFD × the time is exactly the force gained since the pull
 *  started: checked on all 61 of Breiðablik's pulls of the last 12 months, 365 N in 0.1 s being the middle one. */
export function unitNote(lang: DsiLang): string {
  return dsiFmt(lang).T(
    "N = how much force. N/s = how fast the force grows: the force gained divided by the time it took. The time is so short that the number gets big: 365 N gained in 0.1 s is 3,650 N/s. Nobody pulls 3,650 N there; it is the pace, like km/h.",
    "N = hve mikill kraftur. N/s = hve hratt krafturinn vex: krafturinn sem bættist við deilt með tímanum sem það tók. Tíminn er svo stuttur að talan verður há: 365 N á 0,1 s eru 3.650 N/s. Enginn togar 3.650 N þar; þetta er hraði, eins og km/klst.",
  );
}

/** What the % on the RFD card is, with the team's middle. */
export function shareNote(o: DsiOverview, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  const mid = o.shortTeam ? T(` The team's middle: ${pc(o.shortTeam.pct100)} at 0.1 s and ${pc(o.shortTeam.pct200)} at 0.2 s.`, ` Miðja liðsins: ${pc(o.shortTeam.pct100)} við 0,1 s og ${pc(o.shortTeam.pct200)} við 0,2 s.`) : "";
  return T(
    `% = how much of his own max force in the pull he has reached by then, counted above body weight. The N beside it include body weight, so dividing them gives a higher number.${mid}`,
    `% = hve miklu af eigin hámarkskrafti í toginu hann hefur náð þá, talið umfram líkamsþyngd. N-tölurnar við hliðina eru með líkamsþyngd, svo ef þú deilir í þær færðu hærri tölu.${mid}`,
  );
}

/** What would put a player with a clear gap on the team's middle, as a phrase (the PDF's column). Empty without one. */
export function shortNeed(s: ShortRead, lang: DsiLang): string {
  const { T, nN, n1 } = dsiFmt(lang);
  const fast = s.needAt200N != null ? T(`about ${nN(s.needAt200N)} N more at 0.2 s`, `um ${nN(s.needAt200N)} N meira við 0,2 sek.`) : "";
  const str = s.needNkg != null ? T(`${n1(s.needNkg)} N/kg more in the pull`, `${n1(s.needNkg)} N/kg meira í toginu`) : "";
  return s.group === "sooner" ? fast : s.group === "strength" ? str : s.group === "both" ? [fast, str].filter(Boolean).join(T(" and ", " og ")) : "";
}

/** The same as a sentence: the counterfactual. */
export function shortChange(s: ShortRead, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  const need = shortNeed(s, lang);
  return need ? T(`To the team's middle: ${need}.`, `Að miðju liðsins: ${need}${need.endsWith(".") ? "" : "."}`) : "";
}

/** How sure it is: who is tested and how much one player's own pulls differ. */
export function shortConfidence(o: DsiOverview, lang: DsiLang): string {
  if (!o.shortTeam) return "";
  const { T } = dsiFmt(lang);
  const w = shortRows(o).filter((p) => p.short.pulls > 1).map((p) => p.short.hi200 - p.short.lo200).sort((a, b) => a - b);
  const mid = w.length ? Math.round(w[Math.floor((w.length - 1) / 2)]) : null;
  const swing = mid == null ? "" : T(` A player's own pulls typically differ by ${mid} points, so only clear gaps are named.`, ` Tog sama leikmanns eru yfirleitt með ${mid} prósentustiga mun, svo aðeins skýr bil eru nefnd.`);
  return `${o.shortTeam.n >= 12 ? T("Confidence: moderate.", "Vissa: miðlungs.") : T("Confidence: low.", "Vissa: lág.")} ${T(`${o.shortTeam.n} players tested in the last 12 months.`, `${o.shortTeam.n} leikmenn prófaðir síðustu 12 mánuði.`)}${swing}`;
}

export function shortMethod(o: DsiOverview, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  return T(
    `Force at 0.1 and 0.2 s of the mid-thigh pull as a share of the same pull's peak, both above body weight (the plate already reads the body before the pull starts), then the mean of the latest test's pulls. A gap is clear from ${SHORT_NEAR_POINTS} points under the team's middle at 0.2 s, or ${SHORT_NEAR_NKG} N/kg under it in pull per kg. When strength goes up, the share can fall even though the player is no slower: read the force at 0.2 s in N beside it at the next test. Shown only: no session, goal or DSI rule reads it.`,
    `Kraftur við 0,1 og 0,2 sek. í togi á miðju læri sem hlutfall af hámarki sama togs, hvort tveggja umfram líkamsþyngd (platan mælir líkamann áður en togið byrjar), síðan meðaltal toganna í nýjasta prófi. Bil er skýrt frá ${SHORT_NEAR_POINTS} prósentustigum undir miðju liðsins við 0,2 sek., eða ${SHORT_NEAR_NKG} N/kg undir henni í togi á kg. Þegar styrkur eykst getur hlutfallið lækkað þó leikmaðurinn sé ekkert hægari: lestu kraftinn við 0,2 sek. í N með því í næsta prófi. Aðeins sýnt: engin æfing, markmið eða DSI-regla les þetta.`,
  );
}
