/**
 * Every word of the "strength and power, in total and per kg" table (relPower): the DSI page, Total Player Analysis and
 * both PDFs read these, so they can never word it differently. Pure. Describes; changes no session.
 */

import { dsiFmt, dsiShortNames, type DsiLang } from "./dsiText";
import { POWER_NEAR_NKG, POWER_NEAR_WKG, powerPair, type PowerLevel, type PowerRow, type PowerTable, type PowerTeam, type PowerValueKey } from "./relPower";

type Bi = { en: string; is: string };

export const POWER_TITLE: Bi = { en: "Strength and power: in total and per kg", is: "Styrkur og afl: alls og á hvert kg" };

export const POWER_COLS: Array<{ key: PowerValueKey; label: Bi; unit: string }> = [
  { key: "bodyKg", label: { en: "Body weight", is: "Þyngd" }, unit: "kg" },
  { key: "pullN", label: { en: "Max force, pull", is: "Hámarkskraftur, tog" }, unit: "N" },
  { key: "pullNkg", label: { en: "Force per kg", is: "Kraftur á kg" }, unit: "N/kg" },
  { key: "jumpW", label: { en: "Peak power, jump", is: "Hámarksafl, stökk" }, unit: "W" },
  { key: "jumpWkg", label: { en: "Power per kg", is: "Afl á kg" }, unit: "W/kg" },
  { key: "jumpCm", label: { en: "Jump height", is: "Stökkhæð" }, unit: "cm" },
];
const ONE_DECIMAL: PowerValueKey[] = ["pullNkg", "jumpWkg", "jumpCm"];

export function powerValue(x: number | null, key: PowerValueKey, lang: DsiLang): string {
  const { n1, nN } = dsiFmt(lang);
  return x == null ? "–" : ONE_DECIMAL.includes(key) ? n1(x) : nN(x);
}

const LEVEL: Record<PowerLevel, Bi> = {
  above: { en: "above", is: "yfir" }, middle: { en: "middle", is: "miðja" }, below: { en: "below", is: "undir" },
};
/** Per kg against the team's middle, as words ("Strength above · power middle"). Empty without a team read. */
export function powerRead(r: Pick<PowerRow, "strength" | "power">, lang: DsiLang): string {
  const { T, L } = dsiFmt(lang);
  const s = r.strength ? T(`Strength ${L(LEVEL[r.strength])}`, `Styrkur ${L(LEVEL[r.strength])}`) : "";
  const p = r.power ? (s ? T(`power ${L(LEVEL[r.power])}`, `afl ${L(LEVEL[r.power])}`) : T(`Power ${L(LEVEL[r.power])}`, `Afl ${L(LEVEL[r.power])}`)) : "";
  return [s, p].filter(Boolean).join(" · ");
}

/** Layer 0: the answer. */
export function powerHeadline(lang: DsiLang): string {
  return dsiFmt(lang).T(
    "Both matter. Per kg counts when a player moves their own body; newtons and watts in total count when they have to move or hold someone else.",
    "Hvort tveggja skiptir máli. Tala á kg ræður þegar leikmaður færir eigin líkama; newton og vött alls ráða þegar þarf að færa eða halda öðrum.",
  );
}

const names = (xs: string[]) => xs.join(", ");

/** The example: about the same power per kg, different strength. `playerId` keeps it to that player. */
export function powerPairLine(t: PowerTable, lang: DsiLang, playerId?: string): string {
  const pair = powerPair(t.rows, playerId);
  if (!pair) return "";
  const { T, n1, nN } = dsiFmt(lang);
  const short = dsiShortNames(t.rows);
  const [a, b] = pair;
  const A = short.get(a.playerId) ?? a.name, B = short.get(b.playerId) ?? b.name;
  const kg = a.bodyKg! - b.bodyKg!, d = Math.round((a.pullNkg! - b.pullNkg!) * 10) / 10;
  const weight = kg === 0 ? T("They weigh the same", "Þeir eru jafn þungir") : T(`${A} weighs ${Math.abs(kg)} kg ${kg > 0 ? "more" : "less"}`, `${A} er ${Math.abs(kg)} kg ${kg > 0 ? "þyngri" : "léttari"}`);
  const rel = Math.abs(d) < POWER_NEAR_NKG
    ? T(`per kg they are about equally strong (${n1(a.pullNkg)} and ${n1(b.pullNkg)} N/kg)`, `á kg er styrkurinn álíka (${n1(a.pullNkg)} og ${n1(b.pullNkg)} N/kg)`)
    : d > 0
      ? T(`and is stronger per kg too (${n1(a.pullNkg)} against ${n1(b.pullNkg)} N/kg)`, `og er líka sterkari á kg (${n1(a.pullNkg)} á móti ${n1(b.pullNkg)} N/kg)`)
      : T(`but per kg ${B} is stronger (${n1(b.pullNkg)} against ${n1(a.pullNkg)} N/kg)`, `en á kg er ${B} sterkari (${n1(b.pullNkg)} á móti ${n1(a.pullNkg)} N/kg)`);
  return T(
    `${A} and ${B} have about the same jump power per kg (${n1(a.jumpWkg)} and ${n1(b.jumpWkg)} W/kg), but ${A} pulls ${nN(a.pullN! - b.pullN!)} N more. ${weight}${Math.abs(d) < POWER_NEAR_NKG || kg === 0 ? "; " : " "}${rel}.`,
    `${A} og ${B} eru með nánast sama stökkafl á kg (${n1(a.jumpWkg)} og ${n1(b.jumpWkg)} W/kg) en ${A} togar ${nN(a.pullN! - b.pullN!)} N meira. ${weight}${Math.abs(d) < POWER_NEAR_NKG || kg === 0 ? "; " : " "}${rel}.`,
  );
}

/** Layer 1: the plain facts under the headline. */
export function powerFacts(t: PowerTable, lang: DsiLang): string[] {
  const { T } = dsiFmt(lang);
  const short = dsiShortNames(t.rows);
  const nm = (f: (r: PowerRow) => boolean) => t.rows.filter(f).map((r) => short.get(r.playerId) ?? r.name);
  const lag = nm((r) => r.strength === "above" && r.power === "below"), weak = nm((r) => r.strength === "below" && r.power === "above");
  return [
    powerPairLine(t, lang),
    T("With the same power per kg, the stronger player has the bigger base: fast, explosive work has more strength to build on.", "Þegar afl á kg er jafnt er sterkari leikmaðurinn með stærri grunn: hröð vinna og stökk hafa þá meiri styrk til að byggja á."),
    lag.length ? T(`Strong per kg, but power below the team's middle: ${names(lag)}.`, `Sterkir á kg en afl undir miðju liðsins: ${names(lag)}.`) : "",
    weak.length ? T(`Powerful per kg, but strength below the team's middle: ${names(weak)}.`, `Aflmiklir á kg en styrkur undir miðju liðsins: ${names(weak)}.`) : "",
  ].filter(Boolean);
}

/** One player on Total Player Analysis: per kg beside the team's middle. Empty without either value. */
export function powerPlayerLine(r: PowerRow, team: PowerTeam | null, lang: DsiLang): string {
  const { T, n1 } = dsiFmt(lang);
  const mid = (x: number | null | undefined) => (x == null ? "" : T(` (team's middle ${n1(x)})`, ` (miðja liðsins ${n1(x)})`));
  const parts = [
    r.pullNkg != null ? T(`pull ${n1(r.pullNkg)} N/kg${mid(team?.pullNkg)}`, `tog ${n1(r.pullNkg)} N/kg${mid(team?.pullNkg)}`) : "",
    r.jumpWkg != null ? T(`jump power ${n1(r.jumpWkg)} W/kg${mid(team?.jumpWkg)}`, `stökkafl ${n1(r.jumpWkg)} W/kg${mid(team?.jumpWkg)}`) : "",
  ].filter(Boolean).join(", ");
  return parts ? `${T("Per kg", "Á kg")}: ${parts}.` : "";
}

export function powerConfidence(t: PowerTable, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  const missing = t.untested > 0 ? T(` ${t.untested} without either test.`, ` ${t.untested} án beggja prófa.`) : "";
  if (!t.team) return `${T("Confidence: low. Too few players with both tests to compare with the team.", "Vissa: lág. Of fáir með bæði prófin til að bera saman við liðið.")}${missing}`;
  return `${t.team.n >= 12 ? T("Confidence: moderate.", "Vissa: miðlungs.") : T("Confidence: low.", "Vissa: lág.")} ${T(`${t.team.n} players with both tests in the last 12 months.`, `${t.team.n} leikmenn með bæði prófin síðustu 12 mánuði.`)}${missing}`;
}

export function powerMethod(lang: DsiLang): string {
  return dsiFmt(lang).T(
    `Pull = peak force in the latest mid-thigh pull, mean of the pulls. Jump = highest power in the latest jump test, mean of the jumps. Above / below = at least ${POWER_NEAR_NKG} N/kg or ${POWER_NEAR_WKG} W/kg from the team's middle; a player's own W/kg moves by about ${POWER_NEAR_WKG} from test to test, so a smaller difference is no difference. Peak power is one instant of the jump, height comes from the whole push: two players with the same W/kg can jump differently high. That per kg counts for one's own body and the total for moving others is mechanics, not a limit from a study. Shown only: the session follows DSI, which compares forces and can point another way.`,
    `Tog = hámarkskraftur í nýjasta togi á miðju læri, meðaltal toganna. Stökk = mesta afl í nýjasta stökkprófi, meðaltal stökkanna. Yfir / undir = a.m.k. ${POWER_NEAR_NKG} N/kg eða ${POWER_NEAR_WKG} W/kg frá miðju liðsins; W/kg sama leikmanns færist um ${POWER_NEAR_WKG} milli prófa, svo minni munur er enginn munur. Hámarksafl er eitt augnablik í stökkinu en hæðin kemur úr allri spyrnunni: tveir með sama W/kg geta stokkið mishátt. Að tala á kg ráði fyrir eigin líkama og heildin þegar aðrir eru færðir er aflfræði, ekki mörk úr rannsókn. Aðeins sýnt: æfingin fylgir DSI, sem ber saman krafta og getur bent í aðra átt.`,
  );
}
