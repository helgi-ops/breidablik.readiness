"use client";

/**
 * "Test vs pitch" as a PDF (roadmap 2027, item 7): does the strength show on the pitch? The same read as the tab on
 * /coach/goal-requests (TestVsPitchPanel), printed for the team.
 *
 * Layered read: <Verdict> (how many are tests-ahead / pitch-ahead, with confidence) → <FactRow> (the counts) → the
 * named facts → the squad map and each group with what it usually calls for, confidence and the nearest step → every
 * number and the method on the last page. Rules, not AI. Shown only: never the readiness colour, never a plan change.
 * No traffic-light colours (this is no verdict on the player): the two groups the page is about wear the cobalt accent.
 *
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx).
 */

import { Document, G, Svg, Circle, Line, Rect, Text, View } from "@react-pdf/renderer";
import { BrandPage, Bullets, C, Card, FactRow, Provenance, Section, Table, Verdict, clean, fb, fileSafe, renderPdfBlob, saveBlob } from "@/components/pdf/brand";
import {
  GROUP_FOCUS, GROUP_LABEL, MEASURE, PITCH_KEYS, TEST_KEYS, THIRD_LABEL,
  type Bi, type PitchKey, type TestKey, type TvpGroup, type TvpPlayer, type TvpTeamRead,
} from "@/lib/micropulse/testVsPitch";

type Lang = "EN" | "IS";
export type TestVsPitchPdfData = TvpTeamRead & { today: string; teamName: string | null };

const ORDER: TvpGroup[] = ["gym_ahead", "pitch_ahead", "both_low", "both_high", "in_line"];
const DOT: Record<TvpGroup, { fill: string; stroke: string }> = {
  gym_ahead: { fill: C.cobalt, stroke: C.cobalt },
  pitch_ahead: { fill: "#ffffff", stroke: C.cobalt },
  both_low: { fill: "#94a3b8", stroke: "#94a3b8" },
  both_high: { fill: C.ink, stroke: C.ink },
  in_line: { fill: "#cbd5e1", stroke: "#cbd5e1" },
};
const CONF: Record<NonNullable<TvpPlayer["confidence"]>, Bi> = {
  good: { en: "good", is: "góð" }, moderate: { en: "moderate", is: "miðlungs" }, low: { en: "low", is: "lítil" },
};
const THIRD_SHORT: Record<keyof typeof THIRD_LABEL, Bi> = { top: { en: "top", is: "efsti" }, middle: { en: "middle", is: "mið" }, bottom: { en: "bottom", is: "neðsti" } };
const fmtShort = (iso: string, lang: Lang) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { day: "numeric", month: "short" });
const fmtDate = (iso: string, lang: Lang) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

export function TestVsPitchDoc({ d, lang }: { d: TestVsPitchPdfData; lang: Lang }) {
  const IS = lang === "IS";
  const L = (b: Bi) => clean(IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const num = (v: number, dg: number) => (IS ? v.toFixed(dg).replace(".", ",") : v.toFixed(dg));
  const read = d.players.filter((p) => p.group);
  const notRead = d.players.filter((p) => !p.group);
  const named = d.counts.gym_ahead + d.counts.pitch_ahead;

  return (
    <Document title={T("Test vs pitch", "Próf á móti velli")} author="MicroPulse">
      <BrandPage
        doc={T("Test vs pitch", "Próf á móti velli")}
        context={d.teamName ?? undefined}
        title={T("Does the strength show on the pitch?", "Sést styrkurinn á vellinum?")}
        kicker={d.teamName ?? undefined}
        subtitle={`${T("Jump and pull tests beside GPS peaks, as a place in the squad", "Stökk- og togpróf við hlið GPS-toppa, sem staða í hópnum")} · ${fmtDate(d.today, lang)}`}
        note={T("Rules, not AI. Shown only: never the readiness colour, never a plan change. A place in the squad is a comparison, not a standard.",
          "Reglur, ekki gervigreind. Aðeins sýnt: aldrei litur dagsins, aldrei breyting á plani. Staða í hópnum er samanburður, ekki viðmið.")}
      >
        <Verdict tone={named ? "cobalt" : "neutral"} label={T("Test vs pitch", "Próf á móti velli")} headline={L(d.verdict)} body={L(d.confidence)} />
        <FactRow facts={[
          { value: String(d.counts.gym_ahead), label: T("Tests ahead", "Prófin á undan"), sub: T("Top third in tests, bottom third on the pitch", "Efsti þriðjungur í prófum, neðsti á vellinum"), tone: d.counts.gym_ahead ? "cobalt" : undefined },
          { value: String(d.counts.pitch_ahead), label: T("Pitch ahead", "Völlurinn á undan"), sub: T("Top third on the pitch, bottom third in tests", "Efsti þriðjungur á vellinum, neðsti í prófum"), tone: d.counts.pitch_ahead ? "cobalt" : undefined },
          { value: String(d.counts.both_low), label: L(GROUP_LABEL.both_low), sub: T("Bottom third on both sides", "Neðsti þriðjungur báðum megin") },
          { value: `${d.read}/${d.players.length}`, label: T("Players read", "Leikmenn lesnir"), sub: notRead.length ? T(`${notRead.length} without a test or enough GPS`, `${notRead.length} án prófs eða nægra GPS-gagna`) : T("Goalkeepers left out", "Markmenn ekki með") },
        ]} />
        {d.facts.length ? <Bullets items={d.facts.map(L)} /> : null}

        {read.length ? (
          <Section wrap={false} title={T("The squad", "Hópurinn")} hint={T("Each dot is a player: tests across, pitch up. Dashed lines are the squad thirds; names on the two groups the page is about.", "Hver punktur er leikmaður: próf til hliðar, völlur upp. Strikalínur eru þriðjungar hópsins; nöfn á hópunum tveimur sem síðan snýst um.")}>
            <Card>
              <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
                <SquadMap players={read} lang={lang} />
                <View style={{ flex: 1, paddingTop: 6 }}>
                  {ORDER.filter((g) => d.counts[g]).map((g) => (
                    <View key={g} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 }}>
                      <Svg width={9} height={9}><Circle cx={4.5} cy={4.5} r={3.4} fill={DOT[g].fill} stroke={DOT[g].stroke} strokeWidth={1.3} /></Svg>
                      <Text style={[fb(400), { fontSize: 8.5, flex: 1 }]}>{`${L(GROUP_LABEL[g])} (${d.counts[g]})`}</Text>
                    </View>
                  ))}
                  <Text style={[fb(400), { fontSize: 7.75, color: C.mute, marginTop: 6, lineHeight: 1.4 }]}>
                    {T("Shaded corners: tests ahead (bottom right) and pitch ahead (top left).", "Skyggðu hornin: prófin á undan (neðst til hægri) og völlurinn á undan (efst til vinstri).")}
                  </Text>
                  <Text style={[fb(400), { fontSize: 7.75, color: C.mute, marginTop: 4, lineHeight: 1.4 }]}>
                    {T("Read together: jump power → hardest acceleration, pull strength → hardest braking, jump power → top speed.", "Lesið saman: stökkkraftur → snarpasta hröðun, togstyrkur → snarpasta hemlun, stökkkraftur → hámarkshraði.")}
                  </Text>
                </View>
              </View>
            </Card>
          </Section>
        ) : null}

        {ORDER.filter((g) => g !== "in_line" && d.counts[g]).map((g) => (
          <Section key={g} wrap={false} title={L(GROUP_LABEL[g])} hint={L(GROUP_FOCUS[g])}>
            <Table dense size={8} cols={[
              { label: T("Player", "Leikmaður"), flex: 1.3, strong: true },
              { label: T("Confidence", "Vissa"), width: 52 },
              { label: T("Where", "Staða"), flex: 2 },
              { label: T("Nearest step", "Næsta skref"), flex: 2.4 },
            ]} rows={read.filter((p) => p.group === g).map((p) => [
              p.name,
              p.confidence ? L(CONF[p.confidence]) : "-",
              p.line ? L(p.line) : "-",
              p.step ? L(p.step) : "-",
            ])} />
          </Section>
        ))}
        {d.counts.in_line ? (
          <Section title={`${L(GROUP_LABEL.in_line)} (${d.counts.in_line})`} hint={L(GROUP_FOCUS.in_line)}>
            <Text style={[fb(400), { fontSize: 8.75, lineHeight: 1.45 }]}>{clean(read.filter((p) => p.group === "in_line").map((p) => p.name).join(", "))}</Text>
          </Section>
        ) : null}

        <Section break title={T("Every number", "Allar tölur")} hint={T("Under each value: its squad third, and the test date (newest within 12 months) or the number of GPS sessions (180 days). Rows follow the groups above.", "Undir hverju gildi: þriðjungur hópsins, og dagsetning prófs (nýjasta innan 12 mánaða) eða fjöldi GPS-æfinga (180 dagar). Röðin fylgir hópunum hér að ofan.")}>
          <Table dense size={7.75} cols={[
            { label: T("Player", "Leikmaður"), flex: 1.5, strong: true },
            ...[...TEST_KEYS, ...PITCH_KEYS].map((k) => ({ label: `${L(MEASURE[k].label)} (${MEASURE[k].unit})`, flex: 1, align: "right" as const })),
            { label: T("Read", "Lestur"), flex: 1.7 },
          ]} rows={[...read].sort((a, b) => ORDER.indexOf(a.group!) - ORDER.indexOf(b.group!) || a.name.localeCompare(b.name, "is")).concat(notRead).map((p) => [
            p.name,
            ...[...TEST_KEYS, ...PITCH_KEYS].map((k) => {
              const m = p.measures[k as TestKey | PitchKey];
              if (!m) return "-";
              const sub = [m.third ? L(THIRD_SHORT[m.third]) : null, m.date ? fmtShort(m.date, lang) : m.n != null ? T(`${m.n} sess.`, `${m.n} æf.`) : null].filter(Boolean).join(" · ");
              return (
                <View key={k} style={{ alignItems: "flex-end" }}>
                  <Text style={[fb(600), { fontSize: 7.75 }]}>{num(m.value, MEASURE[k].digits)}</Text>
                  {sub ? <Text style={[fb(400), { fontSize: 6.5, color: C.mute, textAlign: "right" }]}>{clean(sub)}</Text> : null}
                </View>
              );
            }),
            p.group ? L(GROUP_LABEL[p.group]) : p.missing ? L(p.missing) : "-",
          ])} />
        </Section>

        <Section title={T("How it is read", "Hvernig lesið er")} wrap={false}>
          <Text style={[fb(400), { fontSize: 8.5, lineHeight: 1.5 }]}>{L(d.method)}</Text>
          <Provenance>{`${T("Sources", "Heimildir")}: ${d.citations.join(", ")}.`}</Provenance>
        </Section>
      </BrandPage>
    </Document>
  );
}

/** Each read player at (test place, pitch place), with the squad thirds and the two corners the page is about. */
function SquadMap({ players, lang }: { players: TvpPlayer[]; lang: Lang }) {
  const T = (en: string, is: string) => (lang === "IS" ? is : en);
  const W = 250, H = 230, P = 12;
  const x = (v: number) => P + (v / 100) * (W - 2 * P);
  const y = (v: number) => H - P - (v / 100) * (H - 2 * P);
  const first = (n: string) => clean(n).split(" ")[0];
  return (
    <View style={{ width: W }}>
      <Svg width={W} height={H}>
        <Rect x={x(200 / 3)} y={y(100 / 3)} width={x(100) - x(200 / 3)} height={y(0) - y(100 / 3)} fill={C.cobalt} fillOpacity={0.06} />
        <Rect x={x(0)} y={y(100)} width={x(100 / 3) - x(0)} height={y(200 / 3) - y(100)} fill={C.cobalt} fillOpacity={0.06} />
        {[100 / 3, 200 / 3].map((t) => (
          <G key={t}>
            <Line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(100)} stroke={C.rule} strokeWidth={0.8} strokeDasharray="3 3" />
            <Line x1={x(0)} x2={x(100)} y1={y(t)} y2={y(t)} stroke={C.rule} strokeWidth={0.8} strokeDasharray="3 3" />
          </G>
        ))}
        <Rect x={x(0)} y={y(100)} width={x(100) - x(0)} height={y(0) - y(100)} fill="none" stroke={C.ruleStrong} strokeWidth={0.8} />
        {players.map((p) => {
          if (p.testRank == null || p.pitchRank == null || !p.group) return null;
          const big = p.group === "gym_ahead" || p.group === "pitch_ahead";
          return <Circle key={p.id} cx={x(p.testRank)} cy={y(p.pitchRank)} r={big ? 4 : 3.2} fill={DOT[p.group].fill} stroke={DOT[p.group].stroke} strokeWidth={1.3} />;
        })}
        {players.map((p) => {
          if (p.testRank == null || p.pitchRank == null || (p.group !== "gym_ahead" && p.group !== "pitch_ahead")) return null;
          const right = p.testRank < 70;
          return <Text key={`n${p.id}`} x={x(p.testRank) + (right ? 6 : -6)} y={y(p.pitchRank) + 2.5} style={{ ...fb(600), fontSize: 7.5 }} fill={C.ink} textAnchor={right ? "start" : "end"}>{first(p.name)}</Text>;
        })}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
        <Text style={[fb(400), { fontSize: 7, color: C.mute }]}>{clean(T("up: more on the pitch", "upp: meira á vellinum"))}</Text>
        <Text style={[fb(400), { fontSize: 7, color: C.mute }]}>{clean(T("stronger in tests →", "sterkari í prófum →"))}</Text>
      </View>
    </View>
  );
}

export async function downloadTestVsPitchPdf(d: TestVsPitchPdfData, lang: Lang) {
  const blob = await renderPdfBlob(() => <TestVsPitchDoc d={d} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${d.teamName ?? "team"} test vs pitch ${d.today}`).toLowerCase()}.pdf`);
}
