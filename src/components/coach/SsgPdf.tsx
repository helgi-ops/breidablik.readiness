/**
 * PDFs of the SSG page (2026-12-10).
 *
 * 1. The games: every small-sided game shown on the page with its picture, code, pitch and how often it has been
 *    run — the sheet a coach names OpenField periods from.
 * 2. One game: every run, the latest against the one before, the sets and the players in both runs.
 *
 * Layered read, same words as the screen (ssgHistory engine): <Verdict> (rule-based) → <FactRow> / the plain facts →
 * tables → how it is counted. Shown, never judged: no traffic-light tone anywhere, and never the readiness colour.
 * Styling: shared MicroPulse PDF kit (src/components/pdf/brand.tsx). Browser-only (the pictures are drawn to PNG on
 * a canvas, because a PDF can't embed an SVG file).
 */
import { Document, Image, Text, View } from "@react-pdf/renderer";
import { METRIC_LABEL, PER_MIN_DIGITS, PER_MIN_METRICS, type MetricKey, type Metrics, type PerMinMetric } from "@/lib/micropulse/drillReport";
import { ssgDay, type Bi, type SsgCandidate, type SsgDetail, type SsgFormat, type SsgFormatSummary, type SsgOverview, type SsgRun } from "@/lib/micropulse/ssgHistory";
import { Body, BrandPage, Bullets, C, Card, FactRow, Label, Section, Table, Verdict, fb, fileSafe, renderPdfBlob, saveBlob, type Col } from "@/components/pdf/brand";

type Lang = "EN" | "IS";
const COLS: MetricKey[] = ["pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"];
const isPm = (k: MetricKey): k is PerMinMetric => (PER_MIN_METRICS as readonly MetricKey[]).includes(k);
const dec = (n: number, digits: number, is: boolean) => { const s = n.toFixed(digits); return is ? s.replace(".", ",") : s; };
/** On paper the player table is further down the sheet, not behind the screen's "Show details" toggle. */
const forPrint = (s: string) => s.replace(/under [“"]Show details[”"]/, "below").replace(/undir [„"]Sýna gögn[“"]/, "hér fyrir neðan");
const delta = (p: number | null | undefined) => { if (p == null) return null; const r = Math.round(p); return `${r > 0 ? "+" : r < 0 ? "-" : ""}${Math.abs(r)}%`; };

function pitchLine(f: SsgFormat, is: boolean): string {
  const parts: string[] = [];
  if (f.lengthM != null && f.widthM != null) parts.push(`${Math.round(f.lengthM)} × ${Math.round(f.widthM)} m`);
  if (f.areaPerPlayer != null) parts.push(`${Math.round(f.areaPerPlayer)} m² ${is ? "á leikmann" : "per player"}`);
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

export function SsgGameDoc({ d, pic, teamName, lang }: { d: SsgDetail; pic: Pic | null; teamName: string | null; lang: Lang }) {
  const is = lang === "IS";
  const lg = is ? "is" : "en";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const f = d.format;
  const cols = COLS.filter((k) => d.runs.some((r) => r.m[k] != null));
  const showHr = d.runs.some((r) => r.hr?.avg != null);
  const head = (k: MetricKey) => (is ? METRIC_LABEL[k].is : METRIC_LABEL[k].en).replace(/ \(m\)$/, "");
  const rate = (pm: Record<PerMinMetric, number | null>, k: MetricKey) => { const v = isPm(k) ? pm[k] : null; return v == null ? "-" : dec(v, PER_MIN_DIGITS[k as PerMinMetric], is); };
  const total = (m: Metrics, k: MetricKey) => (m[k] == null ? "-" : Math.round(m[k] as number).toLocaleString("en-US"));
  const day = (date: string) => `${ssgDay(date, lg)} ${date.slice(0, 4)}`;

  const runCols: Col[] = [
    { label: T("Day", "Dagur"), flex: 1.5 },
    { label: T("Sets", "Sett"), flex: 0.6, align: "right" },
    { label: T("Min", "Mín"), flex: 0.7, align: "right" },
    { label: T("Players", "Leikm."), flex: 0.8, align: "right" },
    ...cols.map((k): Col => ({ label: head(k), flex: 1, align: "right" })),
    { label: T("Top speed (km/h)", "Hámarkshraði (km/klst)"), flex: 1, align: "right" },
    ...(showHr ? [{ label: T("Avg heart rate", "Meðalpúls"), flex: 0.9, align: "right" } as Col] : []),
  ];
  const baseCells = (r: SsgRun, i: number) => [
    `${day(r.date)}${i === 0 ? ` · ${T("latest", "síðast")}` : ""}`, String(r.sets), r.m.min == null ? "-" : dec(r.m.min, 1, is), String(r.players),
  ];
  const tailCells = (r: SsgRun) => [r.m.maxV == null ? "-" : dec(r.m.maxV, 1, is), ...(showHr ? [r.hr?.avg != null ? String(r.hr.avg) : "-"] : [])];

  // The three numbers of the latest run a coach reads first, with the change against the run before.
  const last = d.runs[0] ?? null;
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
  const facts = [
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
        {d.facts.length ? <Bullets items={d.facts.map((x) => forPrint(L(x)))} /> : null}
        <Body size={8} color={C.mute} mt={3}>{`${T("Confidence", "Vissa")}: ${L(d.confidence)}`}</Body>

        <View wrap={false} style={{ flexDirection: "row", gap: 12, marginTop: 10, marginBottom: 6 }}>
          {pic ? (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
            <Image src={pic.src} style={{ width: picW, height: picW * pic.ratio, borderRadius: 6 }} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Card>
              <Label>{T("From the library - what the study measured", "Úr safninu - það sem rannsóknin mældi")}</Label>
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
            <Section title={T("Every run, per player per minute", "Hver keyrsla, á leikmann á mínútu")} hint={T("Fair across runs of different length. The small number is the change against the run before.", "Sanngjarnt milli mislangra keyrslna. Litla talan er breytingin frá keyrslunni á undan.")} mt={6}>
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

        {d.runs.slice(0, 2).filter((r) => r.setRows.length > 1).map((r) => (
          <Section key={r.date} title={`${T("The sets", "Settin")} · ${day(r.date)}`} hint={T("Per player per minute.", "Á leikmann á mínútu.")} mt={2} wrap={false}>
            <Table
              cols={[
                { label: T("Set", "Sett"), flex: 0.6 },
                { label: T("Players", "Leikm."), flex: 0.8, align: "right" },
                { label: T("Min", "Mín"), flex: 0.7, align: "right" },
                ...cols.map((k): Col => ({ label: head(k), flex: 1, align: "right" })),
              ]}
              rows={r.setRows.map((s, i) => [String(s.boutNo ?? i + 1), String(s.players), s.m.min == null ? "-" : dec(s.m.min, 1, is), ...cols.map((k) => rate(s.pm, k))])}
              size={8.25}
              dense
            />
          </Section>
        ))}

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
        </Section>
      </BrandPage>
    </Document>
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

