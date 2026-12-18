/**
 * The retest outcome report as a PDF (roadmap 2027, item 1): one page for the team, or the same counts without
 * player names to show other clubs with the club's consent.
 *
 * Layered read: <Verdict> (how many improved beyond the test's noise, with confidence) → <FactRow> (the four counts)
 * → the plain facts → tables by goal and by jump style → (team copy) each player → the noise of each test and where it
 * comes from. Rules, not AI; shown only, never the readiness colour.
 *
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx).
 */

import { Document } from "@react-pdf/renderer";
import { BrandPage, Bullets, FactRow, Provenance, Section, Table, Verdict, clean, fileSafe, renderPdfBlob, saveBlob, type Tone } from "@/components/pdf/brand";
import { BUCKET_LABEL, NOISE_SOURCE_LABEL, type GroupRow, type OutcomeBucket, type OutcomeReport } from "@/lib/micropulse/testProfile/outcomeReport";
import type { Bi } from "@/lib/micropulse/testProfile";

type Lang = "EN" | "IS";
export type OutcomeReportPdfData = { report: OutcomeReport; teamName: string | null; rule: Bi; citations: readonly string[] };

const BUCKETS: OutcomeBucket[] = ["improved", "partly", "no_change", "worse", "waiting"];
const fmtDate = (iso: string, lang: Lang) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

export function GoalOutcomeReportDoc({ d, lang }: { d: OutcomeReportPdfData; lang: Lang }) {
  const IS = lang === "IS";
  const L = (b: Bi) => clean(IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const r = d.report;
  const tone: Tone = r.tone;
  const judged = r.totals.improved + r.totals.partly + r.totals.no_change + r.totals.worse;
  const label = judged ? T("Retest outcome", "Niðurstaða endurprófa") : T("Waiting for the retest", "Bíður endurprófs");

  const groupCols = [
    { label: "", flex: 2.2, strong: true },
    { label: T("Goals", "Markmið"), width: 44, align: "right" as const },
    ...BUCKETS.map((b) => ({ label: L(BUCKET_LABEL[b]), width: 58, align: "right" as const })),
  ];
  const groupRows = (gs: GroupRow[]) => gs.map((g) => [L(g.label), String(g.goals), ...BUCKETS.map((b) => (g[b] ? String(g[b]) : "-"))]);
  const totalRow = (gs: GroupRow[]) => (gs.length > 1 ? [[T("All", "Öll"), String(r.totals.goals), ...BUCKETS.map((b) => (r.totals[b] ? String(r.totals[b]) : "-"))]] : []);

  const context = r.anonymous ? T("Without player names", "Án nafna leikmanna") : d.teamName ?? undefined;
  const note = r.anonymous
    ? T("No player names. Shared with the club's consent. Rules, not AI; never the readiness colour.", "Án nafna leikmanna. Deilt með samþykki félagsins. Reglur, ekki gervigreind; aldrei litur dagsins.")
    : T("Rules, not AI. Shown only: never a plan change, never the readiness colour.", "Reglur, ekki gervigreind. Aðeins sýnt: breytir aldrei plani né lit dagsins.");

  return (
    <Document title={T("Goal outcomes from the retests", "Árangur markmiða úr endurprófum")} author="MicroPulse">
      <BrandPage
        doc={T("Retest outcomes", "Árangur endurprófa")}
        context={context}
        title={T("Goal outcomes from the retests", "Árangur markmiða úr endurprófum")}
        kicker={r.anonymous ? T("Club example · no names", "Dæmi frá félagi · án nafna") : d.teamName ?? undefined}
        subtitle={`${T("Goals running or finished in the last 90 days", "Markmið í gangi eða kláruð síðustu 90 daga")} · ${fmtDate(r.today, lang)}`}
        note={note}
      >
        <Verdict tone={tone} label={label} headline={L(r.verdict)} confidence={L(r.confidence)} />
        <FactRow facts={[
          { value: judged ? `${r.totals.improved}/${judged}` : "-", label: T("Improved beyond noise", "Bættu sig umfram sveiflu"), sub: T("Most of the goal's own tests a real change", "Flest próf markmiðsins raunveruleg breyting"), tone: judged ? tone : undefined },
          { value: String(r.totals.partly), label: L(BUCKET_LABEL.partly), sub: T("Some tests moved, not all beyond noise", "Sum próf hreyfðust, ekki öll umfram sveiflu") },
          { value: String(r.totals.no_change + r.totals.worse), label: T("No real change or down", "Engin breyting eða lækkun"), sub: `${r.totals.worse} ${T("went down", "lækkuðu")}` },
          { value: String(r.totals.waiting), label: T("Waiting for a retest", "Bíða endurprófs"), sub: [
            r.retestWindow ? `${T("Window", "Gluggi")} ${fmtDate(r.retestWindow.from, lang)} - ${fmtDate(r.retestWindow.to, lang)}` : null,
            r.totals.no_baseline ? `${r.totals.no_baseline} ${T("without a baseline", "án grunnprófs")}` : null,
          ].filter(Boolean).join(" · ") || undefined },
        ]} />
        {r.facts.length ? <Bullets items={r.facts.map(L)} /> : null}

        {r.byGoal.length ? (
          <Section title={T("By goal", "Eftir markmiði")} hint={T("Each goal is judged on its own tests", "Hvert markmið er metið á eigin prófum")}>
            <Table dense cols={groupCols} rows={[...groupRows(r.byGoal), ...totalRow(r.byGoal)]} />
          </Section>
        ) : null}
        {r.byStyle.length ? (
          <Section title={T("By how they jump", "Eftir stökkstíl")} hint={T("The latest jump against the squad's thirds", "Nýjasta stökk á móti þriðjungum hópsins")}>
            <Table dense cols={groupCols} rows={[...groupRows(r.byStyle), ...totalRow(r.byStyle)]} />
          </Section>
        ) : null}

        {!r.anonymous && r.players.length ? (
          <Section break title={T("Each player", "Hver leikmaður")}>
            <Table dense size={8} cols={[
              { label: T("Player", "Leikmaður"), flex: 1.4, strong: true },
              { label: T("Goal", "Markmið"), flex: 1.1 },
              { label: T("Outcome", "Niðurstaða"), flex: 1.5 },
              { label: T("The goal's tests", "Próf markmiðsins"), flex: 2.2 },
              { label: T("Jump style", "Stökkstíll"), flex: 1.1 },
            ]} rows={r.players.map((p) => [p.name, L(p.goal), L(p.outcome), p.change ? L(p.change) : "-", p.style ? L(p.style) : "-"])} />
          </Section>
        ) : null}

        {r.noise.length ? (
          <Section wrap={false} title={T("The noise of each test", "Sveifla hvers prófs")} hint={T("Twice the noise or more = a real change", "Tvöföld sveifla eða meira = raunveruleg breyting")}>
            <Table dense size={8} cols={[
              { label: T("Test", "Próf"), flex: 2.2 },
              { label: T("Noise", "Sveifla"), width: 52, align: "right" },
              { label: T("Real change from", "Raunveruleg frá"), width: 80, align: "right" },
              { label: T("Where it comes from", "Hvaðan"), flex: 1.8 },
            ]} rows={r.noise.map((n) => [L(n.label), `±${IS ? String(n.tePct).replace(".", ",") : n.tePct}%`, `${IS ? String(Math.round(n.tePct * 20) / 10).replace(".", ",") : Math.round(n.tePct * 20) / 10}%`, L(NOISE_SOURCE_LABEL(n))])} />
          </Section>
        ) : null}

        <Provenance>
          {`${L(d.rule)}${r.leftOut ? ` ${T(`${r.leftOut} goal${r.leftOut === 1 ? "" : "s"} (braking, jump, strength + power) keep the goal page's fixed marks and are not counted here.`, `${r.leftOut} markmið (hemlun, stökk, styrkur + kraftur) halda föstum viðmiðum markmiðasíðunnar og eru ekki talin hér.`)}` : ""} ${T("Sources", "Heimildir")}: ${d.citations.join(", ")}.`}
        </Provenance>
      </BrandPage>
    </Document>
  );
}

export async function downloadGoalOutcomeReportPdf(d: OutcomeReportPdfData, lang: Lang) {
  const blob = await renderPdfBlob(() => <GoalOutcomeReportDoc d={d} lang={lang} />);
  const base = d.report.anonymous ? "retest outcomes no names" : `${d.teamName ?? "team"} retest outcomes`;
  saveBlob(blob, `${fileSafe(`${base} ${d.report.today}`).toLowerCase()}.pdf`);
}
