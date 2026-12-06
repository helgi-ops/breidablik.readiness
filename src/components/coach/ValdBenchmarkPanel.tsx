"use client";

/**
 * "How he compares" — population reference bands + how-to-improve, shared by the
 * coach VALD Assessment page and the player app's VALD tab. Takes primitive
 * metric values (not RtpAssessment) so any surface can render it. Cited context,
 * never a verdict; bilingual EN/IS. Descriptive only.
 */

import * as React from "react";
import { useLang } from "@/lib/lang";
import { classifyValdMetric, benchmarkPopulationNote, benchmarkBandSummary, metricBandSteps, type BenchBand, type Bi, type PopKey } from "@/lib/micropulse/vald/benchmarks";

const BAND_STYLE: Record<BenchBand, string> = {
  elite: "bg-[#e7ecfb] text-[#2740e6]",
  good: "bg-[#e6f2ec] text-[#1c7a4a]",
  average: "bg-[#fbf0dc] text-[#a86f14]",
  below: "bg-[#f6e2dc] text-[#a83e28]",
  context: "bg-zinc-100 text-zinc-500",
  na: "bg-zinc-100 text-zinc-400",
};

export type ValdBenchmarkPanelProps = {
  pop: PopKey;
  imtpRelForceNkg?: number | null;
  imtpRelForce200Nkg?: number | null;
  /** Absolute early force / RFD — shown as CONTEXT (cited reference, never graded). */
  imtpForce100N?: number | null;
  imtpForce200N?: number | null;
  imtpRfd0100Ns?: number | null;
  imtpRfd0200Ns?: number | null;
  imtpAsymPct?: number | null;
  cmjJumpHeightCm?: number | null;
  cmjRsiMod?: number | null;
  cmjRelPeakPowerWkg?: number | null;
  cmjAsymPct?: number | null;
  /** Drop-jump reactive strength index (flight/contact), graded indicative. */
  djRsi?: number | null;
  /** Countermovement rebound-jump RSI, graded on the reactive scale (indicative). */
  cmrjRsi?: number | null;
  /** SL hamstring iso Limb Symmetry Index (involved/uninvolved %), RTP context. */
  slHamstringLsi?: number | null;
  /** Isometric belt-squat relative peak force (N/kg) — context, no norms. */
  beltSquatRelForceNkg?: number | null;
  /** Nordic hamstring mean force per limb (N). */
  nordbordMeanN?: number | null;
  /** Groin (Hip AD/AB) asymmetry %. */
  groinAsymPct?: number | null;
  className?: string;
  /** Leave out the "To improve" box (the page shows the same levers in Training focus). */
  hideImprove?: boolean;
  /** Coach VALD Assessment fold (2026-12-06): no card of its own, a one-line summary first, graded rows with a band
   *  scale, and the context-only rows (no football norm) folded away. The player app keeps the plain card. */
  embedded?: boolean;
};

export default function ValdBenchmarkPanel(props: ValdBenchmarkPanelProps) {
  const [lang] = useLang();
  const isEN = lang !== "IS";
  const t = (b: Bi) => (isEN ? b.en : b.is);
  const pop = props.pop;

  type Row = { key: string; label: Bi; value: string; metric: string; read: ReturnType<typeof classifyValdMetric> };
  const n = (v: number | null | undefined) => (v != null && Number.isFinite(v) ? v : null);
  const raw: (Row | null)[] = [
    n(props.imtpRelForceNkg) != null ? { key: "imtpRel", label: { en: "IMTP rel. peak force", is: "IMTP hlutf. hámarkskraftur" }, value: `${props.imtpRelForceNkg!.toFixed(1)} N/kg`, metric: "imtpRelForceNkg", read: classifyValdMetric("imtpRelForceNkg", props.imtpRelForceNkg, pop) } : null,
    n(props.imtpRelForce200Nkg) != null ? { key: "imtpRel200", label: { en: "IMTP rel. force @200ms", is: "IMTP hlutf. kraftur @200ms" }, value: `${props.imtpRelForce200Nkg!.toFixed(1)} N/kg`, metric: "imtpRelForce200Nkg", read: classifyValdMetric("imtpRelForce200Nkg", props.imtpRelForce200Nkg, pop) } : null,
    n(props.imtpForce100N) != null ? { key: "imtpF100", label: { en: "IMTP force @100ms", is: "IMTP kraftur @100ms" }, value: `${Math.round(props.imtpForce100N!)} N`, metric: "imtpForce100N", read: classifyValdMetric("imtpForce100N", props.imtpForce100N, pop) } : null,
    n(props.imtpForce200N) != null ? { key: "imtpF200", label: { en: "IMTP force @200ms", is: "IMTP kraftur @200ms" }, value: `${Math.round(props.imtpForce200N!)} N`, metric: "imtpForce200N", read: classifyValdMetric("imtpForce200N", props.imtpForce200N, pop) } : null,
    n(props.imtpRfd0100Ns) != null ? { key: "imtpRfd100", label: { en: "IMTP RFD 0-100ms", is: "IMTP RFD 0-100ms" }, value: `${Math.round(props.imtpRfd0100Ns!)} N/s`, metric: "imtpRfd0100Ns", read: classifyValdMetric("imtpRfd0100Ns", props.imtpRfd0100Ns, pop) } : null,
    n(props.imtpRfd0200Ns) != null ? { key: "imtpRfd200", label: { en: "IMTP RFD 0-200ms", is: "IMTP RFD 0-200ms" }, value: `${Math.round(props.imtpRfd0200Ns!)} N/s`, metric: "imtpRfd0200Ns", read: classifyValdMetric("imtpRfd0200Ns", props.imtpRfd0200Ns, pop) } : null,
    n(props.imtpAsymPct) != null ? { key: "imtpAsym", label: { en: "IMTP limb asymmetry", is: "IMTP ósamhverfa" }, value: `${props.imtpAsymPct!.toFixed(1)}%`, metric: "asymmetry", read: classifyValdMetric("asymmetry", props.imtpAsymPct, pop) } : null,
    n(props.cmjJumpHeightCm) != null ? { key: "cmjJumpHeightCm", label: { en: "Jump height", is: "Stökkhæð" }, value: `${props.cmjJumpHeightCm!.toFixed(1)} cm`, metric: "cmjJumpHeightCm", read: classifyValdMetric("cmjJumpHeightCm", props.cmjJumpHeightCm, pop) } : null,
    n(props.cmjRsiMod) != null ? { key: "cmjRsiMod", label: { en: "RSI-modified", is: "RSI-modified" }, value: props.cmjRsiMod!.toFixed(2), metric: "cmjRsiMod", read: classifyValdMetric("cmjRsiMod", props.cmjRsiMod, pop) } : null,
    n(props.cmjRelPeakPowerWkg) != null ? { key: "cmjRelPeakPowerWkg", label: { en: "Rel. peak power", is: "Hlutfallslegt hámarksafl" }, value: `${props.cmjRelPeakPowerWkg!.toFixed(1)} W/kg`, metric: "cmjRelPeakPowerWkg", read: classifyValdMetric("cmjRelPeakPowerWkg", props.cmjRelPeakPowerWkg, pop) } : null,
    n(props.cmjAsymPct) != null ? { key: "cmjAsym", label: { en: "CMJ limb asymmetry", is: "CMJ ósamhverfa" }, value: `${props.cmjAsymPct!.toFixed(1)}%`, metric: "asymmetry", read: classifyValdMetric("asymmetry", props.cmjAsymPct, pop) } : null,
    n(props.djRsi) != null ? { key: "djRsi", label: { en: "Drop-jump RSI", is: "Drop-jump RSI" }, value: props.djRsi!.toFixed(2), metric: "djRsi", read: classifyValdMetric("djRsi", props.djRsi, pop) } : null,
    n(props.cmrjRsi) != null ? { key: "cmrjRsi", label: { en: "Rebound-jump RSI", is: "Rebound-jump RSI" }, value: props.cmrjRsi!.toFixed(2), metric: "cmrjRsi", read: classifyValdMetric("cmrjRsi", props.cmrjRsi, pop) } : null,
    n(props.beltSquatRelForceNkg) != null ? { key: "beltSquatRel", label: { en: "Belt-squat rel. force", is: "Belt-squat hlutf. kraftur" }, value: `${props.beltSquatRelForceNkg!.toFixed(1)} N/kg`, metric: "beltSquatRelForceNkg", read: classifyValdMetric("beltSquatRelForceNkg", props.beltSquatRelForceNkg, pop) } : null,
    n(props.slHamstringLsi) != null ? { key: "hamLsi", label: { en: "SL hamstring iso LSI", is: "SL hamstring iso LSI" }, value: `${Math.round(props.slHamstringLsi!)}%`, metric: "lsi", read: classifyValdMetric("lsi", props.slHamstringLsi, pop) } : null,
    n(props.nordbordMeanN) != null ? { key: "nbForce", label: { en: "Nordic hamstring (mean/limb)", is: "Nordic hamstring (meðal/fót)" }, value: `${Math.round(props.nordbordMeanN!)} N`, metric: "nordbordForceN", read: classifyValdMetric("nordbordForceN", props.nordbordMeanN, pop) } : null,
    n(props.groinAsymPct) != null ? { key: "ffAsym", label: { en: "Groin (Hip AD/AB) asymmetry", is: "Nári (Hip AD/AB) ósamhverfa" }, value: `${props.groinAsymPct!.toFixed(1)}%`, metric: "groinAsymmetry", read: classifyValdMetric("groinAsymmetry", props.groinAsymPct, pop) } : null,
  ];
  const rows = raw.filter((r): r is Row => r != null);
  if (rows.length === 0) return null;

  const tips: Bi[] = [];
  const seen = new Set<string>();
  for (const r of rows) { const imp = r.read?.improve; if (imp && !seen.has(imp.en)) { seen.add(imp.en); tips.push(imp); } }

  if (props.embedded) return <EmbeddedBenchmarks rows={rows} pop={pop} isEN={isEN} className={props.className} />;

  return (
    <div className={`rounded-2xl border border-zinc-200 bg-white p-4 ${props.className ?? ""}`}>
      <div className="text-sm font-semibold text-zinc-900">{isEN ? "How you compare" : "Hvernig þú stendur"}</div>
      <p className="mt-0.5 text-[12px] text-zinc-500">{t(benchmarkPopulationNote(pop))}</p>

      <div className="mt-3 divide-y divide-zinc-100">
        {rows.map((r) => {
          const read = r.read;
          return (
            <div key={r.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
              <span className="min-w-[9rem] text-zinc-500">{t(r.label)}</span>
              <span className="font-semibold text-zinc-900 tabular-nums">{r.value}</span>
              {read ? (
                <>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${BAND_STYLE[read.band]}`}>
                    {t(read.bandLabel)}{read.indicative ? (isEN ? " (indic.)" : " (leiðb.)") : ""}
                  </span>
                  <span className="ml-auto text-[11px] text-zinc-400">{t(read.ref)} · {read.citation}</span>
                </>
              ) : (
                <span className="ml-auto text-[11px] text-zinc-300">{isEN ? "no band for this population" : "ekkert band fyrir þetta þýði"}</span>
              )}
            </div>
          );
        })}
      </div>

      {props.hideImprove ? null : tips.length > 0 ? (
        <div className="mt-3 rounded-xl bg-zinc-50 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{isEN ? "To improve" : "Til að bæta"}</div>
          <ul className="mt-1.5 space-y-1 text-[12px] text-zinc-700">
            {tips.map((tip, i) => <li key={i}>• {t(tip)}</li>)}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-[12px] text-zinc-500">{isEN ? "At or above the reference on every graded quality." : "Á eða yfir viðmiði á öllum metnum eiginleikum."}</p>
      )}

      <p className="mt-2 text-[11px] text-zinc-400">
        {isEN
          ? "Population reference (cited) — context vs your peers, not a pass/fail. Your own baseline still leads."
          : "Hóp-viðmið (tilvitnað) — samhengi vs jafningja, ekki staðið/fallið. Þín eigin grunnlína ræður áfram."}
      </p>
    </div>
  );
}

const BAND_BAR: Record<BenchBand, string> = {
  elite: "bg-[#2740e6]",
  good: "bg-[#1c7a4a]",
  average: "bg-[#de9328]",
  below: "bg-[#a83e28]",
  context: "bg-zinc-300",
  na: "bg-zinc-200",
};

type EmbeddedRow = { key: string; label: Bi; value: string; metric: string; read: ReturnType<typeof classifyValdMetric> };

/** The coach page's read: summary line → graded rows (value, band, a small worst→best scale, the cited reference
 *  under the label) → "no football norm" rows folded. Same data and citations as the plain card. */
function EmbeddedBenchmarks({ rows, pop, isEN, className }: { rows: EmbeddedRow[]; pop: PopKey; isEN: boolean; className?: string }) {
  const t = (b: Bi) => (isEN ? b.en : b.is);
  const graded = rows.filter((r) => r.read && r.read.band !== "context" && r.read.band !== "na");
  const context = rows.filter((r) => !graded.includes(r));
  const summary = benchmarkBandSummary(graded.map((r) => r.read!.band));
  return (
    <div className={className}>
      <p className="text-[15px] font-bold text-zinc-900">{t(summary.text)}</p>
      <p className="mt-0.5 text-[12px] text-zinc-500">{t(benchmarkPopulationNote(pop))}</p>

      {graded.length ? (
        <div className="mt-3 divide-y divide-zinc-100">
          {graded.map((r) => {
            const read = r.read!;
            const steps = metricBandSteps(r.metric, pop) ?? [];
            return (
              <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_6rem_auto]">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-zinc-800">{t(r.label)}</div>
                  <div className="text-[11px] leading-snug text-zinc-400">{t(read.ref)} · {read.citation}</div>
                </div>
                <div className="text-right font-display text-[15px] font-semibold tabular-nums text-zinc-900">{r.value}</div>
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                  <div className="flex gap-0.5" aria-hidden>
                    {steps.map((s) => (
                      <span key={s} className={`h-1.5 w-5 rounded-full ${s === read.band ? BAND_BAR[s] : "bg-zinc-200"}`} />
                    ))}
                  </div>
                  <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${BAND_STYLE[read.band]}`}>
                    {t(read.bandLabel)}{read.indicative ? (isEN ? " (indic.)" : " (leiðb.)") : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {context.length ? (
        <details className="group mt-3 rounded-lg bg-zinc-50 px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12px] font-medium text-zinc-600 [&::-webkit-details-marker]:hidden">
            <span>{isEN ? `${context.length} more without a football norm — read his own trend` : `${context.length} til viðbótar án fótboltaviðmiðs — lestu hans eigin þróun`}</span>
            <span className="text-[#2740e6]"><span className="group-open:hidden">{isEN ? "Show ▾" : "Sýna ▾"}</span><span className="hidden group-open:inline">{isEN ? "Hide ▴" : "Fela ▴"}</span></span>
          </summary>
          <div className="mt-2 divide-y divide-zinc-200/70">
            {context.map((r) => (
              <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2">
                <div className="min-w-0">
                  <div className="text-[13px] text-zinc-700">{t(r.label)}</div>
                  <div className="text-[11px] leading-snug text-zinc-400">{r.read ? `${t(r.read.ref)} · ${r.read.citation}` : (isEN ? "no band for this population" : "ekkert band fyrir þetta þýði")}</div>
                </div>
                <div className="text-right font-display text-[14px] font-semibold tabular-nums text-zinc-800">{r.value}</div>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <p className="mt-3 text-[11px] text-zinc-400">
        {isEN
          ? "Population reference (cited) — context vs his peers, not a pass/fail. His own baseline still leads."
          : "Hóp-viðmið (tilvitnað) — samhengi vs jafningja, ekki staðið/fallið. Hans eigin grunnlína ræður áfram."}
      </p>
    </div>
  );
}
