/**
 * A tip for the coach when DSI and the per-kg read (relPower) point different ways (2026-12-17, the coach said yes to it).
 * Pure: the rule and its words, shared by the DSI page, a player's "why" and the PDF.
 *
 * Only a clear, opposite per-kg profile counts: one of strength / power above the team's middle, the other below it.
 *   strength below, power above → strength is the gap      strength above, power below → power is the gap
 * Then against what the session does with the heavy lift today:
 *   opposite = DSI does the other thing (lighter and fast while strength is the gap; heavier while power is the gap)
 *   silent   = DSI leaves the lift unchanged, while the per-kg read has a direction
 * When DSI already goes the same way there is no tip.
 *
 * A TIP ONLY: no session, goal or DSI rule reads this file.
 */

import type { DsiOverview, DsiOverviewPlayer } from "./dsiOverview";
import { dsiFmt, type DsiLang } from "./dsiText";
import { DSI_BORDERLINE } from "./goalSuggestion";
import { SHORT_NEAR_POINTS } from "./imtpShortTime";
import { POWER_NEAR_NKG, POWER_NEAR_WKG, type PowerRow } from "./relPower";

type Bi = { en: string; is: string };

export type DsiPowerTip = { p: DsiOverviewPlayer; row: PowerRow; gap: "strength" | "power"; kind: "opposite" | "silent" };

export function dsiPowerTipFor(p: DsiOverviewPlayer, o: DsiOverview): DsiPowerTip | null {
  const row = o.power.rows.find((r) => r.playerId === p.playerId);
  if (!p.tier || !row || !o.power.team) return null;
  const gap = row.strength === "below" && row.power === "above" ? "strength" : row.strength === "above" && row.power === "below" ? "power" : null;
  if (!gap) return null;
  const h = p.heavyLift;
  if (h === "unchanged" || h === "kept_fast_rfd") return { p, row, gap, kind: "silent" };
  const opposite = gap === "strength" ? h === "lighter" : h === "heavier" || h === "heavier_strength_first";
  return opposite ? { p, row, gap, kind: "opposite" } : null;
}

/** The whole team's tips: the opposite ones first. */
export function dsiPowerTips(o: DsiOverview): DsiPowerTip[] {
  return o.players.map((p) => dsiPowerTipFor(p, o)).filter((t): t is DsiPowerTip => t != null)
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "opposite" ? -1 : 1));
}

export const TIP_TITLE: Bi = { en: "Worth a look: DSI and the per-kg numbers do not agree", is: "Vert að skoða: DSI og tölurnar á kg fara ekki saman" };

export const TIP_LABEL: Bi = { en: "Worth a look: ", is: "Vert að skoða: " };

export function tipHeadline(tips: DsiPowerTip[], lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  const n = tips.length;
  return T(
    `${n} player${n === 1 ? "" : "s"} where the per-kg numbers point another way than the heavy lift does today. Your call: the session stays as it is.`,
    `${n} ${n === 1 ? "leikmaður" : "leikmenn"} þar sem tölurnar á kg benda annað en þunga lyftan gerir í dag. Þú ákveður: æfingin helst óbreytt.`,
  );
}

/** What DSI does today, then what the per-kg numbers say. */
export function tipWhy(t: DsiPowerTip, o: DsiOverview, lang: DsiLang): string {
  const { T, n1, n2 } = dsiFmt(lang);
  const team = o.power.team!, h = t.p.heavyLift;
  const dsi = h === "lighter" ? T("makes the heavy lift lighter and fast", "gerir þungu lyftuna léttari og hraða")
    : h === "heavier" || h === "heavier_strength_first" ? T("makes the heavy lift heavier", "þyngir þungu lyftuna")
    : T("leaves the heavy lift unchanged", "lætur þungu lyftuna óbreytta");
  const pull = T(`pull ${n1(t.row.pullNkg)} N/kg (team's middle ${n1(team.pullNkg)})`, `tog ${n1(t.row.pullNkg)} N/kg (miðja liðsins ${n1(team.pullNkg)})`);
  const jump = T(`jump power ${n1(t.row.jumpWkg)} W/kg (middle ${n1(team.jumpWkg)})`, `stökkafl ${n1(t.row.jumpWkg)} W/kg (miðjan ${n1(team.jumpWkg)})`);
  return t.gap === "strength"
    ? T(`DSI ${n2(t.p.ratio)} ${dsi}, but per kg strength is what is behind: ${pull}, ${jump}.`, `DSI ${n2(t.p.ratio)} ${dsi}, en á kg er það styrkurinn sem er á eftir: ${pull}, ${jump}.`)
    : T(`DSI ${n2(t.p.ratio)} ${dsi}, but per kg power is what is behind: ${pull}, ${jump}.`, `DSI ${n2(t.p.ratio)} ${dsi}, en á kg er það aflið sem er á eftir: ${pull}, ${jump}.`);
}

export function tipConsider(t: DsiPowerTip, lang: DsiLang): string {
  const { T } = dsiFmt(lang);
  if (t.gap === "power") return T("Consider fast, explosive work: jumps and lighter lifts moved fast.", "Íhugaðu hraða vinnu: stökk og léttari lyftur hreyfðar hratt.");
  return t.kind === "opposite"
    ? T("Consider keeping the heavy lift heavy.", "Íhugaðu að halda þungu lyftunni þungri.")
    : T("Consider more heavy strength work.", "Íhugaðu meiri þunga styrktarvinnu.");
}

/** What speaks against the tip: how fast the strength comes in the pull (imtpShortTime), when that is clear. */
export function tipAgainst(t: DsiPowerTip, o: DsiOverview, lang: DsiLang): string | null {
  const { T } = dsiFmt(lang);
  const s = t.p.short, team = o.shortTeam;
  if (!s || !team) return null;
  const me = Math.round(s.pct200), mid = Math.round(team.pct200);
  if (t.gap === "strength" && s.pct200 <= team.pct200 - SHORT_NEAR_POINTS)
    return T(`Against it: only ${me}% of the strength comes in the first 0.2 s (team's middle ${mid}%), which speaks for fast work too.`, `Á móti: aðeins ${me}% af styrknum næst á fyrstu 0,2 sek. (miðja liðsins ${mid}%), sem mælir líka með hraðri vinnu.`);
  if (t.gap === "power" && s.pct200 >= team.pct200 + SHORT_NEAR_POINTS)
    return T(`Against it: ${me}% of the strength comes in the first 0.2 s (team's middle ${mid}%), so the pull is already fast.`, `Á móti: ${me}% af styrknum næst á fyrstu 0,2 sek. (miðja liðsins ${mid}%), svo togið er þegar hratt.`);
  return null;
}

/** What would make the tip go away, and whether DSI itself is a close call. */
export function tipChange(t: DsiPowerTip, o: DsiOverview, lang: DsiLang): string {
  const { T, n1, n2 } = dsiFmt(lang);
  const team = o.power.team!;
  const at = t.gap === "strength" ? `${n1(team.pullNkg! - POWER_NEAR_NKG)} N/kg` : `${n1(team.jumpWkg! - POWER_NEAR_WKG)} W/kg`;
  const gone = t.gap === "strength"
    ? T(`The tip goes away when the pull is over ${at}.`, `Ábendingin hverfur þegar togið fer yfir ${at}.`)
    : T(`The tip goes away when the jump power is over ${at}.`, `Ábendingin hverfur þegar stökkaflið fer yfir ${at}.`);
  // How far the two per-kg values are from their own lines, in shares of the margin: under half = one test can flip it.
  const room = Math.min(Math.abs(Math.abs(t.row.pullNkg! - team.pullNkg!) / POWER_NEAR_NKG - 1), Math.abs(Math.abs(t.row.jumpWkg! - team.jumpWkg!) / POWER_NEAR_WKG - 1));
  const close = room < 0.5 ? ` ${T("A close call: the result is right by the line.", "Naumt: talan er alveg við mörkin.")}` : "";
  const c = o.cutoffsFine, r = t.p.ratioFine;
  const edge = c && r != null ? [c.lower, c.upper].find((x) => Math.abs(r - x) <= DSI_BORDERLINE + 1e-9) : undefined;
  return edge == null ? gone + close : `${gone}${close} ${T(`DSI is close to a third's edge (${n2(edge)}), so one more test can change what the lift does.`, `DSI er nálægt mörkum þriðjungs (${n2(edge)}), svo eitt próf í viðbót getur breytt því hvað lyftan gerir.`)}`;
}

/** One tip as one line (a player's "why", the PDF). */
export const tipLine = (t: DsiPowerTip, o: DsiOverview, lang: DsiLang) => [tipWhy(t, o, lang), tipConsider(t, lang), tipAgainst(t, o, lang), tipChange(t, o, lang)].filter(Boolean).join(" ");

export function tipNote(lang: DsiLang): string {
  return dsiFmt(lang).T(
    `Rule, not AI: shown when one of strength and power per kg is above the team's middle and the other below it (at least ${POWER_NEAR_NKG} N/kg and ${POWER_NEAR_WKG} W/kg), and DSI does not already go that way. The limits are MicroPulse's choice. A player's own W/kg moves by about ${POWER_NEAR_WKG} between tests, so treat it as a prompt, not an answer.`,
    `Regla, ekki AI: birtist þegar annað af styrk og afli á kg er yfir miðju liðsins og hitt undir (a.m.k. ${POWER_NEAR_NKG} N/kg og ${POWER_NEAR_WKG} W/kg) og DSI fer ekki þegar í þá átt. Mörkin eru val MicroPulse. W/kg sama leikmanns færist um ${POWER_NEAR_WKG} milli prófa, svo líttu á þetta sem ábendingu, ekki svar.`,
  );
}
