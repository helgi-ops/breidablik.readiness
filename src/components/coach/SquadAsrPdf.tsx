/**
 * PDF of the squad speed reserve (Conditioning) — every active player's ASR (top speed − MAS) on paper.
 *
 * Layered read, same words as the card (squadAsrText.ts): <Verdict> (one rule-based sentence) → <FactRow>
 * (with a reserve, squad median, missing, MAS test) + the plain facts with every name → the full table.
 * `SquadAsrTable` / `SquadAsrHubSection` are reused by the Periodization Hub PDF (PeriodizationHubPdf.tsx).
 * Rules only, no AI. No colour on the reserve — shown, never judged. Descriptive — never the readiness colour.
 *
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx).
 */

import { Document, Text, View } from "@react-pdf/renderer";
import type { SquadAsrRead } from "@/lib/micropulse/load/squadAsr";
import {
  ASR_TIP, CONF_LABEL, MISSING_LABEL, SQUAD_ASR_TITLE, fmtAsrDate, kmh1, squadAsrFacts, squadAsrVerdict,
} from "@/lib/micropulse/load/squadAsrText";
import { BrandPage, Bullets, C, FactRow, Provenance, Section, Table, Verdict, clean, fb, fh, fileSafe, renderPdfBlob, saveBlob, type Col } from "@/components/pdf/brand";

type Lang = "EN" | "IS";
type Bi = { en: string; is: string };

/** A number with a small source line under it. */
function Two({ top, sub }: { top: string; sub?: string }) {
  return (
    <View style={{ alignItems: "flex-end" }}>
      <Text style={[fb(400), { fontSize: 8.5 }]}>{clean(top)}</Text>
      {sub ? <Text style={[fb(400), { fontSize: 6.75, color: C.mute, marginTop: 1 }]}>{clean(sub)}</Text> : null}
    </View>
  );
}

/** The squad table (one row per active player, sorted by reserve, players without a number last with the
 *  reason). Shared by this PDF and the Periodization Hub PDF so the two print the same table. */
export function SquadAsrTable({ d, lang, size = 8.5, compact = false }: { d: SquadAsrRead; lang: Lang; size?: number; compact?: boolean }) {
  const IS = lang === "IS";
  const t = (b: Bi) => (IS ? b.is : b.en);
  // Narrow (portrait) table: when every MAS comes from one test, the facts above already name it — the row
  // keeps only the date so it stays on one line. Mixed tests keep the test name on every row.
  const oneTest = compact && d.summary.masTests.length === 1;
  const cols: Col[] = [
    { label: IS ? "Leikmaður" : "Player", flex: 2.2 },
    { label: IS ? "MAS (km/klst)" : "MAS (km/h)", flex: 1.8, align: "right" },
    { label: IS ? "Topphraði" : "Top speed", flex: 1.1, align: "right" },
    { label: IS ? "Hraðaforði" : "Reserve", flex: 1.3, align: "right", strong: true },
    { label: "25 %", flex: 0.8, align: "right" },
    { label: "50 %", flex: 0.8, align: "right" },
    { label: "75 %", flex: 0.8, align: "right" },
    { label: IS ? "Í liðinu" : "In squad", flex: 2 },
    { label: IS ? "Traust" : "Confidence", flex: 1 },
  ];
  const rows = d.rows.map((r) => {
    const mas = r.masKmh != null
      ? <Two top={`${r.masEstimated ? "≈ " : ""}${kmh1(r.masKmh, IS)}`} sub={r.masLabel ? (oneTest ? fmtAsrDate(r.masDate, IS) || undefined : `${t(r.masLabel)}${r.masDate ? ` · ${fmtAsrDate(r.masDate, IS)}` : ""}`) : undefined} />
      : "-";
    const mss = r.mssKmh != null
      ? <Two top={kmh1(r.mssKmh, IS)} sub={r.mssSource === "sprint_test" ? (IS ? "sprettpróf" : "sprint test") : "GPS"} />
      : "-";
    if (r.asrKmh == null) {
      // The reason, in plain (not bold) text — it is not a number.
      const why = <Text style={[fb(400), { fontSize: size - 0.5, color: C.mute }]}>{clean(r.missing ? t(MISSING_LABEL[r.missing]) : "")}</Text>;
      return [r.name, mas, mss, why, "", "", "", "", ""];
    }
    return [
      r.name, mas, mss, kmh1(r.asrKmh, IS), kmh1(r.at25, IS), kmh1(r.at50, IS), kmh1(r.at75, IS),
      r.profile ? t(r.profile).split(" — ")[0] : "", r.confidence ? t(CONF_LABEL[r.confidence]) : "",
    ];
  });

  return <Table cols={cols} rows={rows} size={size} dense />;
}

/** The speed-reserve block inside the Periodization Hub PDF: the sentence, the plain facts, the table. The hub
 *  PDF has its own verdict at the top, so the sentence here is a bold line, not a second Verdict box. */
export function SquadAsrHubSection({ d, lang }: { d: SquadAsrRead; lang: Lang }) {
  const IS = lang === "IS";
  const t = (b: Bi) => (IS ? b.is : b.en);
  return (
    <Section title={IS ? "Hraðaforði liðsins (ASR)" : "Squad speed reserve (ASR)"} hint={IS ? "Topphraði mínus MAS — hlaupahraðinn yfir MAS fyrir hvern leikmann. Raðað eftir hraðaforða. Allar tölur í km/klst." : "Top speed minus MAS — each player's running speeds above MAS. Sorted by speed reserve. All values in km/h."}>
      <View wrap={false}>
        <Text style={[fh(700), { fontSize: 10.5, lineHeight: 1.3, marginBottom: 4 }]}>{clean(squadAsrVerdict(d.summary, IS))}</Text>
        <Bullets items={squadAsrFacts(d.summary, IS, 99)} size={8.25} />
      </View>
      <View style={{ marginTop: 4 }}>
        <SquadAsrTable d={d} lang={lang} size={7.75} compact />
      </View>
      <Provenance>{`${t(ASR_TIP)} ${t(d.caveat)} ${d.citation}`}</Provenance>
    </Section>
  );
}

export function SquadAsrDoc({ d, teamName, lang }: { d: SquadAsrRead; teamName: string | null; lang: Lang }) {
  const IS = lang === "IS";
  const t = (b: Bi) => (IS ? b.is : b.en);
  const s = d.summary;
  const today = fmtAsrDate(new Date().toISOString().slice(0, 10), IS);
  const missingN = s.missing.no_mas.length + s.missing.no_mss.length + s.missing.mss_not_above_mas.length;
  const mainTest = s.masTests[0];
  const conf = (["high", "medium", "low"] as const)
    .map((k) => [k, d.rows.filter((r) => r.confidence === k).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${t(CONF_LABEL[k])} ×${n}`).join(", ");

  return (
    <Document title={`${t(SQUAD_ASR_TITLE)}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={IS ? "Hraðaforði" : "Speed reserve"}
        context={teamName ?? undefined}
        title={t(SQUAD_ASR_TITLE)}
        kicker={IS ? "Þrek" : "Conditioning"}
        subtitle={`${teamName ? `${teamName} · ` : ""}${today}`}
        orientation="landscape"
        note={IS ? "Lýsandi þrek-samhengi — snertir aldrei readiness-litinn eða dagsáætlunina." : "Descriptive conditioning context — never the readiness colour or the daily plan."}
      >
        <Verdict
          label={IS ? "Hraðaforði (ASR)" : "Speed reserve (ASR)"}
          headline={squadAsrVerdict(s, IS)}
          confidence={conf ? `${IS ? "Traust" : "Confidence"}: ${conf}` : undefined}
        />
        <FactRow facts={[
          { value: `${s.withAsr} / ${s.players}`, label: IS ? "með hraðaforða" : "with a speed reserve" },
          { value: s.medianAsr != null ? `${kmh1(s.medianAsr, IS)} km/${IS ? "klst" : "h"}` : "-", label: IS ? "miðgildi liðsins" : "squad median", sub: s.minAsr != null ? `${kmh1(s.minAsr, IS)}–${kmh1(s.maxAsr, IS)}` : undefined },
          { value: String(missingN), label: IS ? "vantar tölu" : "without a number", sub: IS ? "sjá nöfn hér að neðan" : "names below" },
          { value: mainTest ? `${mainTest.n}×` : "-", label: mainTest ? t(mainTest.label) : (IS ? "ekkert MAS-próf" : "no MAS test"), sub: mainTest?.latestDate ? `${IS ? "nýjast" : "latest"} ${fmtAsrDate(mainTest.latestDate, IS)}` : undefined },
        ]} />
        <Bullets items={squadAsrFacts(s, IS, 99)} />

        <Section title={IS ? "Allir leikmenn" : "All players"} hint={IS ? "Raðað eftir hraðaforða. Allar tölur í km/klst." : "Sorted by speed reserve. All values in km/h."} mt={8}>
          <SquadAsrTable d={d} lang={lang} />
        </Section>

        <Provenance>{`${t(ASR_TIP)} ${t(d.caveat)}`}</Provenance>
        <Provenance>{d.citation}</Provenance>
      </BrandPage>
    </Document>
  );
}

export async function downloadSquadAsrPdf(d: SquadAsrRead, teamName: string | null, lang: Lang) {
  const blob = await renderPdfBlob(() => <SquadAsrDoc d={d} teamName={teamName} lang={lang} />);
  const name = `${teamName ?? "team"} ${lang === "IS" ? "hradafordi" : "speed reserve"} ${new Date().toISOString().slice(0, 10)}`;
  saveBlob(blob, `${fileSafe(name).toLowerCase()}.pdf`);
}
