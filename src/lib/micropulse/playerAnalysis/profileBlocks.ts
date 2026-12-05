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
import type { FieldTestLatest } from "./fieldTestSignals";

type Bi = { en: string; is: string };
const L = (b: Bi, is: boolean) => (is ? b.is : b.en);
const pct1 = (v: number, is: boolean) => (is ? v.toFixed(1).replace(".", ",") : v.toFixed(1));
const sec2 = (v: number, is: boolean) => (is ? v.toFixed(2).replace(".", ",") : v.toFixed(2));

// ── Running profile ─────────────────────────────────────────────────────────────
export type RunningProfile = { row: SquadAsrRow | null; medianAsr: number | null; withAsr: number; citation: string } | null;
export type BlockRead = { title: string; verdict: string; facts: string[]; rows: Array<[string, string]>; footnote: string };

/** Sprint-test methods (timing, start) and the 505 next to a 10 m split. */
const SPRINT_CITE = "Haugen & Buchheit 2016 (sprint tests)";
const COD505_CITE = "Nimphius 2016 · Stewart 2014 (505)";
const DEFICIT_CITE = "Nimphius 2016 (COD deficit)";

/** The sprint-test rows (10 m / 30 m) under the speed reserve, when tested. */
function sprintRows(field: FieldTestLatest | null | undefined, is: boolean): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (field?.sprint10) out.push([is ? "10 m sprettur" : "10 m sprint", `${sec2(field.sprint10.value, is)} s · ${field.sprint10.date}`]);
  if (field?.sprint30) out.push([is ? "30 m sprettur" : "30 m sprint", `${sec2(field.sprint30.value, is)} s · ${field.sprint30.date}`]);
  if (field?.split10to30) {
    const t = field.split10to30;
    out.push([is ? "Frá 10 að 30 m (hraðakaflinn)" : "10 → 30 m (the speed stretch)", `${sec2(t.value, is)} s (${sec2(t.sprint30, is)} − ${sec2(t.sprint10, is)}) · ${is ? "meðalhraði" : "average"} ${kmh1(t.kmh, is)} km/h · ${t.date}`]);
  }
  if (field?.codDeficit) {
    const d = field.codDeficit;
    out.push([is ? "Tími sem tapast í snúningi (505 − 10 m)" : "Time lost turning (505 − 10 m)", `${sec2(d.value, is)} s (${sec2(d.cod505, is)} − ${sec2(d.sprint10, is)}) · ${d.date}`]);
  }
  return out;
}

export function runningProfileRead(rp: RunningProfile, is: boolean, field: FieldTestLatest | null = null): BlockRead | null {
  const row = rp?.row ?? null;
  const sprints = sprintRows(field, is);
  if (!row && !sprints.length) return null;
  const title = is ? "Hlaupagerð" : "Running profile";
  const cites = [rp?.citation, field?.sprint10 || field?.sprint30 ? SPRINT_CITE : "", field?.codDeficit ? DEFICIT_CITE : ""].filter(Boolean).join(" · ");
  const footnote = is
    ? `Sömu tölur og í hraðaforðatöflu liðsins á Conditioning. Lýsandi, ekki dómur.${cites ? ` ${cites}` : ""}`
    : `The same numbers as the squad speed-reserve table on Conditioning. Descriptive, not a judgement.${cites ? ` ${cites}` : ""}`;
  if (!row || row.asrKmh == null) {
    const why = row?.missing ? L(MISSING_LABEL[row.missing], is) : (is ? "vantar MAS og topphraða" : "no MAS or top speed");
    return {
      title, footnote, rows: sprints,
      verdict: is ? `Enginn hraðaforði enn (${why}).` : `No speed reserve yet (${why}).`,
      facts: [
        row?.masKmh != null ? (is ? `MAS ${kmh1(row.masKmh, true)} km/klst.` : `MAS ${kmh1(row.masKmh, false)} km/h.`) : "",
        row?.mssKmh != null ? (is ? `Topphraði ${kmh1(row.mssKmh, true)} km/klst.` : `Top speed ${kmh1(row.mssKmh, false)} km/h.`) : "",
      ].filter(Boolean),
    };
  }
  const kind = row.profile ? L(row.profile, is) : null;
  const verdict = is
    ? `Hraðaforði ${kmh1(row.asrKmh, true)} km/klst.${kind ? ` (${kind})` : ""}`
    : `Speed reserve ${kmh1(row.asrKmh, false)} km/h${kind ? ` (${kind})` : ""}.`;
  const facts = [
    is ? `Topphraði ${kmh1(row.mssKmh, true)} − MAS ${kmh1(row.masKmh, true)} km/klst.` : `Top speed ${kmh1(row.mssKmh, false)} − MAS ${kmh1(row.masKmh, false)} km/h.`,
    rp?.medianAsr != null
      ? (is ? `Miðgildi liðsins ${kmh1(rp.medianAsr, true)} km/klst. (${rp.withAsr} leikmenn).` : `Squad median ${kmh1(rp.medianAsr, false)} km/h (${rp.withAsr} players).`)
      : "",
  ].filter(Boolean);
  const rows: Array<[string, string]> = [
    [is ? "MAS" : "MAS", `${kmh1(row.masKmh, is)} km/h${row.masLabel ? ` · ${L(row.masLabel, is)}` : ""}${row.masDate ? ` · ${row.masDate}` : ""}`],
    [is ? "Topphraði" : "Top speed", `${kmh1(row.mssKmh, is)} km/h · ${row.mssSource === "sprint_test" ? (is ? "sprettpróf" : "sprint test") : "GPS"}`],
    [is ? "25 / 50 / 75 % af forðanum" : "25 / 50 / 75 % of the reserve", `${kmh1(row.at25, is)} / ${kmh1(row.at50, is)} / ${kmh1(row.at75, is)} km/h`],
    ...sprints,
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

export function symmetryRead(v: SymmetryInput, is: boolean, field: FieldTestLatest | null = null): BlockRead | null {
  const rows: Array<[string, string]> = [];
  const big: string[] = [];
  let tests = 0;
  // 505: the gap between the left and right turn times (% of the slower side) — no line in the system, so number only.
  const cod = field?.cod505 ?? null;
  const codPct = cod ? (Math.abs(cod.left - cod.right) / Math.max(cod.left, cod.right)) * 100 : null;
  if (cod && codPct != null) {
    tests += 1;
    const quicker = cod.left === cod.right ? (is ? "jafnt" : "even") : cod.left < cod.right ? (is ? "snarari til vinstri" : "quicker off the left") : (is ? "snarari til hægri" : "quicker off the right");
    rows.push(["505", `${is ? "V" : "L"} ${sec2(cod.left, is)} · ${is ? "H" : "R"} ${sec2(cod.right, is)} s · ${pct1(codPct, is)} % · ${quicker} · ${cod.date}`]);
  }
  if (!v && !tests) return null;
  if (v?.cmj?.asymmetryPct != null) {
    tests += 1;
    rows.push([is ? "Stökk (CMJ)" : "Jump (CMJ)", `${pct1(Math.abs(v.cmj.asymmetryPct), is)} %${v.cmj.testDate ? ` · ${v.cmj.testDate}` : ""}`]);
  }
  for (const t of v?.limbStrength ?? []) {
    if (t.asymmetryPct == null) continue;
    tests += 1;
    const word = STATUS_WORD[t.status];
    rows.push([t.label, `${pct1(Math.abs(t.asymmetryPct), is)} %${word ? ` · ${L(word, is)}` : ""}${t.testDate ? ` · ${t.testDate}` : ""}`]);
    if (t.status === "FLAG") big.push(`${t.label} (${pct1(Math.abs(t.asymmetryPct), is)} %)`);
  }
  if (!tests) return null;
  const limbTests = (v?.limbStrength ?? []).filter((t) => t.asymmetryPct != null).length;
  const verdict = big.length
    ? (is ? `Meiri munur á milli hliða: ${big.join(", ")}.` : `Larger left–right gap: ${big.join(", ")}.`)
    : limbTests
      ? (is ? `Ekkert styrkpróf yfir 15 % mun á milli hliða (${limbTests} próf).` : `No strength test over a 15 % left–right gap (${limbTests} tests).`)
      : codPct != null && v?.cmj?.asymmetryPct == null
        ? (is ? `Munur á milli hliða í 505: ${pct1(codPct, true)} %.` : `Left–right gap on the 505: ${pct1(codPct, false)} %.`)
        : (is ? "Munur á milli hliða í stökkprófi." : "Left–right gap on the jump test.");
  return {
    title: is ? "Jafnvægi vinstri og hægri" : "Left–right balance",
    verdict,
    facts: [],
    rows,
    footnote: (is
      ? "Styrkprófin með 10–15 % línunni (Parkinson 2021); stökk og 505 sýna töluna eina (engin lína skráð). Engin samsett tala. Frammistöðulestur — læknisfræðilegi lesturinn er í RTP."
      : "Strength tests against the 10–15 % line (Parkinson 2021); the jump and the 505 show the number only (no line on file). No combined number. A performance read — the medical read is in RTP.")
      + (cod ? ` ${COD505_CITE}` : ""),
  };
}
