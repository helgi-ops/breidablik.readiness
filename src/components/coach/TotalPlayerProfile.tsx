"use client";

/**
 * Total Player Profile — the hub at the top of Player Season Analysis.
 *
 * Two SEPARATE labelled reads (never a blended score): the player AS A FOOTBALLER
 * (per-90 percentiles) and AS AN ATHLETE (GPS/VALD/VBT position-percentiles), each
 * with its own radar + strengths/weaknesses, plus the footballer↔athlete cross-link
 * flags. Explainability-first: a one-line verdict → 2-3 facts → "Show details" table.
 * Every number carries source + date + confidence; the profile links out to the
 * detailed modules (it is a hub, it does not rebuild them). PERFORMANCE ONLY — nothing
 * here touches the readiness colour, load, or the medical/injury view.
 */

import * as React from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import MovementScreenTpaCard from "@/components/coach/MovementScreenTpaCard";
import IndividualisedPlanCard from "@/components/coach/IndividualisedPlanCard";
import UnifiedDeficitLedgerCard from "@/components/coach/UnifiedDeficitLedgerCard";
import StrengthPlanCard from "@/components/coach/StrengthPlanCard";
import GoalPlanPreviewCard from "@/components/coach/GoalPlanPreviewCard";
import { CiteRefs } from "@/components/coach/CiteRefs";
import { QUALITY_BY_ID, type AthleteProfile, type QualityRead } from "@/lib/micropulse/playerAnalysis/athleteProfile";
import { classifyFitness, fitnessBenchmarkFor, MAS_BENCHMARK, BAND_LABEL, type FitnessClassification } from "@/lib/micropulse/load/fitnessTestBenchmarks";
import type { PlayerAnalysis } from "@/lib/micropulse/playerAnalysis";
import type { TotalPlayerAnalysis, CrossLink } from "@/lib/micropulse/playerAnalysis/totalPlayerAnalysis";
import type { PeakShapeTrack } from "@/lib/micropulse/load/peakBenchmark";
import type { SignatureRead } from "@/lib/micropulse/playerSignature";
import { downloadPlayerProfilePdf, type PlayerProfilePdfPayload } from "@/components/coach/PlayerProfilePdf";
import type { ImtpForceTime, ImtpForceTimeKey } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import type { PowerTable } from "@/lib/micropulse/strengthProgramming/relPower";
import { RETEST_COL, RETEST_TESTS, RETEST_TITLE, retestCell, retestMethod, retestPlayerLines, rowRetest, shareRetestLine } from "@/lib/micropulse/strengthProgramming/powerRetestText";
import { RETEST_TEXT_TONE } from "@/lib/micropulse/playerProfile/retestLabel";
import { POWER_COLS, POWER_TITLE, powerConfidence, powerHeadline, powerMethod, powerPairLine, powerPlayerLine, powerRead, powerValue } from "@/lib/micropulse/strengthProgramming/relPowerText";
import RelPowerTable from "@/components/coach/RelPowerTable";
import { PlayerJumpStrategy } from "@/components/coach/TestProfileViews";
import ShowDetails from "@/components/common/ShowDetails";
import { SHORT_GROUP_TEXT, shareLine, shortLine, unitNote } from "@/lib/micropulse/strengthProgramming/imtpShortText";
import ValdAssessmentBlock, { type ValdSlice } from "@/components/coach/ValdAssessmentBlock";
import { buildValdGroups, buildValdCompare, buildValdTrainingPlan, valdHasData } from "@/lib/micropulse/vald/valdSummary";
import { athleteQualitiesWithData } from "@/lib/micropulse/playerAnalysis/totalPlayerAnalysis";
import { runningProfileRead, symmetryRead, type RunningProfile, type BlockRead } from "@/lib/micropulse/playerAnalysis/profileBlocks";
import type { FieldTestLatest } from "@/lib/micropulse/playerAnalysis/fieldTestSignals";

type Lang = "EN" | "IS";
type Strings = (typeof T)["EN"] | (typeof T)["IS"];
type ListItem = { playerId: string; name: string; position: string | null; has: { athlete: boolean; footballer: boolean }; athleteQualities: number };
type Narrative = { profile?: string; footballerRead?: string; athleteRead?: string; crossRead?: string; roleFit?: string } | null;
type DevItem = { axis: "athlete" | "footballer"; key: string; percentile: number | null; lever: { en: string; is: string; cite?: string }; label: { en: string; is: string } };

const T = {
  EN: {
    heading: "Total profile", pick: "Player", none: "No players on the roster yet.",
    footballer: "As a footballer", athlete: "As an athlete", crossLinks: "Reading across the two",
    strengths: "Strengths", development: "Development areas", noAxis: "Not linked yet",
    showDetails: "Show details", hideDetails: "Hide details",
    quality: "Quality", value: "Value", pctl: "%ile", source: "Source", date: "Date", conf: "Confidence", trend: "Trend",
    coverage: "Data", of: "of", qualities: "qualities", sources: "Sources",
    fbNote: "Full footballer breakdown is below.", athleteNote: "Physical qualities ranked within position (squad fallback).",
    drill: "Open detail", forcePlates: "VALD Assessment", vbt: "VBT / strength", movement: "Match movement",
    aiTag: "Rules compute the percentiles; wording is descriptive.",
    perf: "Performance read — never the readiness colour or a medical/injury judgement.",
    benchSquad: "vs squad", benchPos: "vs position",
    confHigh: "high", confMod: "moderate", confLow: "low",
    noData: "No profile data for this player yet.",
    read: "Coach read", aiLabel: "AI · phrases the numbers, decides nothing",
    roleFit: "Role & fit", improve: "How to improve the weak areas",
    improveNone: "No clear weaknesses flagged — nothing to prioritise.",
    pdf: "Download profile (PDF)", pdfBusy: "Preparing…",
  },
  IS: {
    heading: "Heildarprófíll", pick: "Leikmaður", none: "Engir leikmenn í hópnum enn.",
    footballer: "Sem fótboltamaður", athlete: "Sem íþróttamaður", crossLinks: "Lesið þvert á ásana",
    strengths: "Styrkleikar", development: "Þróunar-svæði", noAxis: "Ekki tengt enn",
    showDetails: "Sýna nánar", hideDetails: "Fela nánar",
    quality: "Eiginleiki", value: "Gildi", pctl: "percentíl", source: "Heimild", date: "Dags", conf: "Vissa", trend: "Þróun",
    coverage: "Gögn", of: "af", qualities: "eiginleikum", sources: "Heimildir",
    fbNote: "Full fótbolta-sundurliðun er neðar.", athleteNote: "Líkamlegir eiginleikar raðað innan stöðu (liðið til vara).",
    drill: "Opna nánar", forcePlates: "VALD-mat", vbt: "VBT / styrkur", movement: "Leik-hreyfing",
    aiTag: "Reglur reikna percentílin; orðalag er lýsandi.",
    perf: "Frammistöðu-lestur — aldrei readiness-liturinn eða læknisfræðilegt/meiðsla-mat.",
    benchSquad: "vs lið", benchPos: "vs staða",
    confHigh: "mikil", confMod: "meðal", confLow: "lítil",
    noData: "Engin prófílgögn fyrir þennan leikmann enn.",
    read: "Þjálfara-lestur", aiLabel: "gervigreind · orðar tölurnar, ákveður ekkert",
    roleFit: "Hlutverk og notkun", improve: "Hvernig má bæta veiku svæðin",
    improveNone: "Engin skýr veiku svæði — ekkert að forgangsraða.",
    pdf: "Sækja prófíl (PDF)", pdfBusy: "Undirbý…",
  },
} as const;

const pctColor = (p: number | null): string => (p == null ? "#c7cdd6" : p >= 70 ? "#1c7a4a" : p <= 30 ? "#a83e28" : "#2740e6");
const confDot = (c: string): string => (c === "high" ? "#1c7a4a" : c === "moderate" ? "#de9328" : "#c7cdd6");
const trendGlyph = (t: QualityRead["trend"]): string => (t === "rising" ? "↗" : t === "falling" ? "↘" : t === "stable" ? "→" : "");

function qLabel(id: QualityRead["id"], lang: Lang): string {
  const q = QUALITY_BY_ID[id];
  return lang === "IS" ? q.is : q.en;
}

// ── Radar ────────────────────────────────────────────────────────────────────
/** Split a long axis label into (at most) two balanced lines so it doesn't overflow
 *  the radar horizontally. Short single-word labels stay on one line. */
function wrapLabel(s: string): string[] {
  if (s.length <= 12) return [s];
  const words = s.split(" ");
  if (words.length < 2) return [s];
  let best = 1, bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ").length, b = words.slice(i).join(" ").length;
    const diff = Math.abs(a - b);
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

function Radar({ points, color, className = "w-full max-w-[260px]" }: { points: Array<{ label: string; pct: number | null }>; color: string; className?: string }) {
  const withPct = points.filter((p) => p.pct != null);
  if (withPct.length < 3) return null; // a radar needs at least a triangle
  const n = withPct.length, cx = 110, cy = 104, r = 78;
  const ang = (i: number) => (-90 + (i * 360) / n) * (Math.PI / 180);
  const at = (i: number, rad: number) => ({ x: cx + rad * Math.cos(ang(i)), y: cy + rad * Math.sin(ang(i)) });
  const poly = withPct.map((p, i) => { const q = at(i, (r * (p.pct ?? 0)) / 100); return `${q.x},${q.y}`; }).join(" ");
  return (
    // Extra horizontal padding + side-aware anchoring so long labels (e.g. "Anaerobic
    // reserve (D′)") sit outside the chart instead of clipping at the edge.
    <svg viewBox="-30 -6 280 220" className={className} role="img">
      {[25, 50, 75, 100].map((ring) => (
        <polygon key={ring} points={withPct.map((_, i) => { const q = at(i, (r * ring) / 100); return `${q.x},${q.y}`; }).join(" ")}
          fill="none" stroke="#e3e1d9" strokeWidth={1} />
      ))}
      {withPct.map((_, i) => { const q = at(i, r); return <line key={i} x1={cx} y1={cy} x2={q.x} y2={q.y} stroke="#e3e1d9" strokeWidth={1} />; })}
      <polygon points={poly} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2} />
      {withPct.map((p, i) => {
        const q = at(i, r + 9);
        const dx = q.x - cx;
        const anchor = Math.abs(dx) < 2 ? "middle" : dx > 0 ? "start" : "end";
        const lines = wrapLabel(p.label);
        return (
          <text key={i} x={q.x} y={q.y} fontSize={7.5} fill="#5b6470" textAnchor={anchor} dominantBaseline="middle">
            {lines.map((ln, k) => (
              <tspan key={k} x={q.x} dy={k === 0 ? (lines.length > 1 ? "-0.45em" : "0") : "1em"}>{ln}</tspan>
            ))}
          </text>
        );
      })}
    </svg>
  );
}

/** The radar plus a click-to-enlarge modal (a bigger copy of the same chart). */
function ZoomableRadar({ points, color, title }: { points: Array<{ label: string; pct: number | null }>; color: string; title: string }) {
  const [open, setOpen] = React.useState(false);
  const enough = points.filter((p) => p.pct != null).length >= 3;
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!enough) return <Radar points={points} color={color} />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Click to enlarge" aria-label="Enlarge radar"
        className="block w-full cursor-zoom-in rounded-lg transition hover:bg-slate-50">
        <Radar points={points} color={color} />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)} role="dialog" aria-modal="true">
          <div className="relative w-full max-w-[560px] rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">{title}</h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100">&times;</button>
            </div>
            <Radar points={points} color={color} className="mx-auto w-full max-w-[520px]" />
          </div>
        </div>
      ) : null}
    </>
  );
}

function Chip({ text, tone, trend = null }: { text: string; tone: "green" | "amber"; trend?: QualityRead["trend"] }) {
  const bg = tone === "green" ? "#e7f2ec" : "#fbf1e0", fg = tone === "green" ? "#1c7a4a" : "#a86a12";
  const g = trendGlyph(trend);
  return <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: bg, color: fg }}>{text}{g ? <span className="ml-1 font-normal" aria-label={trend ?? undefined}>{g}</span> : null}</span>;
}

/** Trend as a word in the PDF (the arrow glyphs are not in the PDF fonts). */
const TREND_PDF: Record<"rising" | "stable" | "falling", { en: string; is: string }> = {
  rising: { en: "up", is: "upp" }, stable: { en: "steady", is: "stöðugt" }, falling: { en: "down", is: "niður" },
};

const TREND_WORD: Record<"rising" | "falling", { en: string; is: string }> = { rising: { en: "Improving", is: "Á uppleið" }, falling: { en: "Dropping", is: "Á niðurleið" } };

/** Qualities with a 3+ point trend that is moving — named next to the chips, no click needed. */
function TrendLine({ athlete, lang }: { athlete: AthleteProfile; lang: Lang }) {
  const is = lang === "IS";
  const by = (tr: "rising" | "falling") => athlete.qualities.filter((q) => q.value != null && q.trend === tr).map((q) => qLabel(q.id, lang));
  const rows = (["rising", "falling"] as const).map((tr) => ({ tr, names: by(tr) })).filter((r) => r.names.length);
  if (!rows.length) return null;
  return (
    <div className="flex flex-col gap-0.5 text-[11px] text-slate-600" title={is ? "Þróun úr 3 eða fleiri mælingum (±5 % áður en breyting er kölluð)." : "Trend from 3 or more measurements (±5 % before a change is called)."}>
      {rows.map((r) => (
        <span key={r.tr}><b className="font-semibold">{trendGlyph(r.tr)} {is ? TREND_WORD[r.tr].is : TREND_WORD[r.tr].en}:</b> {r.names.join(", ")}</span>
      ))}
    </div>
  );
}

/**
 * Movement-style chip — a DESCRIPTIVE style label (linear ↔ multidirectional) from the
 * IMA clock + free-running read, self-contained. It is a style, not a quality/strength,
 * so it sits as its own chip, never on the radar. Renders nothing without enough data.
 */
function MovementStyleChip({ playerId, lang }: { playerId: string; lang: Lang }) {
  const [label, setLabel] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!playerId) { setLabel(null); return; }
    let alive = true;
    (async () => {
      const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token;
      if (!tok) return;
      const res = await fetch(`/api/coach/load/movement-style?player=${playerId}`, { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } });
      const j = await res.json().catch(() => null);
      if (alive) setLabel(j?.ok && j.hasData ? (j.style?.label ?? null) : null);
    })();
    return () => { alive = false; };
  }, [playerId]);
  if (!label || label === "insufficient") return null;
  const is = lang === "IS";
  const map: Record<string, { en: string; is: string; bg: string; fg: string }> = {
    multidirectional: { en: "Multidirectional", is: "Fjölstefnu", bg: "#eaecfb", fg: "#2740e6" },
    linear: { en: "Linear runner", is: "Línulegur hlaupari", bg: "#e7f2ec", fg: "#1c7a4a" },
    balanced: { en: "Balanced style", is: "Jafnvægis-stíll", bg: "#f0eee6", fg: "#6f6d64" },
  };
  const m = map[label];
  if (!m) return null;
  return (
    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ backgroundColor: m.bg, color: m.fg }}
      title={is ? "Hreyfistíll úr IMA-klukku + free-running — lýsandi stíll, ekki gæði (línulegur ≠ verri). Sjá Power Curve Intelligence." : "Movement style from IMA clock + free-running — a descriptive style, not a quality (linear ≠ worse). See Power Curve Intelligence."}>
      {is ? m.is : m.en}
    </span>
  );
}

// ── Panels ───────────────────────────────────────────────────────────────────
function AthletePanel({ athlete, t, lang, playerId }: { athlete: AthleteProfile | null; t: Strings; lang: Lang; playerId: string }) {
  if (!athlete || athleteQualitiesWithData(athlete) === 0) {
    return <div className="text-[13px] text-slate-400">{t.noAxis}</div>;
  }
  const pts = athlete.qualities.map((q) => ({ label: qLabel(q.id, lang), pct: q.value == null ? null : q.positionPercentile }));
  return (
    <div className="space-y-2">
      <ZoomableRadar points={pts} color="#2740e6" title={lang === "IS" ? "Sem íþróttamaður" : "As an athlete"} />
      <div className="flex flex-wrap gap-1.5">
        {(athlete.allStrengths ?? athlete.strengths).slice(0, 3).map((q) => <Chip key={q.id} tone="green" text={qLabel(q.id, lang)} trend={q.trend} />)}
        {(athlete.allWeaknesses ?? athlete.weaknesses).slice(0, 3).map((q) => <Chip key={q.id} tone="amber" text={qLabel(q.id, lang)} trend={q.trend} />)}
        {/* Descriptive movement STYLE — its own chip, never a radar/quality axis. */}
        <MovementStyleChip playerId={playerId} lang={lang} />
      </div>
      <TrendLine athlete={athlete} lang={lang} />
      {/* Fitness-test benchmark vs published male-football norm — flags MAS/MSS under the realistic
          target (the squad-relative radar above stays the operative read; this is the absolute reference). */}
      {(() => {
        const isIS = lang === "IS";
        const checks: Array<{ label: string; c: FitnessClassification; val: number }> = [];
        const aer = athlete.qualities.find((q) => q.id === "aerobic_endurance");
        if (aer?.value != null && /km\/?h/i.test(aer.unit)) checks.push({ label: isIS ? "Loftháð (MAS)" : "Aerobic (MAS)", c: classifyFitness(MAS_BENCHMARK, aer.value), val: aer.value });
        const spd = athlete.qualities.find((q) => q.id === "speed");
        const spdBm = fitnessBenchmarkFor("sprint_max");
        if (spd?.value != null && /km\/?h/i.test(spd.unit) && spdBm) checks.push({ label: isIS ? "Hraði (MSS)" : "Speed (MSS)", c: classifyFitness(spdBm, spd.value), val: spd.value });
        if (!checks.length) return null;
        return (
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 px-2.5 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{isIS ? "Viðmið (birt norm)" : "Benchmark (published norm)"}</div>
            <div className="mt-0.5 flex flex-col gap-0.5 text-[11px]">
              {checks.map((x, i) => (
                <span key={i} className={x.c.underBenchmark ? "font-medium text-amber-800" : "text-slate-600"}>
                  {x.label} <b className="tabular-nums">{x.val}</b> {x.c.unit} · {isIS ? BAND_LABEL[x.c.band].is : BAND_LABEL[x.c.band].en}
                  {x.c.underBenchmark ? ` ⚠ ${isIS ? `undir marki (${x.c.target})` : `below target (${x.c.target})`}` : ""}
                </span>
              ))}
            </div>
          </div>
        );
      })()}
      <p className="text-[11px] text-slate-500">{t.athleteNote}</p>
    </div>
  );
}

function FootballerPanel({ footballer, t, lang }: { footballer: PlayerAnalysis | null; t: Strings; lang: Lang }) {
  if (!footballer || footballer.goalkeeper || footballer.metrics.length === 0) {
    return <div className="text-[13px] text-slate-400">{t.noAxis}</div>;
  }
  const cats = ["attacking", "possession", "defending"] as const;
  const catLabel: Record<string, { en: string; is: string }> = {
    attacking: { en: "Attacking", is: "Sókn" }, possession: { en: "Possession", is: "Boltameðferð" }, defending: { en: "Defending", is: "Vörn" },
  };
  const isIS = lang === "IS";
  const pts = cats.map((c) => ({ label: isIS ? catLabel[c].is : catLabel[c].en, pct: footballer.byCategory[c] }));
  return (
    <div className="space-y-2">
      <ZoomableRadar points={pts} color="#7a5cc4" title={isIS ? "Sem fótboltamaður" : "As a footballer"} />
      <div className="flex flex-wrap gap-1.5">
        {footballer.strengths.slice(0, 3).map((m) => <Chip key={m.key} tone="green" text={m.label} />)}
        {footballer.weaknesses.slice(0, 3).map((m) => <Chip key={m.key} tone="amber" text={m.label} />)}
      </div>
      <p className="text-[11px] text-slate-500">{t.fbNote}</p>
    </div>
  );
}

function CrossLinks({ links, t, lang }: { links: CrossLink[]; t: Strings; lang: Lang }) {
  if (!links.length) return null;
  const isIS = lang === "IS";
  return (
    <div className="rounded-xl border border-[#e3e1d9] bg-[#faf9f5] p-3">
      <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">⚡ {t.crossLinks}</div>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.id} className="text-[13px] text-slate-800">
            <span className="font-medium">{isIS ? l.is : l.en}</span>
            <span className="ml-1 text-slate-500">— {l.evidence.map((e) => (isIS ? e.is : e.en)).join(" · ")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AthleteDetails({ athlete, t, lang }: { athlete: AthleteProfile; t: Strings; lang: Lang }) {
  const rows = athlete.qualities.filter((q) => q.value != null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="py-1 pr-3 font-semibold">{t.quality}</th>
            <th className="py-1 pr-3 font-semibold">{t.value}</th>
            <th className="py-1 pr-3 font-semibold">{t.pctl}</th>
            <th className="py-1 pr-3 font-semibold">{t.source}</th>
            <th className="py-1 pr-3 font-semibold">{t.date}</th>
            <th className="py-1 pr-3 font-semibold">{t.conf}</th>
            <th className="py-1 pr-1 font-semibold">{t.trend}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((q) => (
            <tr key={q.id} className="border-t border-[#eceae2]">
              <td className="py-1 pr-3 font-medium text-slate-800">{qLabel(q.id, lang)}</td>
              <td className="py-1 pr-3 tabular-nums text-slate-700">{q.value}{q.unit ? ` ${q.unit}` : ""}</td>
              <td className="py-1 pr-3">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2 w-8 rounded-full" style={{ background: `linear-gradient(90deg, ${pctColor(q.positionPercentile)} ${q.positionPercentile ?? 0}%, #eceae2 ${q.positionPercentile ?? 0}%)` }} />
                  <span className="tabular-nums text-slate-700">{q.positionPercentile ?? "—"}</span>
                  <span className="text-[10px] text-slate-400">{q.benchmark === "position" ? t.benchPos : t.benchSquad}</span>
                </span>
              </td>
              <td className="py-1 pr-3 text-slate-600">{q.source ?? "—"}</td>
              <td className="py-1 pr-3 text-slate-500">{q.date ?? "—"}</td>
              <td className="py-1 pr-3">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: confDot(q.confidence) }} />
                  {q.confidence === "high" ? t.confHigh : q.confidence === "moderate" ? t.confMod : t.confLow}
                </span>
              </td>
              <td className="py-1 pr-1 text-slate-600">{trendGlyph(q.trend)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NarrativeBlock({ n, t }: { n: Narrative; t: Strings }) {
  if (!n) return null;
  const paras: Array<{ label?: string; text?: string }> = [
    { text: n.footballerRead }, { text: n.athleteRead }, { text: n.crossRead }, { label: t.roleFit, text: n.roleFit },
  ].filter((p) => (p.text ?? "").trim());
  if (!(n.profile ?? "").trim() && paras.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#eceae2] bg-[#faf9f5] p-3">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">{t.read}</span>
        <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-[10px] font-semibold text-[#2740e6]">{t.aiLabel}</span>
      </div>
      {(n.profile ?? "").trim() ? <p className="text-[14px] font-semibold text-slate-900">{n.profile}</p> : null}
      <div className="mt-1.5 space-y-1.5">
        {paras.map((p, i) => (
          <p key={i} className="text-[13px] leading-relaxed text-slate-700">
            {p.label ? <span className="font-semibold text-slate-800">{p.label}: </span> : null}{p.text}
          </p>
        ))}
      </div>
    </div>
  );
}

function ImproveBlock({ items, t, lang }: { items: DevItem[]; t: Strings; lang: Lang }) {
  return (
    <div className="rounded-xl border border-[#f0e2c8] bg-[#fdf8ee] p-3">
      <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "#a86a12" }}>{t.improve}</div>
      {items.length === 0 ? (
        <p className="text-[13px] text-slate-500">{t.improveNone}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((d) => (
            <li key={`${d.axis}-${d.key}`} className="text-[13px] text-slate-800">
              <span className="font-semibold">{lang === "IS" ? d.label.is : d.label.en}</span>
              {d.percentile != null ? <span className="ml-1 text-[11px] text-slate-500">({d.percentile}{lang === "IS" ? ". percentíl" : "th %ile"})</span> : null}
              <span className="ml-1">— {lang === "IS" ? d.lever.is : d.lever.en}</span>
              {d.lever.cite ? <span className="ml-1 text-[11px] italic text-slate-400"><CiteRefs text={d.lever.cite} is={lang === "IS"} /></span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
type LinkRow = { name: string; passes: number; obv: number };
type PassingLinks = { matches: number; passesTo: LinkRow[]; passesFrom: LinkRow[] };

const linkLast = (n: string) => n.split(" ").slice(-1)[0];
const linkObv = (v: number) => (v >= 0 ? "+" : "") + v.toFixed(2);

function LinkCol({ title, rows }: { title: string; rows: LinkRow[] }) {
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{title}</div>
      {rows.length ? (
        <ul className="space-y-0.5">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-slate-700">{linkLast(r.name)}</span>
              <span className="shrink-0 tabular-nums"><b className="text-slate-800">{r.passes}</b> <span className={`text-[11px] font-medium ${r.obv >= 0 ? "text-emerald-600" : "text-red-500"}`}>{linkObv(r.obv)}</span></span>
            </li>
          ))}
        </ul>
      ) : <p className="text-[11px] text-slate-400">—</p>}
    </div>
  );
}

/** Who this player combines with — from StatsBomb OBV passing combinations, aggregated
 *  across ingested matches. Descriptive; adds the "who" behind the season Pass OBV. */
function PassingLinksBlock({ links, is }: { links: PassingLinks | null; is: boolean }) {
  if (!links || (links.passesTo.length === 0 && links.passesFrom.length === 0)) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">🔗 {is ? "Sendinga-tengingar" : "Passing links"}
        <span className="ml-1 font-normal normal-case tracking-normal text-slate-400">· {links.matches} {is ? "leikir" : "matches"}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <LinkCol title={is ? "Sendir mest á" : "Passes most to"} rows={links.passesTo} />
        <LinkCol title={is ? "Fær mest frá" : "Receives most from"} rows={links.passesFrom} />
      </div>
      <p className="mt-1.5 text-[10px] text-slate-400">{is ? "StatsBomb OBV sendingar; sendingar + virði (OBV). Lýsandi." : "StatsBomb OBV combinations; passes + value (OBV). Descriptive."}</p>
    </div>
  );
}

/** Player signature / archetype (fusion #3) — engine × driver × output + most-similar players. */
function SignatureBlock({ sig, is }: { sig: SignatureRead | null; is: boolean }) {
  if (!sig || !sig.applicable) return null; // outfield-only; GK handled by the footballer panel
  const confWord = is ? { high: "há", medium: "meðal", low: "lág" }[sig.confidence] : sig.confidence;
  const covered = sig.axes.filter((a) => a.score != null);
  return (
    <div className="rounded-xl border border-[#eceae2] bg-[#faf9f5] p-3">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: "#2740e6" }}>{is ? "Leikmanns-erkitýpa (fusion)" : "Player archetype (fusion)"}</span>
        <span className="text-[11px] text-slate-400">{is ? "vissa" : "conf"}: {confWord}</span>
      </div>
      <p className="text-[14px] font-bold text-slate-900">{sig.verdict[is ? "is" : "en"]}</p>
      <ul className="mt-1 space-y-0.5">
        {sig.facts.map((f, i) => <li key={i} className="text-[12.5px] text-slate-600">• {f[is ? "is" : "en"]}</li>)}
      </ul>
      {sig.neighbours.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {sig.neighbours.map((n) => (
            <span key={n.playerId} className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600">
              {n.name} <span className="tabular-nums text-slate-400">{n.similarity}%</span>
            </span>
          ))}
        </div>
      )}
      {covered.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-4">
          {covered.map((a) => (
            <div key={a.key} className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">{a.label[is ? "is" : "en"]}</span>
              <span className="tabular-nums font-semibold text-slate-700">{Math.round(a.score as number)}</span>
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
        {is ? "Reglur reikna — ekki AI. Líkindi = hundraðsraðir innan stöðu; skátalestur, snertir aldrei readiness." : "Rules compute — not AI. Similarity = position percentiles; a scouting read, never touches readiness."} · {sig.citation}
      </p>
    </div>
  );
}

/** Peak-period fall-off SHAPE (total distance, context only — never graded vs Ju Table 2). */
// DSI (Dynamic Strength Index = CMJ peak force ÷ IMTP peak force) — the athlete-side
// force-vs-power read, from the same engine maths that drives the strength block emphasis.
// Descriptive; shown alongside the VALD numbers (CMJ + IMTP) it is derived from.
type DsiReadUI = {
  dsi: { ratio: number; tier: string; recommendation: string } | null;
  coverage: string;
  confidence: "high" | "moderate" | "low";
  basis: "squad" | "absolute";
  reason: { en: string; is: string };
};
const DSI_TIER: Record<string, { en: string; is: string; note_en: string; note_is: string; tone: string }> = {
  ballistic:    { en: "Ballistic bias",        is: "Ballistic-halli",      note_en: "Strong relative to ballistic output — bias power / fast force (RFD).", note_is: "Sterkur miðað við ballistic afköst — halla að afli / hröðum krafti (RFD).", tone: "#2740e6" },
  concurrent:   { en: "Concurrent",            is: "Samhliða",             note_en: "Balanced — alternate max-strength + ballistic work.",                  note_is: "Jafnvægi — skiptast á max-styrk og ballistic vinnu.",                   tone: "#6f6d64" },
  max_strength: { en: "Max-strength headroom", is: "Max-styrks svigrúm",   note_en: "Already expresses force fast — raising the max-strength ceiling is the next gain.", note_is: "Tjáir kraft nú þegar hratt — að hækka max-styrks þakið er næsta framför.", tone: "#1c7a4a" },
};
// How fast the force comes in the mid-thigh pull (2026-12-04): the same numbers as the DSI page, beside the team median.
const FT_ROWS: Array<{ key: ImtpForceTimeKey; unit: string; en: string; is: string }> = [
  { key: "imtpRfd50Ns", unit: "N/s", en: "Force rise 0–0.05 s (RFD 0–50 ms)", is: "Kraftaukning 0–0,05 s (RFD 0–50 ms)" },
  { key: "imtpRfd100Ns", unit: "N/s", en: "Force rise 0–0.1 s (RFD 0–100 ms)", is: "Kraftaukning 0–0,1 s (RFD 0–100 ms)" },
  { key: "imtpRfd200Ns", unit: "N/s", en: "Force rise 0–0.2 s (RFD 0–200 ms)", is: "Kraftaukning 0–0,2 s (RFD 0–200 ms)" },
  { key: "imtpRfd250Ns", unit: "N/s", en: "Force rise 0–0.25 s (RFD 0–250 ms)", is: "Kraftaukning 0–0,25 s (RFD 0–250 ms)" },
];
const FT_FORCE_ROWS: typeof FT_ROWS = [
  { key: "imtpPeakForceN", unit: "N", en: "Max force", is: "Hámarkskraftur" },
  { key: "imtpForce100N", unit: "N", en: "Force at 0.1 s", is: "Kraftur við 0,1 s" },
  { key: "imtpForce200N", unit: "N", en: "Force at 0.2 s", is: "Kraftur við 0,2 s" },
];
/** Every row of the table, player beside the team: max force and force in N, the share of max force, then how fast (N/s). */
function forceTimeRows(ft: ImtpForceTime, is: boolean): Array<{ label: string; me: string; team: string }> {
  const v = (x: number | null, unit: string) => (x == null ? "—" : `${x.toLocaleString(is ? "is-IS" : "en-GB")} ${unit}`);
  const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x)}%`);
  const of = (r: (typeof FT_ROWS)[number]) => ({ label: is ? r.is : r.en, me: v(ft.values[r.key], r.unit), team: v(ft.teamMedian[r.key], r.unit) });
  return [
    ...FT_FORCE_ROWS.map(of),
    ...(ft.share ? [
      { label: is ? "% af hámarkskrafti við 0,1 s" : "% of max force at 0.1 s", me: pct(ft.share.pct100), team: pct(ft.shortTeam?.pct100) },
      { label: is ? "% af hámarkskrafti við 0,2 s" : "% of max force at 0.2 s", me: pct(ft.share.pct200), team: pct(ft.shortTeam?.pct200) },
    ] : []),
    ...FT_ROWS.map(of),
  ];
}
function ForceTimeTable({ ft, is }: { ft: ImtpForceTime | null; is: boolean }) {
  if (!ft) return null;
  const n = (x: number | null) => (x == null ? "—" : x.toLocaleString(is ? "is-IS" : "en-GB"));
  return (
    <div className="mt-3 border-t border-slate-100 pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-[12px] font-semibold text-slate-700">{is ? "Hve hratt krafturinn kemur (IMTP)" : "How fast the force comes (IMTP)"}</h4>
        <span className="text-[10px] text-slate-400">{ft.testDate ?? "—"}{ft.old ? (is ? " · eldra en 12 mán." : " · older than 12 months") : ""}{ft.trialsLeftOut > 0 ? (is ? ` · ${ft.trialsLeftOut} misheppnuðu togi sleppt (undir 70 % af besta)` : ` · ${ft.trialsLeftOut} failed pull left out (under 70 % of the best)`) : ""}</span>
      </div>
      {ft.share && (
        <p className="mt-1 text-[12px] text-slate-600">
          {ft.short && ft.shortTeam
            ? <><span className="font-semibold text-slate-900">{is ? SHORT_GROUP_TEXT[ft.short.group].title.is : SHORT_GROUP_TEXT[ft.short.group].title.en}.</span> {shortLine(ft.short, ft.shortTeam, is ? "IS" : "EN")}</>
            : <span className="font-semibold text-slate-900">{shareLine(ft.share, is ? "IS" : "EN")}</span>}
        </p>
      )}
      {ft.relLowThird && (
        <p className={`mt-1 text-[12px] font-semibold ${ft.relLowThird.inSession ? "text-[#de9328]" : "text-slate-500"}`}>
          {ft.relLowThird.inSession
            ? (is ? `Neðsti þriðjungur liðsins í togi á kg (${ft.relLowThird.value.toFixed(1).replace(".", ",")} N/kg, mörk ${ft.relLowThird.lower.toFixed(1).replace(".", ",")}, ${ft.relLowThird.n} prófaðir) → markmiðið „Meiri styrkur“ boðið; þunga lyftan aldrei léttari, 3 prósentustigum þyngri (sömu sett og endurtekningar).`
                  : `Lowest third of the team in pull per kg (${ft.relLowThird.value.toFixed(1)} N/kg, edge ${ft.relLowThird.lower.toFixed(1)}, ${ft.relLowThird.n} tested) → "More strength" goal offered; the heavy lift is never made lighter — 3 points heavier (same sets and reps).`)
            : (is ? `Neðsti þriðjungur liðsins í togi á kg (${ft.relLowThird.value.toFixed(1).replace(".", ",")} N/kg), en togprófið er eldra en 8 vikna — æfingin breytist ekki fyrr en nýtt próf kemur.`
                  : `Lowest third of the team in pull per kg (${ft.relLowThird.value.toFixed(1)} N/kg), but the pull test is older than 8 weeks — the session won't change until a new test.`)}
        </p>
      )}
      {ft.rfdLowThird && (
        <p className={`mt-1 text-[12px] font-semibold ${ft.rfdLowThird.inSession ? "text-[#de9328]" : "text-slate-500"}`}>
          {ft.rfdLowThird.inSession
            ? (is ? `Neðsti þriðjungur liðsins í RFD 0–0,1 s (undir ${n(ft.rfdLowThird.lower)} N/s, ${ft.rfdLowThird.n} prófaðir) → viðbragðsstökk á MD-4 og MD-3 (hliðarhopp ef æfingin hefur ekkert stökk).`
                  : `Lowest third of the team in RFD 0–0.1 s (under ${n(ft.rfdLowThird.lower)} N/s, ${ft.rfdLowThird.n} tested) → reactive jump work on MD-4 and MD-3 (a lateral bound if the session has no jump).`)
            : (is ? `Neðsti þriðjungur liðsins í RFD 0–0,1 s (undir ${n(ft.rfdLowThird.lower)} N/s), en togprófið er eldra en 8 vikna — æfingin breytist ekki fyrr en nýtt próf kemur.`
                  : `Lowest third of the team in RFD 0–0.1 s (under ${n(ft.rfdLowThird.lower)} N/s), but the pull test is older than 8 weeks — the session won't change until a new test.`)}
        </p>
      )}
      <table className="mt-1 w-full text-[12px]">
        <thead><tr className="text-[10px] text-slate-400"><th className="py-0.5 text-left font-normal" scope="col">&nbsp;</th><th className="py-0.5 text-right font-normal" scope="col">{is ? "Leikmaður" : "Player"}</th><th className="py-0.5 text-right font-normal" scope="col">{is ? `Miðgildi liðs (${ft.teamN})` : `Team median (${ft.teamN})`}</th></tr></thead>
        <tbody>
          {forceTimeRows(ft, is).map((r) => (
            <tr key={r.label} className="border-t border-slate-50">
              <th scope="row" className="py-0.5 text-left font-normal text-slate-600">{r.label}</th>
              <td className="whitespace-nowrap py-0.5 pl-2 text-right font-semibold tabular-nums text-slate-900">{r.me}</td>
              <td className="whitespace-nowrap py-0.5 pl-2 text-right tabular-nums text-slate-500">{r.team}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-slate-500">
        {unitNote(is ? "IS" : "EN")}
        {ft.share ? (is ? " Prósentan er talin umfram líkamsþyngd en N-tölurnar eru með líkamsþyngd, svo ef þú deilir í þær færðu hærri tölu. Hún er aðeins sýnd og breytir engri æfingu." : " The % is counted above body weight while the N include it, so dividing them gives a higher number. It is shown only and changes no session.") : ""}
      </p>
      <p className="mt-1 text-[10px] text-slate-400">{is ? "Aðeins RFD 0–0,1 s og tog á kg stýra æfingu (neðsti þriðjungur liðsins, regla MicroPulse); hitt er til samhengis. Snemm-RFD fer mikið eftir því hvernig togið byrjar; lestu þróunina. RFD 0–0,05 og 0–0,1 s er meðaltal tveggja bestu toganna; VALD-matið hér að ofan sýnir meðaltal allra, svo talan þar er önnur. Viðmið: " : "Only RFD 0–0.1 s and pull per kg steer a session (the team's lowest third, MicroPulse's rule); the rest is context. Early RFD depends a lot on how the pull starts; read the trend. RFD 0–0.05 and 0–0.1 s is the mean of the two best pulls; the VALD Assessment above shows the mean of all of them, so its number differs. Reference: "}{ft.evidence}</p>
    </div>
  );
}

function DsiBlock({ dsi, ft, is }: { dsi: DsiReadUI | null; ft: ImtpForceTime | null; is: boolean }) {
  if (!dsi && !ft) return null;
  if (!dsi) return <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3"><ForceTimeTable ft={ft} is={is} /></div>;
  const r = dsi.dsi;
  const tier = r ? DSI_TIER[r.tier] : null;
  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">Dynamic Strength Index (DSI)</h3>
        <span className="text-[10px] text-slate-400">{is ? "CMJ ÷ IMTP hámarkskraftur" : "CMJ ÷ IMTP peak force"}</span>
      </div>
      {r && tier ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <div className="text-2xl font-bold tabular-nums" style={{ color: tier.tone }}>{r.ratio.toFixed(2)}</div>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: tier.tone + "1a", color: tier.tone }}>{is ? tier.is : tier.en}</span>
          <p className="min-w-[200px] flex-1 text-xs text-slate-600">{is ? tier.note_is : tier.note_en}</p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">{is ? dsi.reason.is : dsi.reason.en}</p>
      )}
      {r && (
        <p className="mt-2 text-[10px] text-slate-400">
          {dsi.basis === "squad" ? (is ? "Liðs-afstætt (squad-tertílur)" : "Team-relative (squad tertiles)") : (is ? "Algild textbook-bönd" : "Absolute textbook bands")}
          {" · "}{is ? "vissa" : "conf"}: {dsi.confidence}
          {" · "}{is ? "lýsandi — breytir aldrei readiness-dómnum" : "descriptive — never the readiness verdict"}
        </p>
      )}
      <ForceTimeTable ft={ft} is={is} />
    </div>
  );
}

/** Strength and power, in total and per kg: the player's own read first, then the player beside the team's middle, the whole
 *  team behind "Show the whole team" (relPower, the DSI page's own table). Shown only. */
export function PowerBlock({ t, playerId, is }: { t: PowerTable | null; playerId: string; is: boolean }) {
  const me = t?.rows.find((r) => r.playerId === playerId);
  if (!t || !me) return null;
  const lang = is ? "IS" : "EN";
  const read = powerRead(me, lang);
  const pair = powerPairLine(t, lang, playerId);
  const retests = [...retestPlayerLines(me, lang), shareRetestLine(me, lang)].filter(Boolean);
  const cell = (k: string) => { const x = RETEST_TESTS.find((v) => v.key === k); return x ? rowRetest(me, x.key) : null; };
  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
      <h3 className="text-sm font-semibold text-slate-800">{is ? POWER_TITLE.is : POWER_TITLE.en}</h3>
      {read && <p className="mt-1 text-[14px] font-semibold text-slate-900">{read} ({is ? "á kg, miðað við miðju liðsins" : "per kg, against the team's middle"})</p>}
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-600">
        <li>{powerPlayerLine(me, t.team, lang)}</li>
        {pair && <li>{pair}</li>}
        <li>{powerHeadline(lang)}</li>
      </ul>
      {retests.length > 0 && (
        <div className="mt-2 text-[12px] text-slate-600">
          <p className="font-semibold text-slate-900">{is ? RETEST_TITLE.is : RETEST_TITLE.en}</p>
          <ul className="space-y-0.5">{retests.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      )}
      <table className="mt-2 w-full text-[12px]">
        <thead><tr className="text-[10px] text-slate-400"><th className="py-0.5 text-left font-normal" scope="col">&nbsp;</th><th className="py-0.5 text-right font-normal" scope="col">{is ? "Leikmaður" : "Player"}</th>{retests.length > 0 && <th className="py-0.5 pl-2 text-right font-normal" scope="col">{is ? RETEST_COL.is : RETEST_COL.en}</th>}<th className="py-0.5 text-right font-normal" scope="col">{is ? "Miðja liðsins" : "Team's middle"}</th></tr></thead>
        <tbody>
          {POWER_COLS.map((c) => (
            <tr key={c.key} className="border-t border-slate-50">
              <th scope="row" className="py-0.5 text-left font-normal text-slate-600">{is ? c.label.is : c.label.en}</th>
              <td className="whitespace-nowrap py-0.5 pl-2 text-right font-semibold tabular-nums text-slate-900">{powerValue(me[c.key], c.key, lang)} {me[c.key] == null ? "" : c.unit}</td>
              {retests.length > 0 && <td className={`py-0.5 pl-2 text-right font-semibold tabular-nums ${cell(c.key) ? RETEST_TEXT_TONE[cell(c.key)!.status] : ""}`}>{cell(c.key) ? retestCell(cell(c.key)!, lang) : ""}</td>}
              <td className="whitespace-nowrap py-0.5 pl-2 text-right tabular-nums text-slate-500">{t.team ? `${powerValue(t.team[c.key], c.key, lang)} ${c.unit}` : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-slate-500">{powerConfidence(t, lang)} {is ? "Aðeins sýnt: breytir engri æfingu." : "Shown only: it changes no session."}</p>
      <ShowDetails label={{ EN: "Show the whole team", IS: "Sýna allt liðið" }}>
        <RelPowerTable t={t} lang={lang} playerId={playerId} />
        <p className="mt-3 text-[11px] text-slate-500">{powerMethod(lang)}</p>
        {retests.length > 0 && <p className="mt-1 text-[11px] text-slate-500">{retestMethod(t, lang)}</p>}
        <p className="mt-1 text-[11px] text-slate-500">{is ? "Heimildir: " : "Evidence: "}{t.evidence}</p>
      </ShowDetails>
    </div>
  );
}

/** A descriptive side block (running profile / left–right balance): verdict → facts → a small table. */
function SideBlock({ read }: { read: BlockRead | null }) {
  if (!read) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <h3 className="text-sm font-semibold text-slate-800">{read.title}</h3>
      <p className="mt-1 text-[14px] font-semibold text-slate-900">{read.verdict}</p>
      {read.facts.length ? (
        <ul className="mt-1 space-y-0.5 text-[12px] text-slate-600">{read.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
      ) : null}
      {read.rows.length ? (
        <table className="mt-2 w-full text-[12px]">
          <tbody>
            {read.rows.map(([k, v], i) => (
              <tr key={i} className="border-t border-[#eceae2]">
                <td className="py-1 pr-3 text-slate-600">{k}</td>
                <td className="py-1 tabular-nums text-slate-800">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">{read.footnote}</p>
    </div>
  );
}

function PeakShapeBlock({ shape, is }: { shape: PeakShapeTrack | null; is: boolean }) {
  if (!shape || !shape.available || shape.read === "na") return null;
  const dot = shape.read === "sustains" ? "#1c7a4a" : shape.read === "steep" ? "#a83e28" : "#de9328";
  const word = shape.read === "sustains" ? { en: "holds well", is: "heldur vel" }
    : shape.read === "steep" ? { en: "steep fall-off", is: "bratt fall" }
    : { en: "moderate fall-off", is: "hóflegt fall" };
  const ret = shape.retain5 ?? shape.retain3;
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
        <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: dot }} />
        {is ? "Hámarks-lögun" : "Peak-period shape"}
        <span className="font-normal normal-case tracking-normal text-slate-500">— {is ? word.is : word.en}</span>
      </div>
      <p className="mt-1 tabular-nums text-[13px] text-slate-700">
        1-mín {shape.w1?.toFixed(0) ?? "–"} → 3-mín {shape.w3?.toFixed(0) ?? "–"} → 5-mín {shape.w5?.toFixed(0) ?? "–"} m/min
        {ret != null ? <span className="text-slate-500"> · {is ? "heldur" : "keeps"} {ret}% {is ? "yfir" : "over"} {shape.retain5 != null ? "5" : "3"} {is ? "mín" : "min"}</span> : null}
      </p>
      <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{shape.note[is ? "is" : "en"]}</p>
    </div>
  );
}

export default function TotalPlayerProfile({ onPlayerChange }: { onPlayerChange?: (playerId: string) => void } = {}) {
  const [langRaw] = useLang();
  const lang: Lang = langRaw === "IS" ? "IS" : "EN";
  const t = T[lang];
  const [list, setList] = React.useState<ListItem[] | null>(null);
  const [sel, setSel] = React.useState<string>("");
  // Share the selected player with a parent (e.g. the embedded Form vs State panel), so switching here
  // switches there too. The parent passes a stable setter, so this only fires on a real change.
  React.useEffect(() => { if (sel) onPlayerChange?.(sel); }, [sel, onPlayerChange]);
  const [total, setTotal] = React.useState<TotalPlayerAnalysis | null>(null);
  const [narrative, setNarrative] = React.useState<Narrative>(null);
  const [development, setDevelopment] = React.useState<DevItem[]>([]);
  const [passingLinks, setPassingLinks] = React.useState<PassingLinks | null>(null);
  const [peakShape, setPeakShape] = React.useState<PeakShapeTrack | null>(null);
  const [vald, setVald] = React.useState<ValdSlice | null>(null);
  const [dsi, setDsi] = React.useState<DsiReadUI | null>(null);
  const [forceTime, setForceTime] = React.useState<ImtpForceTime | null>(null);
  const [strengthPower, setStrengthPower] = React.useState<PowerTable | null>(null);
  const [runningProfile, setRunningProfile] = React.useState<RunningProfile>(null);
  const [fieldTests, setFieldTests] = React.useState<FieldTestLatest | null>(null);
  const [signature, setSignature] = React.useState<SignatureRead | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [details, setDetails] = React.useState(false);

  const token = React.useCallback(async () => (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? null, []);

  React.useEffect(() => {
    (async () => {
      const tok = await token(); if (!tok) return;
      const res = await fetch("/api/coach/total-player-analysis?list=1", { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } });
      const j = await res.json();
      if (j.ok) { setList(j.players ?? []); if (j.players?.[0]) setSel(j.players[0].playerId); }
    })();
  }, [token]);

  React.useEffect(() => {
    if (!sel) return;
    (async () => {
      setBusy(true); setDetails(false); setNarrative(null); setDevelopment([]); setPassingLinks(null); setPeakShape(null); setVald(null); setDsi(null); setForceTime(null); setRunningProfile(null); setFieldTests(null);
      try {
        const tok = await token(); if (!tok) return;
        const res = await fetch(`/api/coach/total-player-analysis?playerId=${encodeURIComponent(sel)}&lang=${lang}&prose=1`, { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } });
        const j = await res.json();
        if (res.ok && j.ok) { setTotal(j.total); setNarrative(j.narrative ?? null); setDevelopment(j.development ?? []); setPassingLinks(j.passingLinks ?? null); setPeakShape(j.peakShape ?? null); setVald(j.vald ?? null); setDsi(j.dsi ?? null); setForceTime(j.imtpForceTime ?? null); setStrengthPower(j.strengthPower ?? null); setRunningProfile(j.runningProfile ?? null); setFieldTests(j.fieldTests ?? null); }
        else { setTotal(null); }
      } finally { setBusy(false); }
    })();
  }, [sel, lang, token]);

  React.useEffect(() => {
    if (!sel) { setSignature(null); return; }
    let alive = true;
    (async () => {
      const tok = await token(); if (!tok) return;
      const j = await fetch(`/api/coach/player-signature?playerId=${encodeURIComponent(sel)}`, { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } }).then((x) => x.json()).catch(() => null);
      if (alive) setSignature(j?.ok ? (j.read as SignatureRead) : null);
    })();
    return () => { alive = false; };
  }, [sel, token]);

  const selName = list?.find((p) => p.playerId === sel)?.name ?? "";

  const exportPdf = React.useCallback(async () => {
    if (!total) return;
    setPdfBusy(true);
    try {
      const fb = total.footballer && !total.footballer.goalkeeper ? {
        role: total.footballer.role,
        strengths: total.footballer.strengths.slice(0, 4).map((m) => ({ label: m.label, percentile: m.percentile })),
        weaknesses: total.footballer.weaknesses.slice(0, 4).map((m) => ({ label: m.label, percentile: m.percentile })),
      } : null;
      const ath = total.athlete && athleteQualitiesWithData(total.athlete) > 0 ? {
        qualities: total.athlete.qualities.filter((q) => q.value != null).map((q) => ({
          label: lang === "IS" ? QUALITY_BY_ID[q.id].is : QUALITY_BY_ID[q.id].en,
          value: String(q.value), unit: q.unit, percentile: q.positionPercentile, verdict: q.verdict, source: q.source, date: q.date,
          trend: q.trend ? (lang === "IS" ? TREND_PDF[q.trend].is : TREND_PDF[q.trend].en) : null,
        })),
      } : null;
      const is = lang === "IS";
      const radar = ath ? {
        title: is ? "Sem íþróttamaður (percentíl)" : "As an athlete (percentile)",
        metrics: total.athlete!.qualities.filter((q) => q.value != null && q.positionPercentile != null)
          .map((q) => ({ label: qLabel(q.id, lang), percentile: q.positionPercentile as number })),
      } : null;
      const dsiTier = dsi?.dsi ? DSI_TIER[dsi.dsi.tier] : null;
      const dsiBlock: BlockRead | null = dsi ? {
        title: "Dynamic Strength Index (DSI)",
        verdict: dsi.dsi && dsiTier ? `${dsi.dsi.ratio.toFixed(2)} · ${is ? dsiTier.is : dsiTier.en}` : (is ? dsi.reason.is : dsi.reason.en),
        facts: [
          ...(dsiTier ? [is ? dsiTier.note_is : dsiTier.note_en] : []),
          ...(forceTime?.short && forceTime.shortTeam
            ? [`${is ? SHORT_GROUP_TEXT[forceTime.short.group].title.is : SHORT_GROUP_TEXT[forceTime.short.group].title.en}: ${shortLine(forceTime.short, forceTime.shortTeam, is ? "IS" : "EN")}`]
            : forceTime?.share ? [shareLine(forceTime.share, is ? "IS" : "EN")] : []),
        ],
        // Player (team median), the same rows as on the page; the RFD 0–0.05 / 0–0.25 s rows and the "(RFD 0–100 ms)" part are left out to fit the narrow card.
        rows: forceTime ? forceTimeRows(forceTime, is).filter((r) => !/0–(50|250) ms/.test(r.label)).map((r): [string, string] => [r.label.replace(/ \(RFD.*\)$/, ""), `${r.me} (${is ? "lið" : "team"} ${r.team})`]) : [],
        footnote: is ? "CMJ ÷ IMTP hámarkskraftur. Lýsandi — breytir aldrei readiness-dómnum." : "CMJ ÷ IMTP peak force. Descriptive — never the readiness verdict.",
      } : null;
      const mePower = strengthPower?.rows.find((r) => r.playerId === sel);
      const powerBlock: BlockRead | null = strengthPower && mePower ? {
        title: is ? POWER_TITLE.is : POWER_TITLE.en,
        verdict: powerRead(mePower, lang) || powerPlayerLine(mePower, strengthPower.team, lang),
        facts: [...retestPlayerLines(mePower, lang), powerPairLine(strengthPower, lang, sel), powerHeadline(lang)].filter(Boolean),
        rows: POWER_COLS.map((c): [string, string] => [is ? c.label.is : c.label.en, `${powerValue(mePower[c.key], c.key, lang)} ${c.unit}${strengthPower.team ? ` (${is ? "lið" : "team"} ${powerValue(strengthPower.team[c.key], c.key, lang)})` : ""}`]),
        footnote: `${is ? "Á kg, miðað við miðju liðsins. Aðeins sýnt: breytir engri æfingu." : "Per kg, against the team's middle. Shown only: it changes no session."} ${powerConfidence(strengthPower, lang)}`,
      } : null;
      const blocks = [dsiBlock, powerBlock, runningProfileRead(runningProfile, is, fieldTests), symmetryRead(vald, is, fieldTests)].filter((b): b is BlockRead => !!b);
      const valdPayload = valdHasData(vald) ? (() => {
        const cmp = buildValdCompare(vald, is);
        const plan = buildValdTrainingPlan(vald, is);
        return {
          title: is ? "VALD-mat" : "VALD Assessment",
          compareTitle: is ? "Hvernig hann stendur" : "How he compares",
          note: cmp.note,
          compare: cmp.rows.map((r) => ({ label: r.label, value: r.value, band: r.band, read: r.bandLabel })),
          groups: buildValdGroups(vald, is),
          footnote: is
            ? "Sömu tölur og á VALD-mati. Frammistöðu-lestur — snertir aldrei readiness eða meiðsla-mat."
            : "The same numbers as the VALD Assessment. A performance read — never touches readiness or the injury view.",
          trainingFocus: plan.hasData ? {
            title: is ? "Þjálfunar-áhersla (reglur)" : "Training focus (rules)",
            verdict: plan.verdict,
            priorities: plan.priorities.map((p) => ({ quality: p.quality, value: p.value, band: p.band, bandLabel: p.bandLabel, lever: p.lever, cite: p.cite })),
            strengthsLabel: is ? "Sterkt" : "On track",
            strengths: plan.strengths,
          } : null,
        };
      })() : null;
      const payload: PlayerProfilePdfPayload = {
        playerName: selName || total.playerId || "Player",
        position: list?.find((p) => p.playerId === sel)?.position ?? null,
        minutes: total.footballer?.minutes ?? null,
        headline: total.headline ? (lang === "IS" ? total.headline.is : total.headline.en) : null,
        aiGenerated: !!narrative,
        narrative,
        footballer: fb,
        athlete: ath,
        radar,
        blocks,
        crossLinks: total.crossLinks.map((l) => ({ text: lang === "IS" ? l.is : l.en, evidence: l.evidence.map((e) => (lang === "IS" ? e.is : e.en)).join(" · ") })),
        development: development.map((d) => ({ label: lang === "IS" ? d.label.is : d.label.en, percentile: d.percentile, lever: lang === "IS" ? d.lever.is : d.lever.en, cite: d.lever.cite })),
        vald: valdPayload,
      };
      await downloadPlayerProfilePdf(payload, lang);
    } finally { setPdfBusy(false); }
  }, [total, narrative, development, lang, selName, sel, list, vald, dsi, forceTime, strengthPower, runningProfile, fieldTests]);

  if (list && list.length === 0) return null; // no roster → nothing to show

  const athlete = total?.athlete ?? null;
  const headline = total?.headline ? (lang === "IS" ? total.headline.is : total.headline.en) : null;

  return (
    <section className="rounded-2xl border border-[#e3e1d9] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">{t.heading}</h2>
        {list && list.length > 0 ? (
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">{t.pick}</span>
            <select value={sel} onChange={(e) => setSel(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
              {list.map((p) => (
                <option key={p.playerId} value={p.playerId}>
                  {p.name}{p.position ? ` · ${p.position}` : ""}{!p.has.footballer && !p.has.athlete ? " · —" : ""}
                </option>
              ))}
            </select>
            {total ? (
              <button onClick={exportPdf} disabled={pdfBusy}
                className="rounded-lg border border-[#2740e6] px-2.5 py-1 text-[13px] font-semibold text-[#2740e6] hover:bg-[#eef0fb] disabled:opacity-50">
                {pdfBusy ? t.pdfBusy : `↓ ${t.pdf}`}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {busy && !total ? <p className="mt-3 text-sm text-slate-400">…</p> : null}

      {total ? (
        <div className="mt-3 space-y-3">
          {/* Layer 0 — one-line verdict, first and boldest */}
          {headline ? <p className="text-[15px] font-bold text-slate-900">{headline}</p> : null}
          {!athlete && !total.footballer ? <p className="text-[13px] text-slate-500">{t.noData}</p> : null}

          {/* Written coach read (AI, labelled — only phrases the numbers) */}
          <NarrativeBlock n={narrative} t={t} />

          {/* Layer 1 — two labelled reads, side by side */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#eceae2] p-3">
              <div className="mb-1 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "#7a5cc4" }}>{t.footballer}</div>
              <FootballerPanel footballer={total.footballer} t={t} lang={lang} />
            </div>
            <div className="rounded-xl border border-[#eceae2] p-3">
              <div className="mb-1 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "#2740e6" }}>{t.athlete}</div>
              <AthletePanel athlete={athlete} t={t} lang={lang} playerId={sel} />
            </div>
          </div>

          <CrossLinks links={total.crossLinks} t={t} lang={lang} />

          {/* Player signature / archetype — engine × driver × output + most-similar players */}
          <SignatureBlock sig={signature} is={lang === "IS"} />

          {/* VALD Assessment — all CMJ / IMTP / limb-strength numbers + the compare panel */}
          <ValdAssessmentBlock vald={vald} playerId={sel} is={lang === "IS"} />

          {/* Dynamic Strength Index — derived from the CMJ + IMTP peak forces above */}
          <DsiBlock dsi={dsi} ft={forceTime} is={lang === "IS"} />

          {/* Strength and power, in total and per kg — the DSI page's table, this player marked */}
          <PowerBlock t={strengthPower} playerId={sel} is={lang === "IS"} />
          <PlayerJumpStrategy playerId={sel} isEN={lang !== "IS"} />

          {/* Running profile + left–right balance — descriptive side blocks, shown not judged */}
          {(() => {
            const run = runningProfileRead(runningProfile, lang === "IS", fieldTests);
            const sym = symmetryRead(vald, lang === "IS", fieldTests);
            if (!run && !sym) return null;
            return (
              <div className="grid gap-3 sm:grid-cols-2">
                <SideBlock read={run} />
                <SideBlock read={sym} />
              </div>
            );
          })()}

          {/* Peak-period fall-off shape — total distance, context (same read as Match Movement) */}
          <PeakShapeBlock shape={peakShape} is={lang === "IS"} />

          {/* Passing links — who this player combines with (StatsBomb OBV combinations) */}
          <PassingLinksBlock links={passingLinks} is={lang === "IS"} />

          {/* How to improve the weak areas — rule-based levers, cited + overridable */}
          {(athlete || total.footballer) ? <ImproveBlock items={development} t={t} lang={lang} /> : null}

          {/* Movement Screen — latest video-based landing/mobility/hop screen as an
              athlete-axis input (finding → corrective/strength lever + confidence).
              Self-contained; silent until a screen exists. Never the readiness colour. */}
          <MovementScreenTpaCard playerId={sel} isEN={lang !== "IS"} />

          {/* The one individualised plan — the capstone synthesis: prehab +
              corrective + strength emphasis + rehab, merged from the reconciled
              ledger. The cards below are its detail. Never the readiness colour. */}
          <IndividualisedPlanCard playerId={sel} isEN={lang !== "IS"} />

          {/* Unified deficit ledger — every source (movement screen, screening
              form, VALD, …) reconciled into one ranked list, feeding the corrective
              and strength plans. Coach-overridable; silent until a source has data.
              Descriptive — never the readiness colour. */}
          <UnifiedDeficitLedgerCard playerId={sel} isEN={lang !== "IS"} />

          {/* Strength plan — the periodization consumer of the same ledger:
              strength/power/asymmetry deficits → emphasis + VBT targeting. Silent
              until a strength-feeding deficit exists. Never the readiness colour. */}
          <StrengthPlanCard playerId={sel} isEN={lang !== "IS"} />

          {/* Goal plans (lota 1): coach-only preview of the 8-week add-on MicroPulse would suggest for top speed /
              acceleration / braking / vertical jump. Nothing is saved or sent. Never the readiness colour. */}
          <GoalPlanPreviewCard key={sel} playerId={sel} isEN={lang !== "IS"} />

          {/* Coverage + drill-downs */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            {athlete ? <span>{t.coverage}: {athleteQualitiesWithData(athlete)} {t.of} {athlete.coverage.all?.total ?? athlete.coverage.totalQualities} {t.qualities}</span> : null}
            {total.coverage.sources.length ? <span>· {t.sources}: {total.coverage.sources.join(", ")}</span> : null}
            <span className="text-slate-400">· {t.perf}</span>
          </div>
          <div className="flex flex-wrap gap-2 text-[12px]">
            <Link href="/coach/force-plate" className="rounded-lg border border-slate-200 px-2 py-1 font-medium text-[#2740e6] hover:bg-slate-50">{t.forcePlates} →</Link>
            <Link href="/coach/lv-profile" className="rounded-lg border border-slate-200 px-2 py-1 font-medium text-[#2740e6] hover:bg-slate-50">{t.vbt} →</Link>
            <Link href="/coach/match-movement" className="rounded-lg border border-slate-200 px-2 py-1 font-medium text-[#2740e6] hover:bg-slate-50">{t.movement} →</Link>
          </div>

          {/* Layer 2 — details behind a toggle */}
          {athlete && athleteQualitiesWithData(athlete) > 0 ? (
            <div>
              <button onClick={() => setDetails((v) => !v)} className="text-[12px] font-semibold text-[#2740e6] hover:underline">
                {details ? t.hideDetails : t.showDetails}
              </button>
              {details ? (
                <div className="mt-2 rounded-xl border border-[#eceae2] p-3">
                  <AthleteDetails athlete={athlete} t={t} lang={lang} />
                  <p className="mt-2 text-[11px] text-slate-400">{t.aiTag}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
