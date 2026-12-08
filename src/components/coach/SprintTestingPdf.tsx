/**
 * PDF of the Sprint testing page (2026-12-08): one team sheet for a test day.
 *
 * Layered read, same words as the screen (sprintDay.ts): <Verdict> (rule-based) → <FactRow> (squad medians) → the
 * plain facts → one row per player → how it is worked out. A test result, never a readiness colour: no traffic-light
 * tone anywhere. Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx).
 */
import { Document } from "@react-pdf/renderer";
import { POSITION_RESEARCH, PROFILE_LABEL, fmtS, sprintDate, vsOwnText, vsPositionText, type SprintDay } from "@/lib/micropulse/sprintTesting/sprintDay";
import { Body, BrandPage, Bullets, FactRow, Section, Table, Verdict, fileSafe, renderPdfBlob, saveBlob, type Col } from "@/components/pdf/brand";

// "Anton L." already ends the sentence: never print "Anton L..".
const endDot = (x: string) => (x.endsWith(".") ? x : `${x}.`);

export function SprintTestingDoc({ d, teamName, lang }: { d: SprintDay; teamName: string | null; lang: "EN" | "IS" }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: { en: string; is: string }) => (is ? b.is : b.en);
  const title = T("Sprint testing", "Sprettpróf");
  const day = d.date ? sprintDate(d.date, is) : "";
  const cols: Col[] = [
    { label: "#", flex: 0.4, align: "right" },
    { label: T("Player", "Leikmaður"), flex: 2.0 },
    { label: "10 m", flex: 0.8, align: "right" },
    { label: "10–30 m", flex: 0.9, align: "right" },
    { label: "30 m", flex: 0.8, align: "right", strong: true },
    { label: T("vs own", "Miðað við eigið"), flex: 1.9 },
    { label: T("vs position", "Miðað við stöðu"), flex: 2.0 },
    { label: T("Profile", "Snið"), flex: 1.3 },
  ];
  const rows = d.players.map((p) => [
    p.rank.thirty != null ? String(p.rank.thirty) : "-",
    p.name,
    fmtS(p.ten, is),
    p.flying != null ? `${fmtS(p.flying, is)}` : "-",
    fmtS(p.thirty, is),
    vsOwnText(p.vsOwn, is),
    vsPositionText(p, is),
    p.profile ? L(PROFILE_LABEL[p.profile.kind]) : "-",
  ]);
  return (
    <Document title={`${title}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={title}
        context={teamName ?? undefined}
        title={title}
        kicker={T("Assessments", "Mælingar")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${day}`}
        note={T("A test result, never the readiness colour. Descriptive: it steers no plan.", "Niðurstaða prófs, aldrei readiness-liturinn. Lýsing: stýrir engu plani.")}
      >
        <Verdict label={T("Rules compute - not AI", "Reglur reikna - ekki AI")} headline={L(d.verdict)} confidence={L(d.confidence)} />
        <FactRow facts={[
          { value: `${fmtS(d.medians.ten, is)} s`, label: T("10 m, squad median", "10 m, miðgildi hóps"), sub: T("Acceleration", "Hröðun") },
          { value: `${fmtS(d.medians.flying, is)} s`, label: T("10–30 m, squad median", "10–30 m, miðgildi hóps"), sub: T("Speed, same run", "Hraði, sama hlaup") },
          { value: `${fmtS(d.medians.thirty, is)} s`, label: T("30 m, squad median", "30 m, miðgildi hóps"), sub: `${d.tested} ${T("of", "af")} ${d.rosterCount} ${T("tested", "prófaðir")}` },
        ]} />
        {d.facts.length ? <Bullets items={d.facts.map(L)} /> : null}
        <Section title={T("The squad, fastest 30 m first", "Hópurinn, hraðasti 30 m fyrst")} hint={T("10 m and 10–30 m from the same run. Change of 3% or more = more than test noise (Altmann 2019).", "10 m og 10–30 m úr sama hlaupi. Breyting um 3% eða meira = meira en prófskekkja (Altmann 2019).")} mt={4}>
          <Table cols={cols} rows={rows} size={8.25} dense />
        </Section>
        {d.untested.length ? <Body size={8} mt={4}>{`${T("Not tested this day", "Ekki prófaðir þennan dag")} (${d.untested.length}): ${endDot(d.untested.join(", "))}`}</Body> : null}
        {d.byPosition.length ? (
          <Section title={T("By position", "Eftir leikstöðu")} hint={T("Medians of the players who ran this day. Small groups move a lot with one player.", "Miðgildi þeirra sem hlupu þennan dag. Litlir hópar hreyfast mikið með einum leikmanni.")} mt={6} wrap={false}>
            <Table
              cols={[
                { label: T("Group", "Hópur"), flex: 2.2 },
                { label: T("Ran", "Hlupu"), flex: 0.6, align: "right" },
                { label: "10 m", flex: 0.8, align: "right" },
                { label: "10–30 m", flex: 0.9, align: "right" },
                { label: "30 m", flex: 0.8, align: "right", strong: true },
              ]}
              rows={d.byPosition.map((g) => [L(g.label), String(g.n), fmtS(g.ten, is), fmtS(g.flying, is), fmtS(g.thirty, is)])}
              size={8.25}
              dense
            />
            <Body size={8} mt={3}>{L(POSITION_RESEARCH)}</Body>
          </Section>
        ) : null}
        <Section title={T("How it is worked out", "Hvernig þetta er reiknað")}>
          <Bullets items={d.method.map(L)} size={8} />
        </Section>
      </BrandPage>
    </Document>
  );
}

export async function downloadSprintTestingPdf(d: SprintDay, teamName: string | null, lang: "EN" | "IS") {
  const blob = await renderPdfBlob(() => <SprintTestingDoc d={d} teamName={teamName} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${teamName ?? "team"} ${lang === "IS" ? "sprettprof" : "sprint testing"} ${d.date ?? ""}`).toLowerCase()}.pdf`);
}
