/**
 * The words of the squad speed-reserve read — one source for the Conditioning card and its PDF, so the
 * screen and the print say the same thing. Pure, client-safe.
 */

import type { AsrMissing, SquadAsrRead } from "./squadAsr";

type Bi = { en: string; is: string };

export const MISSING_LABEL: Record<AsrMissing, Bi> = {
  no_mas: { en: "no MAS test", is: "ekkert MAS-próf" },
  no_mss: { en: "no top speed", is: "enginn topphraði" },
  mss_not_above_mas: { en: "top speed not above MAS", is: "topphraði ekki yfir MAS" },
};

export const CONF_LABEL: Record<string, Bi> = {
  high: { en: "high", is: "hátt" },
  medium: { en: "medium", is: "miðlungs" },
  low: { en: "low", is: "lágt" },
};

export const ASR_TIP: Bi = {
  en: "Speed reserve = ASR (anaerobic speed reserve): top speed minus maximal aerobic speed (MAS). The 25 / 50 / 75 % columns are the running speeds that far up the reserve above MAS — use them to set supra-MAS runs per player.",
  is: "Hraðaforði = ASR (anaerobic speed reserve): topphraði mínus hámarks loftháður hraði (MAS). Dálkarnir 25 / 50 / 75 % eru hlaupahraðinn svo langt upp forðann fyrir ofan MAS — notaðu þá til að stilla hlaup yfir MAS fyrir hvern leikmann.",
};

export const SQUAD_ASR_TITLE: Bi = { en: "Squad speed reserve", is: "Hraðaforði liðsins" };

/** One decimal, with a comma in Icelandic. */
export const kmh1 = (v: number | null | undefined, is: boolean) =>
  v == null ? "—" : is ? v.toFixed(1).replace(".", ",") : v.toFixed(1);

export const fmtAsrDate = (d: string | null, is: boolean) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

/** "A, B, C +2" — names, capped so the line stays short. */
export const nameList = (list: string[], max = 4) =>
  list.length <= max ? list.join(", ") : `${list.slice(0, max).join(", ")} +${list.length - max}`;

/** Layer 0 — one sentence. */
export function squadAsrVerdict(s: SquadAsrRead["summary"], is: boolean): string {
  if (s.withAsr === 0) {
    return is
      ? `Enginn af ${s.players} leikmönnum er enn með hraðaforða — það þarf MAS-próf og topphraða.`
      : `None of ${s.players} players has a speed reserve yet — it needs a MAS test and a top speed.`;
  }
  return is
    ? `${s.withAsr} af ${s.players} leikmönnum eru með hraðaforða. Miðgildi liðsins ${kmh1(s.medianAsr, true)} km/klst (${kmh1(s.minAsr, true)} til ${kmh1(s.maxAsr, true)}).`
    : `${s.withAsr} of ${s.players} players have a speed reserve. Squad median ${kmh1(s.medianAsr, false)} km/h (${kmh1(s.minAsr, false)} to ${kmh1(s.maxAsr, false)}).`;
}

/** Layer 1 — the plain facts: who is missing and why, where the numbers come from, largest / smallest. */
export function squadAsrFacts(s: SquadAsrRead["summary"], is: boolean, maxNames = 4): string[] {
  const t = (b: Bi) => (is ? b.is : b.en);
  const facts: string[] = [];
  const miss = (Object.keys(s.missing) as AsrMissing[]).filter((k) => s.missing[k].length);
  facts.push(miss.length
    ? `${is ? "Vantar" : "Missing"}: ${miss.map((k) => `${s.missing[k].length} ${t(MISSING_LABEL[k])} (${nameList(s.missing[k], maxNames)})`).join(" · ")}`
    : (is ? "Allir virkir leikmenn eru með MAS-próf og topphraða." : "Every active player has a MAS test and a top speed."));
  if (s.masTests.length) {
    const mas = s.masTests.map((m) => `${t(m.label)}${m.estimated ? " ≈" : ""} ×${m.n}${m.latestDate ? ` (${is ? "nýjast" : "latest"} ${fmtAsrDate(m.latestDate, is)})` : ""}`).join(", ");
    const top = [
      s.mssSprintTests ? `${is ? "sprettpróf" : "sprint test"} ×${s.mssSprintTests}` : "",
      s.mssGps ? `${is ? "besti GPS-hraði tímabilsins" : "season-best GPS speed"} ×${s.mssGps}` : "",
    ].filter(Boolean).join(", ");
    facts.push(`MAS: ${mas}.${top ? ` ${is ? "Topphraði" : "Top speed"}: ${top}.` : ""}`);
  }
  if (s.largest && s.smallest) {
    facts.push(is
      ? `Stærstur forði: ${s.largest.name} ${kmh1(s.largest.asrKmh, true)} km/klst · minnstur: ${s.smallest.name} ${kmh1(s.smallest.asrKmh, true)} km/klst.`
      : `Largest reserve: ${s.largest.name} ${kmh1(s.largest.asrKmh, false)} km/h · smallest: ${s.smallest.name} ${kmh1(s.smallest.asrKmh, false)} km/h.`);
  }
  return facts;
}
