/**
 * PDFs of the SSG page (2026-12-10).
 *
 * 1. The games: every small-sided game shown on the page with its picture, code, pitch and how often it has been
 *    run — the sheet a coach names OpenField periods from.
 * 2. One game: every run, the latest against the one before, the sets and the players in both runs; each run
 *    against the players' own match peak (2026-12-11).
 * 3. Drill against drill (2026-12-11): every drill with GPS runs, per player per minute, and against the match peak.
 * 4. The week, planned against played (2026-12-15): each training day's goal against what each drill played as,
 *    with the pitch suggestion under a drill that missed (drillIntensity/week: the same words as the screen).
 * Each drill, run and set also carries its type — mechanical / mixed / locomotive / light — and what it was planned
 * to give (2026-12-14, drillIntensity/stimulus: the same words and numbers as the screen).
 *
 * Layered read, same words as the screen (ssgHistory engine): <Verdict> (rule-based) → <FactRow> / the plain facts →
 * tables → how it is counted. Shown, never judged: no traffic-light tone anywhere, and never the readiness colour.
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx). Browser-only (the pictures are drawn to PNG on
 * a canvas, because a PDF can't embed an SVG file).
 */
import { Document, Image, Text, View } from "@react-pdf/renderer";
import { METRIC_LABEL, PER_MIN_DIGITS, PER_MIN_METRICS, type MetricKey, type Metrics, type PerMinMetric } from "@/lib/micropulse/drillReport";
import { INTENSITY_DIGITS, peakText, shortDrillName, type DrillIntensity, type IntensityDrill, type IntensityKind, type IntensityMetric } from "@/lib/micropulse/drillIntensity";
import { ssgDay, type Bi, type SsgCandidate, type SsgDetail, type SsgFormat, type SsgFormatSummary, type SsgOverview, type SsgRun } from "@/lib/micropulse/ssgHistory";
import { STIMULUS_LABEL, STIMULUS_METHOD, samePlan, stimulusReason, type MeasuredStimulus, type StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";
import { IMA_GPS_METHOD, SENSES, drillsImaGps } from "@/lib/micropulse/drillIntensity/imaGps";
import { PITCH_DOUBT_LABEL, pitchSizeText } from "@/lib/micropulse/pitchSession/ssgPitch";
import { WEEK_GOAL_LABEL, WEEK_STATUS_TEXT, type DrillWeek } from "@/lib/micropulse/drillIntensity/week";
import { EXPOSURE_METHOD, exposureOrder, exposureStatus, type WeekExposureRead } from "@/lib/micropulse/drillIntensity/weekExposureRead";
import { EFFORTS_METHOD } from "@/lib/micropulse/drillIntensity/movement";
import { matchesText } from "@/lib/micropulse/drillIntensity/sessionForecast";
import type { WeekPlanPayload } from "@/lib/micropulse/drillIntensity/weekPlanLoader";
import { Body, BrandPage, Bullets, C, Card, FactRow, Label, Section, Table, Verdict, clean, fb, fileSafe, renderPdfBlob, saveBlob, type Col } from "@/components/pdf/brand";

type Lang = "EN" | "IS";
const COLS: MetricKey[] = ["pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"];
const isPm = (k: MetricKey): k is PerMinMetric => (PER_MIN_METRICS as readonly MetricKey[]).includes(k);
const dec = (n: number, digits: number, is: boolean) => { const s = n.toFixed(digits); return is ? s.replace(".", ",") : s; };
/** On paper the player table is further down the sheet, not behind the screen's "Show details" toggle. */
const forPrint = (s: string) => s.replace(/under [“"]Show details[”"]/, "below").replace(/undir [„"]Sýna gögn[“"]/, "hér fyrir neðan");
const delta = (p: number | null | undefined) => { if (p == null) return null; const r = Math.round(p); return `${r > 0 ? "+" : r < 0 ? "-" : ""}${Math.abs(r)}%`; };

function pitchLine(f: SsgFormat, is: boolean): string {
  const parts: string[] = [];
  const size = pitchSizeText(f.lengthM, f.widthM, f.transferAreas);
  if (size) parts.push(size);
  if (f.areaPerPlayer != null) parts.push(`${Math.round(f.areaPerPlayer)} m² ${is ? "á leikmann" : "per player"}`);
  if (parts.length && f.pitchDoubt) parts.push(PITCH_DOUBT_LABEL[f.pitchDoubt][is ? "is" : "en"]);
  return parts.join(" · ");
}

// ── Pictures ────────────────────────────────────────────────────────────────
/** A blob → a data URL (same-origin for the canvas, so it is never tainted — same approach as shareCard/toPng). */
const asDataUrl = (blob: Blob) => new Promise<string | null>((resolve) => {
  const reader = new FileReader();
  reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
  reader.onerror = () => resolve(null);
  reader.readAsDataURL(blob);
});

/**
 * A picture → something a PDF can embed, or null when it can't be read. A PNG / JPEG goes in as it is; an SVG (the
 * SSG guide's diagrams) is drawn `width` pixels wide to a PNG first, because a PDF can't embed an SVG file.
 */
async function toPng(url: string, width: number): Promise<Pic | null> {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    const dataUrl = await asDataUrl(blob);
    if (!dataUrl) return null;
    const img = new window.Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("image")); img.src = dataUrl; });
    const w = img.naturalWidth || 690, h = img.naturalHeight || 494;
    if (blob.type === "image/png" || blob.type === "image/jpeg") return { src: dataUrl, ratio: h / w };
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round((width * h) / w);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { src: canvas.toDataURL("image/png"), ratio: h / w };
  } catch {
    return null;
  }
}
type Pic = { src: string; ratio: number };
async function loadPictures(formats: SsgFormat[], width: number): Promise<Map<string, Pic>> {
  const out = new Map<string, Pic>();
  await Promise.all(formats.map(async (f) => {
    if (!f.diagramUrl) return;
    const p = await toPng(f.diagramUrl, width);
    if (p) out.set(f.id, p);
  }));
  return out;
}

function CodeTag({ code, size = 8 }: { code: string; size?: number }) {
  return <Text style={[fb(700), { fontSize: size, color: "#ffffff", backgroundColor: C.ink, borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1.5 }]}>{code}</Text>;
}

// ── 1. The games ─────────────────────────────────────────────────────────────
const PER_ROW = 3;
const GAP = 7;
/** A4 portrait inside the page padding (595 − 2 × 40), three cards and two gaps. */
const CARD_W = (515 - GAP * (PER_ROW - 1)) / PER_ROW;
const CARD_PAD = 7;

function GameCard({ f, pic, is, T }: { f: SsgFormatSummary; pic: Pic | undefined; is: boolean; T: (en: string, isText: string) => string }) {
  const inner = CARD_W - CARD_PAD * 2 - 2;
  return (
    <View style={{ width: CARD_W, backgroundColor: C.card, borderWidth: 1, borderColor: C.rule, borderRadius: 8, padding: CARD_PAD }}>
      {pic ? (
        // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
        <Image src={pic.src} style={{ width: inner, height: inner * pic.ratio, borderRadius: 4 }} />
      ) : (
        <View style={{ width: inner, height: inner * 0.716, borderRadius: 4, backgroundColor: C.hair }} />
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: 5 }}>
        {f.code ? <CodeTag code={f.code} /> : null}
        <Text style={[fb(600), { flex: 1, fontSize: 8.25, lineHeight: 1.3 }]}>{f.name}</Text>
      </View>
      <Text style={[fb(400), { fontSize: 7.5, color: C.mute, marginTop: 3 }]}>{pitchLine(f, is)}</Text>
      {f.reps ? <Text style={[fb(400), { fontSize: 7.5, color: C.mute, marginTop: 1.5 }]}>{f.reps}</Text> : null}
      <Text style={[fb(f.runs ? 600 : 400), { fontSize: 7.5, color: f.runs ? C.ink : C.faint, marginTop: 3 }]}>
        {f.runs
          ? T(`Run ${f.runs}× · last ${ssgDay(f.lastDate as string, "en")}`, `Keyrt ${f.runs}× · síðast ${ssgDay(f.lastDate as string, "is")}`)
          : T("Not run with GPS yet", "Ekki keyrt með GPS enn")}
      </Text>
    </View>
  );
}

export function SsgGamesDoc({ overview, games, scopeLabel, pics, teamName, lang }: {
  overview: SsgOverview; games: SsgFormatSummary[]; scopeLabel: string; pics: Map<string, Pic>; teamName: string | null; lang: Lang;
}) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const title = T("Small-sided games", "Lítil spil (SSG)");
  const rows: SsgFormatSummary[][] = [];
  for (let i = 0; i < games.length; i += PER_ROW) rows.push(games.slice(i, i + PER_ROW));
  const coded = games.some((g) => g.code);
  const cands: SsgCandidate[] = overview.candidates;
  const candCols: Col[] = [
    { label: T("Day", "Dagur"), flex: 1 },
    { label: T("Period", "Kafli"), flex: 2.4 },
    { label: T("Sets", "Sett"), flex: 0.6, align: "right" },
    { label: T("Min", "Mín"), flex: 0.7, align: "right" },
    { label: T("Players", "Leikmenn"), flex: 0.8, align: "right" },
  ];
  return (
    <Document title={`${title}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={title}
        context={teamName ?? undefined}
        title={title}
        kicker={T("Load monitoring", "Álagsvöktun")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${scopeLabel} · ${games.length} ${T("games", "spil")}`}
        note={T("Shown, not judged: no study gives a target for a club's own run of a format. Never the readiness colour.", "Sýnt, ekki dæmt: engin rannsókn gefur markmið fyrir eigin keyrslu félags á spili. Aldrei readiness-liturinn.")}
      >
        <Verdict label={T("Rules compute - not AI", "Reglur reikna - ekki AI")} headline={L(overview.verdict)} />
        <Bullets items={[
          ...overview.facts.map(L),
          ...(coded ? [T(
            "To have the load come in by itself: name the periods in OpenField with the game's code and the set, e.g. “L11 L1”, “L11 L2”.",
            "Til að álagið komi sjálft inn: nefndu kaflana í OpenField með kóða spilsins og settinu, t.d. „L11 L1“, „L11 L2“.",
          )] : []),
        ]} />
        <Body size={8} color={C.mute} mt={3}>{`${T("Confidence", "Vissa")}: ${L(overview.confidence)}`}</Body>

        <Section title={T("The games", "Spilin")} hint={T("Smallest sides first, then the smallest pitch. Pitches are drawn to scale on a 105 × 68 m pitch.", "Minnstu liðin fyrst, svo minnsti völlurinn. Vellirnir eru teiknaðir í réttum hlutföllum á 105 × 68 m völl.")} mt={10}>
          {rows.map((r, i) => (
            <View key={i} wrap={false} style={{ flexDirection: "row", gap: GAP, marginBottom: GAP }}>
              {r.map((f) => <GameCard key={f.id} f={f} pic={pics.get(f.id)} is={is} T={T} />)}
            </View>
          ))}
        </Section>

        {cands.length ? (
          <Section title={T("Waiting for a game", "Bíða eftir spili")} hint={T("SSG periods of the last 90 days not tied to a game yet. Tie them on the SSG page and the load is kept as a run.", "SSG-kaflar síðustu 90 daga sem eru ekki tengdir spili. Tengdu þá á SSG-síðunni og álagið geymist sem keyrsla.")} mt={4}>
            <Table
              cols={candCols}
              rows={cands.slice(0, 30).map((c) => [
                `${ssgDay(c.date, is ? "is" : "en")} ${c.date.slice(0, 4)}`, c.base, String(c.periods.length),
                c.minutes == null ? "-" : dec(c.minutes, 1, is), String(c.players),
              ])}
              size={8.25}
              dense
            />
            {cands.length > 30 ? <Body size={8} color={C.mute} mt={3}>{T(`… and ${cands.length - 30} more.`, `… og ${cands.length - 30} í viðbót.`)}</Body> : null}
          </Section>
        ) : null}

        <Section title={T("How this is counted", "Hvernig þetta er talið")} wrap={false}>
          <Body size={8}>{L(overview.method)}</Body>
        </Section>
      </BrandPage>
    </Document>
  );
}

// ── 2. One game ──────────────────────────────────────────────────────────────
/** A number with the change against the run before underneath, small and grey. */
function Stacked({ value, change }: { value: string; change: string | null }) {
  return (
    <View style={{ alignItems: "flex-end" }}>
      <Text style={[fb(400), { fontSize: 8.25 }]}>{value}</Text>
      {change ? <Text style={[fb(400), { fontSize: 6.75, color: C.mute, marginTop: 0.5 }]}>{change}</Text> : null}
    </View>
  );
}

/** The type a drill, run or set played as; under it its two numbers (% of the players' match level) and, when given,
 *  the plan. A word, never a colour. */
function TypeCell({ s, is, planned }: { s: StimulusRead | null | undefined; is: boolean; planned?: string | null }) {
  const T = (en: string, isText: string) => (is ? isText : en);
  if (!s) return <Text style={[fb(400), { fontSize: 8.25, color: C.mute }]}>-</Text>;
  const t = s.type as MeasuredStimulus | null;
  const label = t ? (is ? STIMULUS_LABEL[t].is : STIMULUS_LABEL[t].en) : "-";
  const nums = [s.imaPct != null ? `IMA ${s.imaPct}%` : null, s.hsrPct != null ? `${T("HSR", "Háhr.")} ${s.hsrPct}%` : null].filter(Boolean).join(" · ");
  const plan = planned && t
    ? samePlan(planned as Parameters<typeof samePlan>[0], t)
      ? T("as planned", "eins og áætlað")
      : `${T("planned", "áætlað")} ${(is ? STIMULUS_LABEL[planned as MeasuredStimulus]?.is : STIMULUS_LABEL[planned as MeasuredStimulus]?.en)?.toLowerCase() ?? planned}`
    : null;
  return (
    <View>
      <Text style={[fb(600), { fontSize: 8.25 }]}>{`${label}${s.short ? ` (${T("short", "stutt")})` : ""}`}</Text>
      {plan ? <Text style={[fb(400), { fontSize: 6.75, color: C.mute, marginTop: 0.5 }]}>{plan}</Text> : null}
      {nums ? <Text style={[fb(400), { fontSize: 6.75, color: C.mute, marginTop: 0.5 }]}>{nums}</Text> : null}
    </View>
  );
}

export function SsgGameDoc({ d, pic, teamName, lang }: { d: SsgDetail; pic: Pic | null; teamName: string | null; lang: Lang }) {
  const is = lang === "IS";
  const lg = is ? "is" : "en";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const f = d.format;
  const cols = COLS.filter((k) => d.runs.some((r) => r.m[k] != null));
  const showHr = d.runs.some((r) => r.hr?.avg != null);
  const showPeak = d.runs.some((r) => r.peak?.pl != null);
  const showType = d.runs.some((r) => r.stimulus != null);
  const setTypes = d.runs.some((r) => r.setStimulus && Object.keys(r.setStimulus).length);
  // The long Icelandic words are shortened so the headings do not run into each other.
  const SHORT_IS: Partial<Record<MetricKey, string>> = { hsr: "Háhraði", accel: "Hraðaaukn.", cod: "Stefnubr." };
  const head = (k: MetricKey) => (is ? SHORT_IS[k] ?? METRIC_LABEL[k].is : METRIC_LABEL[k].en).replace(/ \(m\)$/, "");
  const rate = (pm: Record<PerMinMetric, number | null>, k: MetricKey) => { const v = isPm(k) ? pm[k] : null; return v == null ? "-" : dec(v, PER_MIN_DIGITS[k as PerMinMetric], is); };
  const total = (m: Metrics, k: MetricKey) => (m[k] == null ? "-" : Math.round(m[k] as number).toLocaleString("en-US"));
  const day = (date: string) => `${ssgDay(date, lg)} ${date.slice(0, 4)}`;

  const runCols: Col[] = [
    { label: T("Day", "Dagur"), flex: 1.5 },
    { label: T("Sets", "Sett"), flex: 0.6, align: "right" },
    { label: T("Min", "Mín"), flex: 0.7, align: "right" },
    { label: T("Players", "Leikm."), flex: 0.8, align: "right" },
    ...(showType ? [{ label: T("Type", "Gerð"), flex: 1.75 } as Col] : []),
    ...(showPeak ? [{ label: T("Match peak", "Toppur í leik"), flex: 0.9, align: "right" } as Col] : []),
    ...cols.map((k): Col => ({ label: head(k), flex: 1, align: "right" })),
    { label: T("Top speed (km/h)", "Hámarkshr. (km/klst)"), flex: 1, align: "right" },
    ...(showHr ? [{ label: T("Avg heart rate", "Meðalpúls"), flex: 0.9, align: "right" } as Col] : []),
  ];
  const baseCells = (r: SsgRun, i: number): React.ReactNode[] => [
    `${day(r.date)}${i === 0 ? ` · ${T("latest", "síðast")}` : ""}`, String(r.sets), r.m.min == null ? "-" : dec(r.m.min, 1, is), String(r.players),
    ...(showType ? [<TypeCell key="type" s={r.stimulus} is={is} planned={d.planned?.type ?? null} />] : []),
    ...(showPeak ? [<Stacked key="peak" value={r.peak?.pl == null ? "-" : `${r.peak.pl}%`} change={r.peak?.dist != null ? T(`${r.peak.dist}% dist.`, `${r.peak.dist}% vegal.`) : null} />] : []),
  ];
  const tailCells = (r: SsgRun) => [r.m.maxV == null ? "-" : dec(r.m.maxV, 1, is), ...(showHr ? [r.hr?.avg != null ? String(r.hr.avg) : "-"] : [])];

  // The three numbers of the latest run a coach reads first, with the change against the run before.
  const last = d.runs[0] ?? null;
  const why = d.runs.find((r) => r.why)?.why ?? null;
  const prev = d.runs[1] ?? null;
  const factOf = (k: PerMinMetric, label: string, unit: string) => {
    const v = last?.pm[k];
    if (v == null) return null;
    const ch = delta(last?.vsPrev[k]);
    return {
      value: `${dec(v, PER_MIN_DIGITS[k], is)}${unit}`,
      label,
      sub: ch && prev ? T(`${ch} against ${ssgDay(prev.date, "en")}`, `${ch} miðað við ${ssgDay(prev.date, "is")}`) : last ? ssgDay(last.date, lg) : undefined,
    };
  };
  const ima = last?.stimulus?.imaPerMin;
  const facts = [
    ima != null ? {
      value: dec(ima, 1, is), label: T("Hard movements (IMA) per minute", "Kröftugar hreyfingar (IMA) á mínútu"),
      sub: last?.stimulus?.imaPct != null ? T(`${last.stimulus.imaPct}% of a match`, `${last.stimulus.imaPct}% af leik`) : undefined,
    } : null,
    factOf("pl", T("Load per minute", "Álag á mínútu"), ""),
    factOf("dist", T("Distance per minute", "Vegalengd á mínútu"), " m"),
    factOf("hsr", T("High-speed running per minute", "Háhraðahlaup á mínútu"), " m"),
  ].filter((x): x is NonNullable<typeof x> => x != null);

  const title = `${f.code ? `${f.code} ` : ""}${f.name}`;
  const chips = [f.format, pitchLine(f, is), f.players != null ? `${f.players} ${T("outfield players", "útileikmenn")}` : null, f.reps].filter((x): x is string => !!x);
  const howText = (h: string | null) => (h === "manual" ? T("tied by hand", "tengt handvirkt") : h === "code" ? T("tied by code", "tengt með kóða") : h === "name" ? T("tied by name", "tengt með heiti") : h === "order" ? T("tied by order (a guess)", "tengt eftir röð (ágiskun)") : "");
  // Small enough to stay on the first page under the verdict and the facts.
  const picW = 185;

  return (
    <Document title={`${title}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={T("Small-sided game", "Lítið spil (SSG)")}
        context={teamName ?? undefined}
        title={title}
        kicker={T("Small-sided game, run by run", "Lítið spil, skipti fyrir skipti")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${chips.join(" · ")}`}
        orientation="landscape"
        note={T("Shown, not judged: no study gives a target for a club's own run of a format. Never the readiness colour.", "Sýnt, ekki dæmt: engin rannsókn gefur markmið fyrir eigin keyrslu félags á spili. Aldrei readiness-liturinn.")}
      >
        <Verdict label={T("Rules compute - not AI - shown, not judged", "Reglur reikna - ekki AI - sýnt, ekki dæmt")} headline={L(d.verdict)} />
        {facts.length ? <FactRow facts={facts} /> : null}
        {d.facts.length || last?.peak ? <Bullets items={[
          ...d.facts.map((x) => forPrint(L(x))),
          ...(last?.peak ? [`${T("Match peak", "Toppur í leik")} (${ssgDay(last.date, lg)}): ${L(peakText(last.peak))}`] : []),
        ]} /> : null}
        {d.stimulusRead ? (
          <Card>
            <Label>{`${T("Did it give what was planned?", "Gaf það það sem var áætlað?")}${d.measured?.runs ? ` · ${d.measured.runs === 1 ? T("1 run", "1 keyrsla") : T(`mean of ${d.measured.runs} runs`, `meðaltal ${d.measured.runs} keyrslna`)}` : ""}`}</Label>
            <Body size={8.5} mt={2}>{L(d.stimulusRead.text)}</Body>
            {d.hitRate && d.measured && d.measured.runs > 1 ? <Body size={8.5} mt={2}>{`${T("Run by run", "Keyrsla fyrir keyrslu")}: ${L(d.hitRate.text)}`}</Body> : null}
            {d.pitchFix ? <Body size={8.5} mt={2}>{`${T("Pitch", "Völlur")}: ${L(d.pitchFix)}`}</Body> : null}
            {d.measured && (d.measured.squadRef || d.measured.missing) ? (
              <Body size={7.5} color={C.mute} mt={2}>{`${T(`${d.measured.players} players read`, `${d.measured.players} leikmenn lesnir`)}${d.measured.squadRef ? T(`; ${d.measured.squadRef} with fewer than 3 matches of 45+ min against the squad's match level`, `; ${d.measured.squadRef} með færri en 3 leiki með 45+ mín. miðað við leikstig hópsins`) : ""}${d.measured.missing ? T(`; ${d.measured.missing} with no match level left out`, `; ${d.measured.missing} án leikstigs ekki með`) : ""}.`}</Body>
            ) : null}
          </Card>
        ) : null}
        <Body size={8} color={C.mute} mt={3}>{`${T("Confidence", "Vissa")}: ${L(d.confidence)}`}</Body>

        {why ? (
          <Card>
            <Label>{`${T(`Why it played ${L(STIMULUS_LABEL[why.type]).toLowerCase()}`, `Hvers vegna það spilaðist sem ${L(STIMULUS_LABEL[why.type]).toLowerCase()}`)} · ${ssgDay(why.date, lg)}`}</Label>
            <Body size={9} mt={2}>{forPrint(L(why.headline))}</Body>
            {why.points.map((p) => <Body key={p.key} size={8.5} mt={2}>{forPrint(`${L(p.label)}: ${L(p.text)}`)}</Body>)}
            <Body size={7.5} color={C.mute} mt={2}>{forPrint(`${T("What this can't tell", "Það sem þetta sýnir ekki")}: ${L(why.blind)}`)}</Body>
          </Card>
        ) : null}

        <View wrap={false} style={{ flexDirection: "row", gap: 12, marginTop: 10, marginBottom: 6 }}>
          {pic ? (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
            <Image src={pic.src} style={{ width: picW, height: picW * pic.ratio, borderRadius: 6 }} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Card>
              <Label>{f.guide ? T("From the library - what the study measured", "Úr safninu - það sem rannsóknin mældi") : T("From the library", "Úr safninu")}</Label>
              <Body size={8.5} mt={2}>{d.description?.trim() || T("No description in the library.", "Engin lýsing í safninu.")}</Body>
              {f.code && d.runs.length ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 7 }}>
                  <CodeTag code={f.code} size={8.5} />
                  <Text style={[fb(400), { flex: 1, fontSize: 8.25, color: C.mute, lineHeight: 1.4 }]}>
                    {T(`Name the periods in OpenField “${f.code} L1”, “${f.code} L2” … and the load comes in by itself.`, `Nefndu kaflana í OpenField „${f.code} L1“, „${f.code} L2“ … og álagið kemur sjálft inn.`).replace(/[“”„]/g, '"')}
                  </Text>
                </View>
              ) : null}
            </Card>
          </View>
        </View>

        {d.runs.length ? (
          <>
            <Section title={T("Every run, per player per minute", "Hver keyrsla, á leikmann á mínútu")} hint={showPeak
              ? T("Fair across runs of different length. The small number is the change against the run before. Match peak = load per minute as a % of each player's own hardest minutes of the same length in a match (distance under it); 100% = as hard as his match peak.", "Sanngjarnt milli mislangra keyrslna. Litla talan er breytingin frá keyrslunni á undan. Toppur í leik = álag á mínútu sem % af erfiðustu mínútum hvers leikmanns í leik, jafnlöngum (vegalengd undir); 100% = jafn erfitt og toppurinn hans í leik.")
              : T("Fair across runs of different length. The small number is the change against the run before.", "Sanngjarnt milli mislangra keyrslna. Litla talan er breytingin frá keyrslunni á undan.")} mt={6} wrap={d.runs.length > 6}>
              <Table
                cols={runCols}
                rows={d.runs.map((r, i) => [
                  ...baseCells(r, i),
                  ...cols.map((k) => <Stacked key={k} value={rate(r.pm, k)} change={isPm(k) ? delta(r.vsPrev[k]) : null} />),
                  ...tailCells(r),
                ])}
                size={8.25}
              />
            </Section>
            <Section title={T("Every run, totals per player", "Hver keyrsla, samtals á leikmann")} hint={T("The sets added up. Distances in metres.", "Settin lögð saman. Vegalengdir í metrum.")} mt={2} wrap={false}>
              <Table cols={runCols} rows={d.runs.map((r, i) => [...baseCells(r, i), ...cols.map((k) => total(r.m, k)), ...tailCells(r)])} size={8.25} dense />
            </Section>
          </>
        ) : null}

        {d.runs.map((r) => (
          <Section key={r.date} title={`${T("Every set", "Hvert sett")} · ${day(r.date)}${r.stimulus?.type ? ` · ${is ? STIMULUS_LABEL[r.stimulus.type].is : STIMULUS_LABEL[r.stimulus.type].en}` : ""}`}
            hint={T("Per player per minute, the players who played the set; those far below the group (the other half of a rotation) rested in it and are counted apart. Type per set from each player's own match level; a short set is marked — a few metres of high-speed running move it a lot.", "Á leikmann á mínútu, leikmennirnir sem spiluðu settið; þeir sem voru langt undir hópnum (hinn helmingur skiptingar) hvíldu í því og eru taldir sér. Gerð á sett miðað við leikstig hvers leikmanns; stutt sett er merkt — nokkrir metrar af háhraðahlaupi hreyfa það mikið.")}
            mt={2} wrap={false}>
            <Table
              cols={[
                { label: T("Set", "Sett"), flex: 0.5 },
                { label: T("Played · rested", "Spiluðu · hvíldu"), flex: 1, align: "right" },
                { label: T("Min", "Mín"), flex: 0.6, align: "right" },
                ...(setTypes ? [{ label: T("Type", "Gerð"), flex: 1.5 } as Col] : []),
                ...cols.map((k): Col => ({ label: head(k), flex: 1, align: "right" })),
                { label: T("Top speed", "Hámarkshr."), flex: 0.8, align: "right" },
              ]}
              rows={r.setRows.map((st, i) => [
                String(st.boutNo ?? i + 1),
                `${st.players}${st.resting ? ` · ${st.resting}` : ""}`,
                st.m.min == null ? "-" : dec(st.m.min, 1, is),
                ...(setTypes ? [<TypeCell key="type" s={r.setStimulus?.[st.norm]} is={is} />] : []),
                ...cols.map((k) => rate(st.pm, k)),
                st.m.maxV == null ? "-" : dec(st.m.maxV, 1, is),
              ])}
              size={8.25}
              dense
            />
          </Section>
        ))}
        {/* Why each set got its type: its own section that may break across pages (a long list inside the
            unbreakable table section overflows the page and react-pdf then stacks the text). */}
        {setTypes ? d.runs.filter((r) => r.setRows.some((st) => r.setStimulus?.[st.norm])).map((r) => (
          <Section key={`why-${r.date}`} title={`${T("Why each set got its type", "Hvers vegna hvert sett fékk sína gerð")} · ${day(r.date)}`} mt={2}>
            <Bullets size={7.5} items={r.setRows.map((st, i) => {
              const ss = r.setStimulus?.[st.norm];
              return ss ? `${T("Set", "Sett")} ${st.boutNo ?? i + 1}: ${L(stimulusReason(ss))}` : null;
            }).filter((x): x is string => !!x)} />
          </Section>
        )) : null}

        {d.compare && d.compare.players.length ? (
          <Section
            title={`${T("Players in both runs", "Leikmenn í báðum keyrslum")} · ${ssgDay(d.compare.last, lg)} ${T("against", "á móti")} ${ssgDay(d.compare.prev, lg)}`}
            hint={T("Outfield players only. Load and distance per minute; biggest change first. Shown, not judged.", "Aðeins útileikmenn. Álag og vegalengd á mínútu; mesta breyting fyrst. Sýnt, ekki dæmt.")}
            mt={2}
          >
            <Table
              cols={[
                { label: T("Player", "Leikmaður"), flex: 2.4 },
                { label: T("Min", "Mín"), flex: 0.7, align: "right" },
                { label: T("Load / min", "Álag / mín"), flex: 1, align: "right" },
                { label: T("before", "áður"), flex: 0.8, align: "right" },
                { label: T("change", "breyting"), flex: 0.8, align: "right" },
                { label: T("Distance / min", "Vegalengd / mín"), flex: 1.1, align: "right" },
                { label: T("before", "áður"), flex: 0.8, align: "right" },
                { label: T("change", "breyting"), flex: 0.8, align: "right" },
              ]}
              rows={d.compare.players.map((p) => [
                p.name,
                p.last.min == null ? "-" : dec(p.last.min, 1, is),
                p.last.plPerMin == null ? "-" : dec(p.last.plPerMin, 1, is),
                p.prev.plPerMin == null ? "-" : dec(p.prev.plPerMin, 1, is),
                delta(p.plPct) ?? "-",
                p.last.distPerMin == null ? "-" : String(p.last.distPerMin),
                p.prev.distPerMin == null ? "-" : String(p.prev.distPerMin),
                delta(p.distPct) ?? "-",
              ])}
              size={8.25}
              dense
            />
          </Section>
        ) : null}

        {d.runs.length ? (
          <Section title={T("Where each run came from", "Hvaðan hver keyrsla kom")} mt={2} wrap={false}>
            <Bullets size={8} items={d.runs.map((r) => `${day(r.date)}: ${r.periods.map((p) => p.name).join(", ")}${howText(r.how) ? ` (${howText(r.how)})` : ""}`)} />
          </Section>
        ) : null}

        <Section title={T("How this is counted", "Hvernig þetta er talið")} wrap={false}>
          <Body size={8}>{L(d.method)}</Body>
          {showType || setTypes ? <Body size={8} mt={3}>{L(STIMULUS_METHOD)}</Body> : null}
        </Section>
      </BrandPage>
    </Document>
  );
}

// ── 3. Drill against drill ───────────────────────────────────────────────────
const KIND_WORD: Record<IntensityKind, Bi> = {
  ssg: { en: "Small-sided game", is: "Lítið spil" },
  possession: { en: "Possession", is: "Halda bolta" },
  running: { en: "Running", is: "Hlaup" },
  warmup: { en: "Warm-up", is: "Upphitun" },
  other: { en: "Other", is: "Annað" },
};
const PM_COLS: Array<{ k: IntensityMetric; en: string; is: string }> = [
  { k: "pl", en: "Load", is: "Álag" },
  { k: "dist", en: "Distance (m)", is: "Vegal. (m)" },
  { k: "hsr", en: "High-speed (m)", is: "Háhraði (m)" },
  { k: "sprint", en: "Sprint (m)", is: "Sprettir (m)" },
  { k: "accel", en: "Accel.", is: "Hraðaaukn." },
  { k: "decel", en: "Braking", is: "Hemlun" },
  { k: "cod", en: "Turns", is: "Snúningar" },
  { k: "expl", en: "Explosive", is: "Sprengiátök" },
  { k: "plPerM", en: "Load per m", is: "Álag á m" },
];

export function DrillIntensityDoc({ d, drills, scopeLabel, sortLabel, teamName, lang }: {
  d: DrillIntensity; drills: IntensityDrill[]; scopeLabel: string; sortLabel: string; teamName: string | null; lang: Lang;
}) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const lg = is ? "is" : "en";
  const showIma = drills.some((x) => x.measured?.imaPerMin != null);
  // Catapult's explosive efforts (bands 2–3) are the same count as the hard movements: never the same number twice.
  const cols = PM_COLS.filter((c) => !(showIma && c.k === "expl") && drills.some((x) => x.avg[c.k] != null));
  const showPeak = drills.some((x) => x.peakAvg?.pl != null);
  const showType = drills.some((x) => x.measured != null);
  const thinN = drills.filter((x) => x.runs.length < 3).length;
  const imaGps = drillsImaGps(drills);
  return (
    <Document title={`${T("Drill intensity", "Ákefð drilla")}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={T("Drill intensity", "Ákefð drilla")}
        context={teamName ?? undefined}
        title={T("Drill intensity", "Ákefð drilla")}
        kicker={T("Drill against drill, per player per minute", "Drill á móti drilli, á leikmann á mínútu")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${scopeLabel} · ${T("sorted by", "raðað eftir")} ${sortLabel}`}
        orientation="landscape"
        note={T("Rules compute - not AI. Shown, not judged: no target per drill. Never the readiness colour.", "Reglur reikna - ekki AI. Sýnt, ekki dæmt: ekkert markmið fyrir hvert drill. Aldrei readiness-liturinn.")}
      >
        <Verdict label={T("Rules compute - not AI - shown, not judged", "Reglur reikna - ekki AI - sýnt, ekki dæmt")} headline={L(d.verdict)} />
        {d.facts.length ? <Bullets items={d.facts.map(L)} /> : null}
        <Body size={8} color={C.mute} mt={3}>{`${T("Confidence", "Vissa")}: ${L(d.confidence)}`}</Body>

        {imaGps ? (
          <Card>
            <Label>{T("IMA against GPS: what the difference says", "IMA á móti GPS: hvað munurinn segir")}</Label>
            <Body size={9} mt={2}>{L(imaGps.verdict)}</Body>
            <Bullets size={8} items={imaGps.facts.map(L)} />
          </Card>
        ) : null}

        <Section
          title={`${T("Drill against drill", "Drill á móti drilli")} · ${drills.length}`}
          hint={T(
            `Per player per minute (load per m: per metre), the mean of the drill's runs.${showType ? " Type = what it played as against the players' own match level per minute (hard movements, IMA, and high-speed running, weighed the same), and against what it was planned for." : ""}${showIma ? " Hard IMA = accelerations, braking and changes of direction of medium and high intensity per minute (the same count as Catapult's explosive efforts, bands 2-3)." : ""}${showPeak ? " Match peak = load per minute as a % of each player's own hardest minutes of the same length in a match (distance under it); 100% = as hard as his match peak." : ""}${thinN ? ` ${thinN} drills have fewer than 3 runs (marked *): read with care.` : ""}`,
            `Á leikmann á mínútu (álag á m: á metra), meðaltal keyrslna drillsins.${showType ? " Gerð = hvernig það spilaðist miðað við leikstig leikmannanna sjálfra á mínútu (kröftugar hreyfingar, IMA, og háhraðahlaup, vega jafnt), og miðað við það sem var áætlað." : ""}${showIma ? " Kröftugt IMA = hraðaaukningar, hemlanir og stefnubreytingar af miðlungs og mikilli ákefð á mínútu (sama talning og sprengiátök B2-3 hjá Catapult)." : ""}${showPeak ? " Toppur í leik = álag á mínútu sem % af erfiðustu mínútum hvers leikmanns í leik, jafnlöngum (vegalengd undir); 100% = jafn erfitt og toppurinn hans í leik." : ""}${thinN ? ` ${thinN} drill eru með færri en 3 keyrslur (merkt *): lestu varlega.` : ""}`,
          )}
          mt={6}
        >
          <Table
            cols={[
              { label: T("Drill", "Drill"), flex: 3 },
              { label: T("Runs", "Keyrslur"), flex: 0.9, align: "right" },
              { label: T("Min", "Mín"), flex: 0.6, align: "right" },
              ...(showType ? [{ label: T("Type", "Gerð"), flex: 1.75 } as Col] : []),
              ...(showIma ? [{ label: T("Hard IMA", "Kröftugt IMA"), flex: 1.25, align: "right" } as Col] : []),
              ...(showPeak ? [{ label: T("Match peak", "Toppur í leik"), flex: 1, align: "right" } as Col] : []),
              ...cols.map((c): Col => ({ label: is ? c.is : c.en, flex: 0.85, align: "right" })),
            ]}
            rows={drills.map((x) => [
              <View key="n">
                <Text style={[fb(600), { fontSize: 8.25 }]}>{`${x.code ? `${x.code} ` : ""}${shortDrillName(x.name)}${x.runs.length < 3 ? " *" : ""}`}</Text>
                <Text style={[fb(400), { fontSize: 6.75, color: C.mute, marginTop: 0.5 }]}>
                  {`${L(KIND_WORD[x.kind])}${x.lengthM != null && x.widthM != null ? ` · ${pitchSizeText(x.lengthM, x.widthM, x.transferAreas, "x")}` : ""}${x.players != null ? ` · ${x.players} ${T("players", "leikm.")}` : ""}`}
                </Text>
              </View>,
              <Stacked key="r" value={String(x.runs.length)} change={`${T("last", "síðast")} ${ssgDay(x.lastDate, lg)}`} />,
              x.minPerRun == null ? "-" : dec(x.minPerRun, 1, is),
              ...(showType ? [<TypeCell key="t" s={x.measured} is={is} planned={x.planned?.type ?? null} />] : []),
              ...(showIma ? [<Stacked key="ima" value={x.measured?.imaPerMin == null ? "-" : dec(x.measured.imaPerMin, 1, is)} change={x.measured?.imaPct != null ? T(`${x.measured.imaPct}% of match`, `${x.measured.imaPct}% af leik`) : null} />] : []),
              ...(showPeak ? [<Stacked key="p" value={x.peakAvg?.pl == null ? "-" : `${x.peakAvg.pl}%`} change={x.peakAvg?.dist != null ? T(`${x.peakAvg.dist}% dist.`, `${x.peakAvg.dist}% vegal.`) : null} />] : []),
              ...cols.map((c) => (x.avg[c.k] == null ? "-" : dec(x.avg[c.k] as number, INTENSITY_DIGITS[c.k], is))),
            ])}
            size={8.25}
          />
        </Section>

        <Section title={T("How this is counted", "Hvernig þetta er talið")} wrap={false}>
          <Body size={8}>{L(d.method)}</Body>
          {showType ? <Body size={8} mt={3}>{L(STIMULUS_METHOD)}</Body> : null}
          {imaGps ? SENSES.map((x) => <Body key={x.key} size={8} mt={3}>{`${L(x.name)}. ${T("Shows", "Sýnir")}: ${L(x.sees)} ${T("Misses", "Missir af")}: ${L(x.misses)}`}</Body>) : null}
          {imaGps ? <Body size={8} mt={3}>{L(IMA_GPS_METHOD)}</Body> : null}
        </Section>
      </BrandPage>
    </Document>
  );
}

// ── 4. The week, planned against played ──────────────────────────────────────
export type DrillWeekPdfInput = {
  weekStart: string; w: DrillWeek | null; e: WeekExposureRead | null; method: Bi; citations: string[];
  /** The rest of the week before the match + the rules' drill (current week only; weekPlan.ts). */
  plan?: { payload: WeekPlanPayload; method: Bi } | null;
};

export function DrillWeekDoc({ weekStart, w, e, method, citations, plan, teamName, lang }: DrillWeekPdfInput & { teamName: string | null; lang: Lang }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const loc = is ? "is-IS" : "en-GB";
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString(loc, { ...o, timeZone: "UTC" });
  const end = new Date(Date.parse(`${weekStart}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
  const range = `${fmt(weekStart, { day: "numeric", month: "short" })} - ${fmt(end, { day: "numeric", month: "short", year: "numeric" })}`;
  const typeName = (t: string | null) => (t ? L(STIMULUS_LABEL[t as MeasuredStimulus] ?? { en: t, is: t }) : "-");
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  return (
    <Document title={`${T("The week: planned against played", "Vikan: áætlað á móti spiluðu")}${teamName ? ` · ${teamName}` : ""}`} author="MicroPulse">
      <BrandPage
        doc={T("The week: planned against played", "Vikan: áætlað á móti spiluðu")}
        context={teamName ?? undefined}
        title={T("The week: planned against played", "Vikan: áætlað á móti spiluðu")}
        kicker={T("Each day's goal against what its drills gave", "Markmið hvers dags á móti því sem drillin gáfu")}
        subtitle={`${teamName ? `${teamName} · ` : ""}${T("Week of", "Vika")} ${range}`}
        note={T("Rules compute - not AI. Shown, not judged against a target. Never the readiness colour.", "Reglur reikna - ekki AI. Sýnt, ekki metið á móti markmiði. Aldrei readiness-liturinn.")}
      >
        {e ? (() => {
          const sf = e.soFar;
          const facts = sf ? sf.facts : [...e.team.facts, ...(e.team.counterfactual ? [e.team.counterfactual] : [])];
          return (
            <>
              <Verdict label={sf ? T("The training week against the match - so far - rules compute, not AI", "Æfingavikan á móti leik - hingað til - reglur reikna, ekki AI") : T("The training week against the match - rules compute, not AI", "Æfingavikan á móti leik - reglur reikna, ekki AI")} headline={L(sf ? sf.verdict : e.team.verdict)} />
              {facts.length ? <Bullets items={facts.map(L)} /> : null}
              <Body size={8} color={C.mute} mt={3}>{L(e.team.confidence)}</Body>
            </>
          );
        })() : null}

        {plan ? <WeekPlanBlock p={plan.payload} is={is} /> : null}

        {w ? <View style={{ marginTop: e ? 8 : 0 }}>
          <Verdict label={T("The drills against the day's plan - rules compute, not AI - shown, not judged", "Drillin á móti áætlun dagsins - reglur reikna, ekki AI - sýnt, ekki dæmt")} headline={L(w.verdict)} />
          {w.facts.length ? <Bullets items={w.facts.map(L)} /> : null}
          <Body size={8} color={C.mute} mt={3}>{`${T("Confidence", "Vissa")}: ${L(w.confidence)}`}</Body>
        </View> : <Body size={8.5} color={C.mute} mt={8}>{T("No drill was tied to a GPS period this week, so the drills are not read against the day's plan.", "Ekkert drill var tengt GPS-kafla í vikunni, svo drillin eru ekki lesin á móti áætlun dagsins.")}</Body>}

        {(w?.days ?? []).map((d, k) => {
          const head = [d.mdLabel, d.goal ? L(WEEK_GOAL_LABEL[d.goal] ?? { en: d.goal, is: d.goal }) : null].filter(Boolean).join(" · ");
          return (
            <Section key={d.date} title={`${cap(fmt(d.date, { weekday: "long", day: "numeric", month: "short" }))}${head ? ` · ${head}` : ""}`} hint={L(d.line)} mt={k === 0 ? 8 : 4}>
              <Table
                cols={[
                  { label: T("Drill", "Drill"), flex: 3.6 },
                  { label: T("Planned", "Áætlað"), flex: 1.1 },
                  { label: T("Played", "Spilaðist"), flex: 1.1 },
                  { label: T("Min", "Mín"), flex: 0.55, align: "right" },
                  { label: T("What happened", "Hvað gerðist"), flex: 1.8 },
                ]}
                rows={d.drills.map((x) => [
                  <View key="n">
                    <Text style={[fb(600), { fontSize: 8.25 }]}>{clean(`${x.code ? `${x.code} ` : ""}${x.name}`)}</Text>
                    {x.pitchFix ? <Text style={[fb(400), { fontSize: 7, color: C.mute, marginTop: 1, lineHeight: 1.3 }]}>{clean(`${T("Pitch", "Völlur")}: ${L(x.pitchFix)}`)}</Text> : null}
                  </View>,
                  typeName(x.planned),
                  typeName(x.played),
                  x.min == null ? "-" : String(Math.round(x.min)),
                  <Text key="s" style={[fb(x.status === "missed" || x.status === "other_plan" ? 600 : 400), { fontSize: 8.25, color: x.status === "missed" || x.status === "other_plan" ? C.ink : C.mute }]}>{clean(L(WEEK_STATUS_TEXT[x.status]))}</Text>,
                ])}
                size={8.25}
              />
            </Section>
          );
        })}

        {e ? (
          <Section title={T("Each player: training against his own match", "Hver leikmaður: æfingar á móti eigin leik")} hint={T("In matches of the player's own match level: 1.0 = as much as he does in 90 minutes of a match.", "Í leikjum á við leikmanninn sjálfan: 1,0 = jafn mikið og hann gerir á 90 mínútum í leik.")} mt={8}>
            <Table
              cols={[
                { label: T("Player", "Leikmaður"), flex: 2.6 },
                { label: T("Running", "Hlaup"), flex: 0.9, align: "right" },
                { label: e.movement === "efforts" ? T("Accel + brake", "Hröðun + heml.") : T("Movement", "Hreyfingar"), flex: 1, align: "right" },
                { label: T("From match", "Úr leik"), flex: 0.9, align: "right" },
                { label: T("Match min", "Mín. í leik"), flex: 0.9, align: "right" },
                { label: T("Sessions", "Æfingar"), flex: 0.8, align: "right" },
                { label: T("Status", "Staða"), flex: 2.2 },
                { label: T("HS m missing", "Háhraða-m vantar"), flex: 1.1, align: "right" },
              ]}
              rows={exposureOrder(e.team.players).map((p) => {
                const s = exposureStatus(p, e.soFar);
                const f1 = (x: number | null) => (x == null ? "-" : is ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
                return [
                  clean(e.names[p.player_id] ?? T("Not on the squad now", "Ekki í hópnum núna")),
                  f1(p.run.training),
                  f1(p.move.training),
                  p.run.match == null ? "-" : `+${f1(p.run.match)}`,
                  p.matchMinutes ? String(Math.round(p.matchMinutes)) : "-",
                  String(p.sessions),
                  <Text key="s" style={[fb(s.flag ? 600 : 400), { fontSize: 7.75, color: s.flag ? C.ink : C.mute }]}>{clean(L(s.text))}</Text>,
                  !e.soFar && p.missingHsrM != null ? String(p.missingHsrM) : "-",
                ];
              })}
              size={7.75}
              dense
            />
          </Section>
        ) : null}

        <Section title={T("How this is counted", "Hvernig þetta er talið")} wrap={false}>
          {e ? <Body size={8}>{L(EXPOSURE_METHOD)}</Body> : null}
          {e?.movement === "efforts" ? <Body size={8} mt={3}>{L(EFFORTS_METHOD)}</Body> : null}
          {plan ? <Body size={8} mt={3}>{L(plan.method)}</Body> : null}
          {e && citations.length ? <Body size={7.5} color={C.mute} mt={2}>{`${T("Sources", "Heimildir")}: ${citations.join("; ")}`}</Body> : null}
          {w ? <Body size={8} mt={e ? 4 : 0}>{L(method)}</Body> : null}
          {w ? <Body size={8} mt={3}>{L(STIMULUS_METHOD)}</Body> : null}
        </Section>
      </BrandPage>
    </Document>
  );
}

/** The rest of the week before the match, and the rules' drill when it falls short — with the coach's yes / no. */
function WeekPlanBlock({ p, is }: { p: WeekPlanPayload; is: boolean }) {
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const r = p.read, s = r.suggestion;
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const how = (o: NonNullable<typeof s>["options"][number]) => (o.sets != null ? `${o.sets}x${o.setMin} ${T("min", "mín")}` : `${o.minutes} ${T("min", "mín")}`);
  const said = s ? p.decisions.filter((d) => d.day === s.day).at(-1) ?? null : null;
  return (
    <Section title={T("The rest of the week before the match - rules compute, not AI", "Restin af vikunni fyrir leik - reglur reikna, ekki AI")} mt={8} wrap={false}>
      <Body size={9.5} bold>{L(r.verdict)}</Body>
      {r.facts.length ? <View style={{ marginTop: 3 }}><Bullets items={r.facts.map(L)} size={8.25} /></View> : null}
      {s && s.options.length ? (
        <Card tone="cobalt" pad={9} style={{ marginTop: 5 }}>
          <Label color={C.cobalt}>{T("Suggested drill - the coach decides", "Tillaga að drillu - þjálfarinn ákveður")}</Label>
          <Body size={9} bold>{`${how(s.options[0])} ${T("of", "af")} ${s.options[0].code ? `${s.options[0].code} · ` : ""}${s.options[0].name} - ${day(s.day)}${s.md ? ` (${s.md})` : ""}`}</Body>
          <Body size={8.25} mt={2}>{L(s.counterfactual)}</Body>
          {s.options.map((o, k) => (
            <Body key={o.id} size={7.75} color={C.mute} mt={k === 0 ? 3 : 1}>
              {`${k === 0 ? T("Suggested", "Tillaga") : T("Or", "Eða")}: ${o.code ?? o.name} · ${how(o)} · ${T("about", "um")} ${matchesText(o.run, is)} ${T("match of running", "leikur af hlaupum")} · ${o.hsrPct}% ${T("of match running per min", "af hlaupum í leik á mín.")} · ${o.runs} ${T(o.runs === 1 ? "run" : "runs", o.runs === 1 ? "keyrsla" : "keyrslur")}${o.few ? T(" (few)", " (fáar)") : ""}${o.usualMin ? ` · ${T("usually", "venjulega")} ${o.usualMin} ${T("min", "mín")}` : ""} · ${T(`${o.reach} reach`, `${o.reach} ná`)}`}
            </Body>
          ))}
          <Body size={8} mt={3} bold={!!said}>
            {said
              ? `${said.decision === "accepted" ? T("The coach said yes", "Þjálfarinn sagði já") : T("The coach said no", "Þjálfarinn sagði nei")}${said.drillName ? ` (${said.drillName})` : ""}${said.reason ? `: "${said.reason}"` : ""}.`
              : T("Not answered yet.", "Ekki svarað enn.")}
          </Body>
        </Card>
      ) : null}
      {r.note ? <Body size={8.25} mt={4}>{L(r.note)}</Body> : null}
      {r.after.under.length ? (
        <Body size={8} mt={4}>{`${T("Still under half a match after the plan", "Enn undir hálfum leik eftir planið")}: ${r.after.under.map((id) => p.names[id] ?? T("not on the squad now", "ekki í hópnum núna")).join(", ")}.`}</Body>
      ) : null}
      <Body size={8} color={C.mute} mt={3}>{L(r.confidence)}</Body>
    </Section>
  );
}

// ── Downloads ────────────────────────────────────────────────────────────────
export async function downloadSsgGamesPdf(overview: SsgOverview, games: SsgFormatSummary[], scopeLabel: string, teamName: string | null, lang: Lang) {
  const pics = await loadPictures(games, 520);
  const blob = await renderPdfBlob(() => <SsgGamesDoc overview={overview} games={games} scopeLabel={scopeLabel} pics={pics} teamName={teamName} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${teamName ?? "team"} ${lang === "IS" ? "ssg spil" : "ssg games"}`).toLowerCase()}.pdf`);
}

export async function downloadSsgGamePdf(d: SsgDetail, teamName: string | null, lang: Lang) {
  const pic = d.format.diagramUrl ? await toPng(d.format.diagramUrl, 1000) : null;
  const blob = await renderPdfBlob(() => <SsgGameDoc d={d} pic={pic} teamName={teamName} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${teamName ?? "team"} ssg ${d.format.code ?? ""} ${d.format.name}`).toLowerCase().slice(0, 90)}.pdf`);
}


export async function downloadDrillIntensityPdf(d: DrillIntensity, drills: IntensityDrill[], scopeLabel: string, sortLabel: string, teamName: string | null, lang: Lang) {
  const blob = await renderPdfBlob(() => <DrillIntensityDoc d={d} drills={drills} scopeLabel={scopeLabel} sortLabel={sortLabel} teamName={teamName} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${teamName ?? "team"} ${lang === "IS" ? "akefd drilla" : "drill intensity"}`).toLowerCase()}.pdf`);
}

export async function downloadDrillWeekPdf(input: DrillWeekPdfInput, teamName: string | null, lang: Lang) {
  const blob = await renderPdfBlob(() => <DrillWeekDoc {...input} teamName={teamName} lang={lang} />);
  saveBlob(blob, `${fileSafe(`${teamName ?? "team"} ${lang === "IS" ? "vikan" : "week"} ${input.weekStart}`).toLowerCase()}.pdf`);
}
