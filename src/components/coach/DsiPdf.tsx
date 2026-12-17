/**
 * PDF of the Jump vs strength (DSI) page — a team sheet for the staff room.
 *
 * Layered read, same words as the screen (dsiText.ts): <Verdict> (rule-based) → <FactRow> (the three groups + no read)
 * → the names per group and today's exceptions → what is missing. Page 2: <AiBox> only when the coach asked for the AI
 * explanation on screen (always labelled, never split) → one row per player → the method. Then how much of the strength comes in
 * a short time (imtpShortText) and strength and power in total and per kg (relPowerText) with the tip where DSI does not agree (dsiPowerTip), all shown only. Last page: the raw tests.
 * The thirds are a training emphasis, never a readiness colour, so no traffic-light tone anywhere.
 *
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx).
 */

import { Document, View } from "@react-pdf/renderer";
import type { DsiOverview, DsiPlayerStatus } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import {
  DSI_GROUPS, DSI_MISSING, DSI_NO_READ, DSI_SCOPE_LINE, dsiConfidence, dsiCounterfactual, dsiDoesWhat, dsiExceptionWord,
  dsiExceptions, dsiFmt, dsiMethodText, dsiShortNames, dsiVerdict, type DsiLang,
} from "@/lib/micropulse/strengthProgramming/dsiText";
import { TIP_TITLE, dsiPowerTips, tipHeadline, tipLine, tipNote } from "@/lib/micropulse/strengthProgramming/dsiPowerTip";
import { SHORT_GROUP_TEXT, shortConfidence, shortHeadline, shortMethod, shortNeed, shortRows } from "@/lib/micropulse/strengthProgramming/imtpShortText";
import { SHORT_GROUPS } from "@/lib/micropulse/strengthProgramming/imtpShortTime";
import { POWER_COLS, POWER_TITLE, powerConfidence, powerFacts, powerHeadline, powerMethod, powerRead, powerValue } from "@/lib/micropulse/strengthProgramming/relPowerText";
import { RETEST_COL, RETEST_TITLE, retestMethod, retestRowLine, retestTeamLines } from "@/lib/micropulse/strengthProgramming/powerRetestText";
import { DSI_TIER_STYLE } from "@/components/coach/dsiTierStyle";
import {
  AiBox, Body, BrandPage, Bullets, Cols, FactRow, Provenance, Section, Table, Verdict, fileSafe, renderPdfBlob, saveBlob, type Col,
} from "@/components/pdf/brand";

export function DsiDoc({ o, teamName, lang, ai }: { o: DsiOverview; teamName: string | null; lang: DsiLang; ai?: string | null }) {
  const { T, L, dm, n2, n1, nN } = dsiFmt(lang, o.today);
  const short = dsiShortNames(o.players);
  const firstName = (p: { playerId: string; name: string }) => short.get(p.playerId) ?? p.name;
  // "Anton L." already ends the sentence: never print "Anton L..".
  const endDot = (x: string) => (x.endsWith(".") ? x : `${x}.`);
  const conf = dsiConfidence(o, lang);
  const read = o.players.filter((p) => p.tier);
  const missing = o.players.filter((p) => !p.tier);
  const tips = dsiPowerTips(o);
  const retests = retestTeamLines(o.power, lang);
  const tipLineShort = tips.length
    ? [`${T("Worth a look", "Vert að skoða")} (${tips.length}) - ${endDot(tips.map((t) => firstName(t.p)).join(", "))} ${T("DSI and the per-kg numbers do not agree: see after the per-kg table.", "DSI og tölurnar á kg fara ekki saman: sjá á eftir töflunni á kg.")}`]
    : [];
  const title = T("Jump vs strength (DSI)", "Stökk vs styrkur (DSI)");

  const groupLines = DSI_GROUPS.map((g) => {
    const ex = dsiExceptions(o, g.tier);
    const ps = read.filter((p) => p.tier === g.tier && !ex.includes(p));
    const names = ps.length ? ps.map((p) => firstName(p)).join(", ") : T("nobody", "enginn");
    const exLine = ex.length ? ` ${T("In this third but today:", "Í þessum þriðjungi en í dag:")} ${ex.map((p) => `${firstName(p)} (${dsiExceptionWord(p, o, lang)})`).join(", ")}.` : "";
    return `${L(g.title)} (${ps.length}) - ${endDot(names)}${exLine}`;
  });
  const heavierAnyway = missing.filter((p) => p.heavyLift === "heavier_strength_first");
  const noReadLine = `${L(DSI_NO_READ.title)} (${missing.length}) - ${endDot(missing.length ? missing.map((p) => firstName(p)).join(", ") : T("nobody", "enginn"))}`
    + (heavierAnyway.length ? ` ${L(DSI_NO_READ.heavierAnyway)}${endDot(heavierAnyway.map((p) => firstName(p)).join(", "))}` : "");

  const teamCols: Col[] = [
    { label: T("Player", "Leikmaður"), flex: 2 },
    { label: "DSI", flex: 0.7, align: "right", strong: true },
    { label: T("Jump / pull", "Stökk / tog"), flex: 0.9, align: "right" },
    { label: T("Third", "Þriðjungur"), flex: 1.8 },
    { label: T("Heavy lift", "Þunga lyftan"), flex: 4 },
    { label: T("Unchanged at", "Óbreytt við"), flex: 1.4 },
    { label: T("Tests", "Próf"), flex: 1.3 },
  ];
  const teamRows = read.map((p) => [
    p.name,
    n2(p.ratio),
    `${Math.round(p.ratio! * 100)}%`,
    L(DSI_TIER_STYLE[p.tier!].word),
    // Exceptions in their short form, so every row stays on one line.
    p.heavyLift === "kept_fast_rfd" || p.heavyLift === "heavier_strength_first"
      ? (() => { const w = dsiExceptionWord(p, o, lang); return w.charAt(0).toUpperCase() + w.slice(1); })()
      : dsiDoesWhat(p, o, lang),
    (dsiCounterfactual(p, o, lang) ?? "").replace(/ → .*$/, "").replace(/^(At|Við) /, "") || "-",
    `${dm(p.cmjTestDate)} · ${dm(p.imtpTestDate)}`,
  ]);

  const testCols: Col[] = [
    { label: T("Player", "Leikmaður"), flex: 2 },
    { label: T("Jump peak force", "Hámarkskraftur stökk"), flex: 1.3, align: "right" },
    { label: T("Jump test", "Stökkpróf"), flex: 1.2, align: "right" },
    { label: T("Pull peak force", "Hámarkskraftur tog"), flex: 1.3, align: "right" },
    { label: T("Pull per kg", "Tog á kg"), flex: 1, align: "right" },
    { label: T("Strength test", "Styrkpróf"), flex: 1.6, align: "right" },
    { label: T("Early force 0-0.1 s", "Snemmkraftur 0-0,1 s"), flex: 1.4, align: "right" },
    { label: "DSI", flex: 0.7, align: "right", strong: true },
  ];
  const trials = (n: number | null) => (n ? ` · ${n} ${T("tr.", "tilr.")}` : "");
  const testRows = o.players.map((p) => [
    p.name,
    p.cmjPeakForceN != null ? `${nN(p.cmjPeakForceN)} N` : "-",
    `${dm(p.cmjTestDate)}${trials(p.cmjTrials)}`,
    p.imtpPeakForceN != null ? `${nN(p.imtpPeakForceN)} N` : "-",
    p.imtpRelNkg != null ? `${n1(p.imtpRelNkg)} N/kg` : "-",
    `${dm(p.imtpTestDate)}${trials(p.imtpTrials)}${p.imtpTrialsLeftOut > 0 ? ` · ${p.imtpTrialsLeftOut} ${T("left out", "sleppt")}` : ""}`,
    p.imtpRfd100Ns != null ? `${nN(p.imtpRfd100Ns)} N/s` : "-",
    n2(p.ratio),
  ]);
  const [method1, method2] = dsiMethodText(o, lang);
  const today = dm(o.today);

  return (
    <Document title={`${title}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={title}
        context={teamName ?? undefined}
        title={title}
        kicker={T("Strength Training", "Styrktarþjálfun")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${today}`}
        orientation="landscape"
        note={T("Training emphasis from the jump and strength tests - never the readiness colour.", "Áhersla í þjálfun út frá stökk- og styrkprófum - aldrei readiness-liturinn.")}
      >
        <Verdict
          label={T("Rules compute - not AI", "Reglur reikna - ekki AI")}
          headline={dsiVerdict(o, lang)}
          body={L(DSI_SCOPE_LINE)}
          confidence={`${T("Confidence", "Vissa")}: ${conf.level} · ${conf.line}`}
        />
        <FactRow facts={[
          ...DSI_GROUPS.map((g) => ({ value: String(read.filter((p) => p.tier === g.tier && !dsiExceptions(o, g.tier).includes(p)).length), label: L(g.title), sub: L(g.body) })),
          { value: String(missing.length), label: L(DSI_NO_READ.title), sub: L(DSI_NO_READ.body) },
        ]} />
        <Bullets items={[...groupLines, noReadLine, ...tipLineShort]} split />

        {missing.length > 0 ? (
          <Section title={T("What is missing", "Hvað vantar")} mt={6}>
            <Cols gap={14}>
              {[missing.slice(0, Math.ceil(missing.length / 2)), missing.slice(Math.ceil(missing.length / 2))].map((half, i) => (
                <Bullets key={i} items={half.map((p) => `${p.name} - ${L(DSI_MISSING[p.status as Exclude<DsiPlayerStatus, "read">])}`)} split size={8.25} />
              ))}
            </Cols>
          </Section>
        ) : null}

        {ai ? (
          <View break wrap={false}>
            <AiBox
              label={T("AI explanation - reads the numbers, decides nothing", "AI útskýring - les tölurnar, ákveður ekkert")}
              body={ai}
              cites={T("Written from the same numbers the rule reads (ratios, thirds, what the heavy lift does). Rules decide.", "Skrifað úr sömu tölum og reglan les (hlutföll, þriðjungar, hvað þunga lyftan gerir). Reglur ráða.")}
            />
          </View>
        ) : null}

        {read.length > 0 ? (
          <Section
            title={T("The team, low to high", "Liðið, frá lægsta til hæsta")}
            hint={o.cutoffs ? T(`Thirds at ${n2(o.cutoffs.lower)} and ${n2(o.cutoffs.upper)}. "Jump / pull" = force in the jump as a share of the force in the pull. Tests = jump · strength.`, `Þriðjungar við ${n2(o.cutoffs.lower)} og ${n2(o.cutoffs.upper)}. „Stökk / tog“ = kraftur í stökki sem hlutfall af krafti í togi. Próf = stökk · styrkur.`) : undefined}
            break={!ai}
            mt={ai ? 2 : 4}
          >
            <Table cols={teamCols} rows={teamRows} size={8} dense />
          </Section>
        ) : null}

        {o.shortTeam ? (
          <Section title={T("How much of the strength comes in a short time", "Hve mikið af styrknum næst á stuttum tíma")} hint={shortConfidence(o, lang)} break>
            <Body bold>{shortHeadline(o, lang)}</Body>
            <View style={{ height: 6 }} />
            <Bullets items={SHORT_GROUPS.map((g) => {
              const ps = shortRows(o).filter((p) => p.short.group === g);
              return `${L(SHORT_GROUP_TEXT[g].title)} (${ps.length}) - ${endDot(ps.length ? ps.map((p) => firstName(p)).join(", ") : T("nobody", "enginn"))} ${L(SHORT_GROUP_TEXT[g].body)}.`;
            })} split />
            <View style={{ height: 6 }} />
            <Table
              cols={[
                { label: T("Player", "Leikmaður"), flex: 2 },
                { label: T("At 0.1 s", "Við 0,1 s"), flex: 0.8, align: "right" },
                { label: T("At 0.2 s", "Við 0,2 s"), flex: 0.8, align: "right", strong: true },
                { label: T("Pulls, low to high", "Tog, lægst til hæst"), flex: 1.4, align: "right" },
                { label: T("Pull per kg", "Tog á kg"), flex: 1, align: "right" },
                { label: T("Next gain", "Næsta skref"), flex: 2 },
                { label: T("To the team's middle", "Að miðju liðsins"), flex: 3.4 },
              ]}
              rows={shortRows(o).map((p) => [
                p.name, `${Math.round(p.short.pct100)}%`, `${Math.round(p.short.pct200)}%`,
                `${Math.round(p.short.lo200)}-${Math.round(p.short.hi200)}% · ${p.short.pulls}`,
                `${n1(p.short.relNkg)} N/kg`, L(SHORT_GROUP_TEXT[p.short.group].next), shortNeed(p.short, lang) || "-",
              ])}
              size={7.75}
              dense
            />
            <Body size={8.25} mt={6}>{shortMethod(o, lang)}</Body>
            <Provenance>{`${T("Evidence", "Heimildir")}: ${o.shortEvidence}`}</Provenance>
          </Section>
        ) : null}

        {o.power.rows.length > 0 ? (
          <Section title={L(POWER_TITLE)} hint={powerConfidence(o.power, lang)} break>
            <Body bold>{powerHeadline(lang)}</Body>
            <View style={{ height: 6 }} />
            <Bullets items={powerFacts(o.power, lang)} size={8.25} />
            <View style={{ height: 6 }} />
            {retests.length > 0 ? (
              <>
                <Body bold>{L(RETEST_TITLE)}</Body>
                <View style={{ height: 3 }} />
                <Bullets items={retests.map((x) => `${x.head} - ${x.body}`)} split size={8.25} />
                <View style={{ height: 6 }} />
              </>
            ) : null}
            <Table
              cols={[
                { label: T("Player", "Leikmaður"), flex: 2.2 },
                ...POWER_COLS.map((c): Col => ({ label: `${L(c.label)} (${c.unit})`, flex: 1.4, align: "right", strong: c.key === "pullNkg" || c.key === "jumpWkg" })),
                { label: T("Per kg, against the team", "Á kg, miðað við liðið"), flex: 2.4 },
                ...(retests.length ? [{ label: L(RETEST_COL), flex: 2.9 } as Col] : []),
              ]}
              rows={[
                ...(o.power.team ? [[T("The team's middle", "Miðja liðsins"), ...POWER_COLS.map((c) => powerValue(o.power.team![c.key], c.key, lang)), "", ...(retests.length ? [""] : [])]] : []),
                ...o.power.rows.map((r) => [r.name, ...POWER_COLS.map((c) => powerValue(r[c.key], c.key, lang)), powerRead(r, lang), ...(retests.length ? [retestRowLine(r, lang)] : [])]),
              ]}
              size={7.75}
              dense
            />
            <Body size={8.25} mt={6}>{powerMethod(lang)}</Body>
            {retests.length > 0 ? <Body size={8.25} mt={3}>{retestMethod(o.power, lang)}</Body> : null}
            <Provenance>{`${T("Evidence", "Heimildir")}: ${o.power.evidence}`}</Provenance>
          </Section>
        ) : null}

        {tips.length > 0 ? (
          <Section title={L(TIP_TITLE)} mt={6}>
            <Body bold>{tipHeadline(tips, lang)}</Body>
            <View style={{ height: 4 }} />
            <Bullets items={tips.map((t) => `${t.p.name} - ${tipLine(t, o, lang)}`)} split size={8.25} />
            <Body size={7.5} mt={3}>{tipNote(lang)}</Body>
          </Section>
        ) : null}

        <View wrap={false}>
          <Section title={T("How it is worked out", "Hvernig þetta er reiknað")}>
            <Body size={8.25}>{method1}</Body>
            <Body size={8.25} mt={4}>{method2}</Body>
            <Provenance>{`${T("Evidence", "Heimildir")}: ${o.evidence}`}</Provenance>
          </Section>
        </View>

        <Section title={T("The tests", "Prófin")} hint={T("Peak forces are the mean of the latest test's trials; early force is the mean of the two best tries (it swings more). Failed pulls (under 70 % of the best) are left out.", "Hámarkskraftur er meðaltal tilrauna í nýjasta prófi; snemmkraftur er meðaltal tveggja bestu tilrauna (hann sveiflast meira). Misheppnuðum togum (undir 70 % af besta) er sleppt.")} break>
          <Table cols={testCols} rows={testRows} size={7.75} dense />
        </Section>
      </BrandPage>
    </Document>
  );
}

export async function downloadDsiPdf(o: DsiOverview, teamName: string | null, lang: DsiLang, ai?: string | null) {
  const blob = await renderPdfBlob(() => <DsiDoc o={o} teamName={teamName} lang={lang} ai={ai} />);
  const name = `${teamName ?? "team"} ${lang === "IS" ? "stokk vs styrkur" : "jump vs strength"} ${o.today}`;
  saveBlob(blob, `${fileSafe(name).toLowerCase()}.pdf`);
}
