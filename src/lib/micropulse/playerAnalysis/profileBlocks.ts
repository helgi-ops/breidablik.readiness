/**
 * Total Player Analysis side blocks (2026-11-30) — "Running profile" and "Left–right balance".
 * Pure, client-safe words + rows, one source for the page and the PDF so they say the same thing.
 *
 * Shown, not judged: no traffic-light colour on a descriptive value. The left–right words reuse the
 * status every VALD limb test already carries (the common 10–15 % line, Parkinson 2021); CMJ has no
 * such line in the system, so it shows the number only. PERFORMANCE read — the medical read of the
 * same tests stays in RTP; nothing here touches the readiness colour.
 */

import type { SquadAsrRow } from "@/lib/micropulse/load/squadAsr";
import { MISSING_LABEL, kmh1 } from "@/lib/micropulse/load/squadAsrText";
import type { RtpCmj, RtpLimbStrengthTest } from "@/lib/micropulse/rtp/types";

type Bi = { en: string; is: string };
const L = (b: Bi, is: boolean) => (is ? b.is : b.en);
const pct1 = (v: number, is: boolean) => (is ? v.toFixed(1).replace(".", ",") : v.toFixed(1));

// ── Running profile ─────────────────────────────────────────────────────────────
export type RunningProfile = { row: SquadAsrRow | null; medianAsr: number | null; withAsr: number; citation: string } | null;
export type BlockRead = { title: string; verdict: string; facts: string[]; rows: Array<[string, string]>; footnote: string };

export function runningProfileRead(rp: RunningProfile, is: boolean): BlockRead | null {
  const row = rp?.row;
  if (!rp || !row) return null;
  const title = is ? "Hlaupagerð" : "Running profile";
  const footnote = is
    ? `Sömu tölur og í hraðaforðatöflu liðsins á Conditioning. Lýsandi, ekki dómur. ${rp.citation}`
    : `The same numbers as the squad speed-reserve table on Conditioning. Descriptive, not a judgement. ${rp.citation}`;
  if (row.asrKmh == null) {
    const why = row.missing ? L(MISSING_LABEL[row.missing], is) : (is ? "vantar gögn" : "data missing");
    return {
      title, footnote, rows: [],
      verdict: is ? `Enginn hraðaforði enn (${why}).` : `No speed reserve yet (${why}).`,
      facts: [
        row.masKmh != null ? (is ? `MAS ${kmh1(row.masKmh, true)} km/klst.` : `MAS ${kmh1(row.masKmh, false)} km/h.`) : "",
        row.mssKmh != null ? (is ? `Topphraði ${kmh1(row.mssKmh, true)} km/klst.` : `Top speed ${kmh1(row.mssKmh, false)} km/h.`) : "",
      ].filter(Boolean),
    };
  }
  const kind = row.profile ? L(row.profile, is) : null;
  const verdict = is
    ? `Hraðaforði ${kmh1(row.asrKmh, true)} km/klst.${kind ? ` (${kind})` : ""}`
    : `Speed reserve ${kmh1(row.asrKmh, false)} km/h${kind ? ` (${kind})` : ""}.`;
  const facts = [
    is ? `Topphraði ${kmh1(row.mssKmh, true)} − MAS ${kmh1(row.masKmh, true)} km/klst.` : `Top speed ${kmh1(row.mssKmh, false)} − MAS ${kmh1(row.masKmh, false)} km/h.`,
    rp.medianAsr != null
      ? (is ? `Miðgildi liðsins ${kmh1(rp.medianAsr, true)} km/klst. (${rp.withAsr} leikmenn).` : `Squad median ${kmh1(rp.medianAsr, false)} km/h (${rp.withAsr} players).`)
      : "",
  ].filter(Boolean);
  const rows: Array<[string, string]> = [
    [is ? "MAS" : "MAS", `${kmh1(row.masKmh, is)} km/h${row.masLabel ? ` · ${L(row.masLabel, is)}` : ""}${row.masDate ? ` · ${row.masDate}` : ""}`],
    [is ? "Topphraði" : "Top speed", `${kmh1(row.mssKmh, is)} km/h · ${row.mssSource === "sprint_test" ? (is ? "sprettpróf" : "sprint test") : "GPS"}`],
    [is ? "25 / 50 / 75 % af forðanum" : "25 / 50 / 75 % of the reserve", `${kmh1(row.at25, is)} / ${kmh1(row.at50, is)} / ${kmh1(row.at75, is)} km/h`],
  ];
  return { title, verdict, facts, rows, footnote };
}

// ── Left–right balance ──────────────────────────────────────────────────────────
export type SymmetryInput = { cmj: RtpCmj | null; limbStrength: RtpLimbStrengthTest[] } | null;

const STATUS_WORD: Record<string, Bi> = {
  PASS: { en: "under 10 %", is: "undir 10 %" },
  CAUTION: { en: "10–15 %", is: "10–15 %" },
  FLAG: { en: "over 15 %", is: "yfir 15 %" },
};

export function symmetryRead(v: SymmetryInput, is: boolean): BlockRead | null {
  if (!v) return null;
  const rows: Array<[string, string]> = [];
  const big: string[] = [];
  let tests = 0;
  if (v.cmj?.asymmetryPct != null) {
    tests += 1;
    rows.push([is ? "Stökk (CMJ)" : "Jump (CMJ)", `${pct1(Math.abs(v.cmj.asymmetryPct), is)} %${v.cmj.testDate ? ` · ${v.cmj.testDate}` : ""}`]);
  }
  for (const t of v.limbStrength) {
    if (t.asymmetryPct == null) continue;
    tests += 1;
    const word = STATUS_WORD[t.status];
    rows.push([t.label, `${pct1(Math.abs(t.asymmetryPct), is)} %${word ? ` · ${L(word, is)}` : ""}${t.testDate ? ` · ${t.testDate}` : ""}`]);
    if (t.status === "FLAG") big.push(`${t.label} (${pct1(Math.abs(t.asymmetryPct), is)} %)`);
  }
  if (!tests) return null;
  const limbTests = v.limbStrength.filter((t) => t.asymmetryPct != null).length;
  const verdict = big.length
    ? (is ? `Meiri munur á milli hliða: ${big.join(", ")}.` : `Larger left–right gap: ${big.join(", ")}.`)
    : limbTests
      ? (is ? `Ekkert styrkpróf yfir 15 % mun á milli hliða (${limbTests} próf).` : `No strength test over a 15 % left–right gap (${limbTests} tests).`)
      : (is ? "Munur á milli hliða í stökkprófi." : "Left–right gap on the jump test.");
  return {
    title: is ? "Jafnvægi vinstri og hægri" : "Left–right balance",
    verdict,
    facts: [],
    rows,
    footnote: is
      ? "Hvert próf með sínu viðmiði (10–15 % línan, Parkinson 2021); engin samsett tala. Frammistöðulestur — læknisfræðilegi lesturinn er í RTP."
      : "Each test against its own line (the 10–15 % line, Parkinson 2021); no combined number. A performance read — the medical read is in RTP.",
  };
}
