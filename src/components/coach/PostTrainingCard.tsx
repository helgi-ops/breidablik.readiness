"use client";

/**
 * PostTrainingCard — the Post-Training page. Two rule-based checks read one session:
 *   "Did we do enough?" (movement vs what the MD-day should give, from each player's own match — sessionEnough)
 *   "Session vs plan"   (GPS vs the coach's readiness-adjusted pre-session plan — plannedVsActual)
 * plus where the load came from (drillReport) and return-to-training.
 *
 * Layered read (docs/explainability-first.md):
 *   (0) ONE verdict that reads both checks together (they can disagree: on plan but light for the day), its
 *       counterfactual and its confidence;
 *   (1) four plain facts, where the load came from, and the players to look at — no click;
 *   (2) "Behind the numbers": the per-player table (movement + plan in one), all metrics, the movement and drill
 *       tables, return-to-training and the method — closed until opened.
 * Rules decide; no AI. Never the readiness colour. The PDF prints the same data (PostTrainingPagePdf).
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import {
  PVA_KPIS, PVA_LABEL,
  type PlannedVsActual, type PvaStatus, type KpiCompare,
} from "@/lib/micropulse/loadPlan/plannedVsActual";
import { ChevronDown, Download, Lightbulb } from "lucide-react";
import PagePurpose from "@/components/coach/PagePurpose";
import SessionEnoughCard from "@/components/coach/SessionEnoughCard";
import SessionDrillsCard from "@/components/coach/SessionDrillsCard";
import { DrillWhyPoints, DrillWhySums } from "@/components/coach/DrillWhyCard";
import { STIMULUS_LABEL } from "@/lib/micropulse/drillIntensity/stimulus";
import SessionHeartRate from "@/components/coach/SessionHeartRate";
import { useMeasuredIntensity } from "@/components/coach/MeasuredIntensity";
import { peakForReport, usualForReport, type Bi as IntensityBi, type UsualRead } from "@/lib/micropulse/drillIntensity";
import type { DrillReport } from "@/lib/micropulse/drillReport";
import type { ExplosiveSession } from "@/lib/micropulse/explosiveEfforts/session";
import { KIND_LABEL } from "@/lib/micropulse/explosiveEfforts";
import { hrLine } from "@/lib/micropulse/drillReport/hr";
import { INTENSITY_KEYS, INTENSITY_LABEL, INTENSITY_UNIT, INTENSITY_WHY, PER_MIN_KEYS, PER_MIN_LABEL, PER_MIN_WHY, fmtIntensity, fmtPerMin, type IntensityKey, type PerMinKey, type SessionIntensityBlock } from "@/lib/micropulse/load/sessionIntensity";
import {
  DAY_TYPE_LABEL, ENOUGH_LABEL, ENOUGH_TECH, isContextOnly,
  type PlayerVerdict, type SessionEnough, type TeamVerdict,
} from "@/lib/micropulse/sessionEnough";

type Bi = { en: string; is: string };
type Rpe = { rpe: number | null; sessionLoad: number | null; durationMin: number | null; n: number };
type RttSummaryPlayer = {
  playerId: string;
  name: string;
  currentlyInjured: boolean;
  rtpStatus: string | null;
  rtpStage: number | null;
  started: boolean;
  thisWeek: { status: "under" | "on" | "over"; loadActual: number; loadTarget: number; deltaPct: number; inProgress: boolean } | null;
};
type Resp = {
  ok: boolean;
  sessionDate: string | null;
  teamName: string | null;
  plannedVsActual: PlannedVsActual | null;
  rpe: Rpe | null;
  playersCaptured?: number;
  enough?: SessionEnough | null;
  drills?: DrillReport | null;
  explosive?: ExplosiveSession | null;
  intensity?: SessionIntensityBlock | null;
  error?: string;
};
type Tone = "green" | "amber" | "red" | "rtp" | "cobalt" | "neutral";

const fmt = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("en-US"));
const fmt1 = (n: number | null | undefined) => (n == null ? "—" : String(Math.round(n * 10) / 10));
const MIN_USUAL = 3;

// Status colour always comes with its word. Tailwind emerald/amber/rose are remapped to the brand ramps in globals.css.
const TONE_DOT: Record<Tone, string> = {
  green: "bg-emerald-600", amber: "bg-amber-500", red: "bg-rose-600", rtp: "bg-[#7a5cc4]", cobalt: "bg-[#2740e6]", neutral: "bg-slate-400",
};
const TONE_TEXT: Record<Tone, string> = {
  green: "text-emerald-800", amber: "text-amber-800", red: "text-rose-800", rtp: "text-[#4f3590]", cobalt: "text-[#2740e6]", neutral: "text-slate-600",
};
const TONE_CHIP: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800", amber: "bg-amber-50 text-amber-800", red: "bg-rose-50 text-rose-800",
  rtp: "bg-[#efe9fa] text-[#4f3590]", cobalt: "bg-[#e6e9fc] text-[#2740e6]", neutral: "bg-slate-100 text-slate-700",
};
const PVA_TONE: Record<PvaStatus, Tone> = { on: "green", over: "amber", well_over: "red", under: "amber", well_under: "red", na: "neutral" };
const PVA_WORD: Record<PvaStatus, Bi> = {
  on: { en: "on plan", is: "á áætlun" }, over: { en: "over plan", is: "yfir áætlun" }, well_over: { en: "well over plan", is: "vel yfir áætlun" },
  under: { en: "under plan", is: "undir áætlun" }, well_under: { en: "well under plan", is: "vel undir áætlun" }, na: { en: "—", is: "—" },
};
// "Did we do enough?" counts over the day as enough (overNote says it) — its statuses are toned on that scale.
const ENOUGH_TONE: Record<PvaStatus, Tone> = { on: "green", over: "green", well_over: "amber", under: "amber", well_under: "red", na: "neutral" };
const VERDICT_TONE: Record<TeamVerdict, Tone> = { yes: "green", mostly: "amber", no: "red" };
const PLAYER: Record<PlayerVerdict, { word: Bi; tone: Tone; rank: number }> = {
  short: { word: { en: "short", is: "vantaði" }, tone: "red", rank: 0 },
  partly: { word: { en: "partly", is: "að hluta" }, tone: "amber", rank: 1 },
  enough: { word: { en: "enough", is: "nóg" }, tone: "green", rank: 2 },
  recovery: { word: { en: "recovering", is: "í endurheimt" }, tone: "neutral", rank: 3 },
  partial_session: { word: { en: "shortened", is: "styttri æfing" }, tone: "neutral", rank: 4 },
  no_data: { word: { en: "no data", is: "engin gögn" }, tone: "neutral", rank: 5 },
};
const LEVEL_RANK = { low: 0, moderate: 1, high: 2 } as const;
type Level = keyof typeof LEVEL_RANK;
const LEVEL_WORD: Record<Level, Bi> = { high: { en: "High", is: "Há" }, moderate: { en: "Moderate", is: "Miðlungs" }, low: { en: "Low", is: "Lág" } };

/**
 * One colour per drill in "Where the load came from" — only to tell the bars apart (shown, not judged).
 * Deliberately no green / amber / red (those mean a verdict) and no RTP purple; cobalt leads. Warm-ups stay grey.
 * Assigned in session order, so a drill keeps its colour whatever the sort.
 */
const DRILL_COLORS = ["#2740e6", "#0e8a8a", "#3d9be0", "#1b2a7a", "#b04a8c", "#5f7396"] as const;
const WARMUP_COLOR = "#a8b0bd";
function drillColors(units: Array<{ key: string; warmup: boolean }>): Map<string, string> {
  const out = new Map<string, string>();
  let i = 0;
  for (const u of units) out.set(u.key, u.warmup ? WARMUP_COLOR : DRILL_COLORS[i++ % DRILL_COLORS.length]);
  return out;
}

function Dot({ tone, size = "h-2 w-2" }: { tone: Tone; size?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 rounded-full ${size} ${TONE_DOT[tone]}`} />;
}
function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${TONE_CHIP[tone]}`}><Dot tone={tone} />{children}</span>;
}

export default function PostTrainingCard({ date, onDateChange }: { date?: string; onDateChange?: (d: string) => void }) {
  const [data, setData] = useState<Resp | null>(null);
  const [rtt, setRtt] = useState<RttSummaryPlayer[]>([]);
  // Which date the shown data/error belong to — loading is derived from it, so the effect sets state only after
  // the fetch resolves.
  const key = date ?? "";
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: Resp | null = null;
      let nextRtt: RttSummaryPlayer[] = [];
      let nextErr: string | null = null;
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const headers = { Authorization: `Bearer ${session?.access_token ?? ""}` };
        // The report and the return-to-training snapshot (same source as the PDF) load side by side.
        const rttP = fetch("/api/coach/return-to-training/summary", { headers })
          .then(async (r) => (r.ok ? (((await r.json()).players ?? []) as RttSummaryPlayer[]) : []))
          .catch(() => [] as RttSummaryPlayer[]);
        const res = await fetch(`/api/coach/post-training${key ? `?date=${key}` : ""}`, { headers });
        const j = (await res.json()) as Resp;
        if (!res.ok) nextErr = j.error ?? "Failed";
        else { next = j; nextRtt = await rttP; }
      } catch (e) {
        nextErr = e instanceof Error ? e.message : "Network error";
      }
      if (cancelled) return;
      setErr(nextErr);
      if (next) { setData(next); setRtt(nextRtt); }
      setLoadedKey(key);
    })();
    return () => { cancelled = true; };
  }, [key]);
  const loading = loadedKey !== key;

  const pva = data?.plannedVsActual ?? null;
  const enough = data?.enough ?? null;
  const drills = data?.drills ?? null;
  // Each tied drill against its own usual (the mean of its GPS runs before this day) — shown, not judged.
  const hasTied = !!drills?.units.some((u) => u.tied);
  const measured = useMeasuredIntensity(hasTied);
  const reportDate = data?.sessionDate ?? null;
  const usual = useMemo<Map<string, UsualRead>>(
    () => (drills?.state === "ok" && reportDate ? usualForReport(drills.units, measured, reportDate) : new Map()),
    [drills, measured, reportDate],
  );
  const matchPeak = useMemo<Map<string, IntensityBi>>(
    () => (drills?.state === "ok" && reportDate ? peakForReport(drills.units, measured, reportDate) : new Map()),
    [drills, measured, reportDate],
  );
  const explosive = data?.explosive ?? null;
  const intensity = data?.intensity ?? null;
  const avail = useMemo(() => new Set(pva?.availableKpis ?? PVA_KPIS), [pva]);
  // The ~4 headline metrics (capability-aware) — also the PDF's per-player columns.
  const headKpis = (["totalDistance", "playerLoad", "hsr", "efforts", "ima", "sprint", "imaAccel", "imaDecel", "imaCod", "jumps", "impacts"] as const)
    .filter((k) => avail.has(k)).slice(0, 4);
  const gpsClub = avail.has("totalDistance");

  const downloadPdf = async () => {
    if (!data?.sessionDate) return;
    setPdfBusy(true);
    try {
      const { downloadPostTrainingPagePdf } = await import("@/components/coach/PostTrainingPagePdf");
      await downloadPostTrainingPagePdf({
        sessionDate: data.sessionDate, teamName: data.teamName, plannedVsActual: data.plannedVsActual, rpe: data.rpe,
        playersCaptured: data.playersCaptured, enough, drills, rtt, headKpis: [...headKpis], gpsClub, explosive, intensity,
        usual: Object.fromEntries([...usual].map(([k, v]) => [k, v.text])),
        matchPeak: Object.fromEntries(matchPeak),
      });
    } catch (e) {
      console.warn("Post-training PDF failed:", e);
    } finally { setPdfBusy(false); }
  };

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        {data?.sessionDate && (pva?.mdLabel || enough?.mdLabel || enough?.dayType) && (
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#2740e6]">
            {[pva?.mdLabel ?? enough?.mdLabel, enough?.dayType ? L(DAY_TYPE_LABEL[enough.dayType]) : null].filter(Boolean).join(" · ")}
          </div>
        )}
        <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">{T("Post-training report", "Eftir æfingu")}</h1>
        <PagePurpose en="review how today's session compared to the plan and to what the day should give" is="fara yfir hvernig æfing dagsins var miðað við áætlun og það sem dagurinn á að gefa" />
        {data?.sessionDate && (
          <div className="text-sm text-slate-500">
            {[data.teamName, data.sessionDate, data.rpe?.durationMin != null ? `${fmt(data.rpe.durationMin)} ${T("min", "mín")}` : null,
              data.playersCaptured != null ? `${data.playersCaptured} ${T("players", "leikmenn")}` : null].filter(Boolean).join(" · ")}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2.5">
        {onDateChange && (
          <div className="flex flex-col gap-1">
            <label htmlFor="pt-date" className="text-xs font-semibold text-slate-500">{T("Session", "Æfing")}</label>
            <input
              id="pt-date"
              type="date"
              value={date ?? ""}
              max={today}
              onChange={(e) => onDateChange(e.target.value)}
              title={T("Pick a day (empty = most recent session)", "Veldu dag (tómt = nýjasta æfing)")}
              className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
          </div>
        )}
        {data?.sessionDate && (
          <button
            type="button"
            onClick={() => void downloadPdf()}
            disabled={pdfBusy}
            title={T("Download this page as a PDF (same data as on screen)", "Sækja þessa síðu sem PDF (sömu gögn og á skjánum)")}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#2740e6] px-4 text-sm font-semibold text-white hover:bg-[#1f33b8] disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {pdfBusy ? T("Generating…", "Bý til…") : T("Download PDF", "Sækja PDF")}
          </button>
        )}
      </div>
    </div>
  );


  const shell = (body: React.ReactNode) => <div className="space-y-5">{header}{body}</div>;

  if (loading) return shell(<div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{T("Loading post-training report…", "Sæki skýrslu…")}</div>);
  if (err) return shell(<div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{err}</div>);
  if (!data) return null;
  if (!data.sessionDate) {
    return shell(
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        {T("No captured session was found on or before this date. Once a session's data is in the system, this page reads it against the plan and against what the day should give.",
          "Engin skráð æfing fannst á eða fyrir þennan dag. Þegar gögn æfingar eru komin inn ber þessi síða hana saman við áætlun og það sem dagurinn á að gefa.")}
      </div>,
    );
  }

  // ── The two checks ─────────────────────────────────────────────────────────
  const hasPlan = !!pva?.hasPlan;
  const pl = hasPlan ? pva!.team.find((t) => t.kpi === "playerLoad") ?? null : null;
  const enoughOk = !!enough && (enough.state === "ok" || enough.state === "no_md");
  const ev: TeamVerdict | null = enough?.state === "ok" ? enough.verdict : null;
  const md = pva?.mdLabel ?? enough?.mdLabel ?? null;
  const mdTxt = md ?? T("the day", "daginn");
  const plStatus: PvaStatus = pl?.status ?? "na";
  const plUnder = plStatus === "under" || plStatus === "well_under";
  const plAbove = plStatus === "over" || plStatus === "well_over";

  // One headline that reads both checks together. Rules only.
  let headline: string;
  if (ev && pl && plStatus !== "na") {
    if (ev === "yes") headline = plUnder
      ? T(`Enough for ${mdTxt}, though under the plan.`, `Nóg fyrir ${mdTxt}, þó undir áætlun.`)
      : plAbove ? T(`Enough for ${mdTxt} — and above the plan.`, `Nóg fyrir ${mdTxt} — og yfir áætlun.`)
      : T(`Enough for ${mdTxt}, and on plan.`, `Nóg fyrir ${mdTxt}, og á áætlun.`);
    else if (plUnder) headline = ev === "mostly"
      ? T(`Under the plan, and only mostly enough for ${mdTxt}.`, `Undir áætlun, og bara að mestu nóg fyrir ${mdTxt}.`)
      : T(`Under the plan, and not enough for ${mdTxt}.`, `Undir áætlun, og ekki nóg fyrir ${mdTxt}.`);
    else headline = ev === "mostly"
      ? T(`The session hit the plan — but the plan was a little light for ${mdTxt}.`, `Æfingin náði áætlun — en áætlunin var aðeins of létt fyrir ${mdTxt}.`)
      : T(`The session hit the plan — but the plan was light for ${mdTxt}.`, `Æfingin náði áætlun — en áætlunin var of létt fyrir ${mdTxt}.`);
  } else if (enoughOk) {
    headline = L(enough!.headline);
  } else if (hasPlan) {
    headline = pva!.summary;
  } else {
    headline = T("No plan and no match reference for this session — the numbers below are shown, not judged.",
      "Engin áætlun og ekkert leikviðmið fyrir þessa æfingu — tölurnar hér að neðan eru sýndar, ekki metnar.");
  }
  // The sentence under it: what each check found, in plain words.
  const because: string[] = [];
  // The movement fact, not the engine's headline (it opens with "No —" and would repeat the verdict above).
  if (ev && pl && plStatus !== "na" && enoughOk) because.push(L(enough!.facts[0] ?? enough!.headline));
  if (pl && pl.pctOfPlan != null) because.push(T(`Player Load reached ${pl.pctOfPlan}% of the plan (${fmt(pl.actual)} of ${fmt(pl.planned)}) — ${L(PVA_WORD[plStatus])}.`, `Player Load náði ${pl.pctOfPlan}% af áætlun (${fmt(pl.actual)} af ${fmt(pl.planned)}) — ${L(PVA_WORD[plStatus])}.`));
  else if (!enoughOk && hasPlan && pva!.summary !== headline) because.push(pva!.summary);

  // Confidence = the weaker of the two reads.
  const squad = pva?.players.length || enough?.confidence.squad || data.playersCaptured || 0;
  const captured = data.playersCaptured ?? 0;
  const cov = squad > 0 ? captured / squad : 0;
  const rpeLogged = !!(data.rpe && data.rpe.rpe != null);
  const planLevel: Level = cov >= 0.8 && rpeLogged ? "high" : cov >= 0.5 ? "moderate" : "low";
  const levels: Level[] = [...(hasPlan ? [planLevel] : []), ...(enoughOk ? [enough!.confidence.level] : [])];
  const level: Level = levels.length ? levels.reduce((a, b) => (LEVEL_RANK[b] < LEVEL_RANK[a] ? b : a)) : planLevel;
  const levelTone: Tone = level === "high" ? "green" : level === "moderate" ? "amber" : "neutral";

  // First names unless two players share one (two Viktors → full names for both).
  const allNames = [...(enough?.players ?? []).map((p) => p.name), ...(pva?.players ?? []).map((p) => p.name), ...rtt.map((p) => p.name)];
  const firstCount = new Map<string, Set<string>>();
  for (const n of allNames) { const f = n.split(" ")[0]; firstCount.set(f, (firstCount.get(f) ?? new Set()).add(n)); }
  const firstName = (n: string) => { const f = n.split(" ")[0]; return (firstCount.get(f)?.size ?? 0) > 1 ? n : f; };

  // ── Layer 1 facts ──────────────────────────────────────────────────────────
  const judgedVars = enoughOk && ev ? enough!.team.filter((t) => t.focus && !isContextOnly(t.key) && t.pctOfTarget != null) : [];
  const lowest = judgedVars.length ? judgedVars.reduce((a, b) => ((b.pctOfTarget ?? 999) < (a.pctOfTarget ?? 999) ? b : a)) : null;
  const returning = rtt.filter((p) => p.currentlyInjured || p.started);
  const overRamp = returning.filter((p) => p.thisWeek?.status === "over");
  type Fact = { value: React.ReactNode; label: string; sub?: string; tone?: Tone; rtp?: boolean };
  const facts: Fact[] = [];
  if (lowest) facts.push({
    value: `${lowest.pctOfTarget}%`,
    label: judgedVars.length > 1 ? T(`Lowest movement vs ${mdTxt} target`, `Lægsta hreyfing miðað við markmið ${mdTxt}`) : T(`Movement vs ${mdTxt} target`, `Hreyfing miðað við markmið ${mdTxt}`),
    sub: judgedVars.map((t) => `${L(ENOUGH_LABEL[t.key])} ${fmt(t.actual)} ${T("of", "af")} ${fmt(t.dayTarget)}`).join(" · ") + T(" per player", " á leikmann"),
    tone: ENOUGH_TONE[lowest.status],
  });
  if (pl) facts.push({
    value: pl.pctOfPlan == null ? "—" : `${pl.pctOfPlan}%`,
    label: T("Player Load vs plan", "Player Load miðað við áætlun"),
    sub: `${fmt(pl.actual)} ${T("of", "af")} ${fmt(pl.planned)} ${T("planned", "áætlað")}${pva!.readinessAdjustPct !== 0 ? T(` · targets readiness-adjusted ${pva!.readinessAdjustPct > 0 ? "+" : ""}${pva!.readinessAdjustPct}%`, ` · markmið leiðrétt fyrir ástandi ${pva!.readinessAdjustPct > 0 ? "+" : ""}${pva!.readinessAdjustPct}%`) : ""}`,
    tone: PVA_TONE[plStatus],
  });
  facts.push(rpeLogged
    ? { value: <>{data.rpe!.rpe}<span className="text-lg text-slate-500">/10</span></>, label: T("How hard it felt", "Hve erfitt það var"),
        sub: `${data.rpe!.n} ${data.rpe!.n === 1 ? T("response", "svar") : T("responses", "svör")}${data.rpe!.sessionLoad != null ? T(` · internal load ${fmt(data.rpe!.sessionLoad)} AU`, ` · innra álag ${fmt(data.rpe!.sessionLoad)} AU`) : ""}` }
    : { value: "—", label: T("How hard it felt", "Hve erfitt það var"), sub: T("no effort logged yet", "engin áreynsla skráð enn") });
  const fmtPm = (v: number, d: number) => { const x = v.toFixed(d); return IS ? x.replace(".", ",") : x; };
  // Per minute: how hard the session was minute for minute (squad median). Shown, not judged.
  if (intensity?.median.mPerMin != null) {
    const md = intensity.median;
    facts.push({
      value: <>{fmtIntensity("mPerMin", md.mPerMin, IS)}<span className="text-lg text-slate-500"> m/{T("min", "mín")}</span></>,
      label: T("Per minute (squad median)", "Á mínútu (miðgildi hóps)"),
      sub: [
        md.plPerMin != null ? T(`load ${fmtIntensity("plPerMin", md.plPerMin)} / min`, `álag ${fmtIntensity("plPerMin", md.plPerMin, true)} / mín`) : null,
        md.pm?.hsr != null ? T(`high-speed ${fmtPerMin("hsr", md.pm.hsr)} m / min`, `háhraði ${fmtPerMin("hsr", md.pm.hsr, true)} m / mín`) : null,
        md.pm?.expl != null ? T(`explosive ${fmtPerMin("expl", md.pm.expl)} / min`, `sprengiátök ${fmtPerMin("expl", md.pm.expl, true)} / mín`) : null,
        md.pm?.minutes != null ? T(`${md.pm.minutes} min session`, `${md.pm.minutes} mín æfing`) : null,
      ].filter(Boolean).join(" · "),
    });
  }
  if (explosive?.mean != null) {
    const gamesShare = drills?.state === "ok" ? drills.units.filter((u) => u.kind !== "other").reduce((s, u) => s + (u.share.expl ?? 0), 0) : 0;
    facts.push({
      value: fmt1(explosive.mean),
      label: T("Explosive efforts per player", "Sprengiátök á leikmann"),
      sub: [
        explosive.pctOfUsual != null
          ? T(`${explosive.pctOfUsual}% of a usual training day (${fmt1(explosive.usual)})`, `${explosive.pctOfUsual}% af venjulegum æfingadegi (${fmt1(explosive.usual)})`)
          : T(`usual day builds from ${MIN_USUAL} sessions (${explosive.usualSessions} so far)`, `venjulegur dagur myndast eftir ${MIN_USUAL} æfingar (${explosive.usualSessions} komnar)`),
        gamesShare > 0 ? T(`${Math.round(gamesShare)}% from SSG and possession`, `${Math.round(gamesShare)}% úr SSG og halda bolta`) : null,
        explosive.b2 != null && explosive.b3 != null ? `B2 ${fmt1(explosive.b2)} · B3 ${fmt1(explosive.b3)}` : null,
        explosive.perMin != null ? T(`${explosive.perMin.toFixed(2)} per min`, `${explosive.perMin.toFixed(2).replace(".", ",")} á mín`) : null,
      ].filter(Boolean).join(" · "),
      tone: "cobalt",
    });
  }
  if (returning.length) facts.push({
    value: <>{overRamp.length} <span className="text-lg">{T(`of ${returning.length}`, `af ${returning.length}`)}</span></>,
    label: T("Over the return ramp", "Yfir upptröppun"),
    sub: overRamp.length ? overRamp.map((p) => `${firstName(p.name)} +${p.thisWeek!.deltaPct}%`).join(" · ") + T(" this week — ease off", " í vikunni — draga úr") : T("all returning players within the ramp", "allir innan upptröppunar"),
    rtp: true,
  });
  else facts.push({ value: `${captured}/${squad}`, label: gpsClub ? T("Players with GPS", "Leikmenn með GPS") : T("Players with data", "Leikmenn með gögn") });

  // ── Players to look at ─────────────────────────────────────────────────────
  const shortP = enoughOk ? enough!.players.filter((p) => p.verdict === "short") : [];
  const partlyP = enoughOk ? enough!.players.filter((p) => p.verdict === "partly") : [];
  const shortened = enoughOk ? enough!.players.filter((p) => p.verdict === "partial_session").length : 0;
  const aboveP = hasPlan ? pva!.players.filter((p) => p.status === "over" || p.status === "well_over") : [];
  const stood = (drills?.state === "ok" ? drills.units : []).flatMap((u) => u.stoodOut.map((s) => ({ ...s, drill: u.label })));
  const lookGroups: { tone: Tone; title: string; body: string }[] = [];
  if (overRamp.length) lookGroups.push({ tone: "rtp", title: T("Over the return ramp", "Yfir upptröppun"),
    body: overRamp.map((p) => `${p.name}${p.rtpStage != null ? ` — ${T("stage", "stig")} ${p.rtpStage}/5` : ""}, ${fmt(p.thisWeek!.loadActual)} ${T("of", "af")} ${fmt(p.thisWeek!.loadTarget)} ${T("this week", "í vikunni")} (+${p.thisWeek!.deltaPct}%)`).join("; ") });
  if (shortP.length) lookGroups.push({ tone: "red", title: `${T("Clearly short on movement", "Vantaði greinilega hreyfingu")} · ${shortP.length}`, body: shortP.map((p) => firstName(p.name)).join(", ") });
  if (partlyP.length) lookGroups.push({ tone: "amber", title: `${T("Partly short", "Vantaði að hluta")} · ${partlyP.length}`, body: partlyP.map((p) => firstName(p.name)).join(", ") });
  if (aboveP.length) lookGroups.push({ tone: "amber", title: `${T("Ran above plan", "Yfir áætlun")} · ${aboveP.length}`, body: aboveP.map((p) => `${firstName(p.name)} ${p.pctOfPlan ?? "—"}%`).join(", ") + T(" of planned Player Load", " af áætluðu Player Load") });
  if (stood.length) {
    // Compact: the biggest differences only, grouped by drill — "Cool down: Davíð +47%, Dagur −25%".
    const STOOD_MAX = 6;
    const top = [...stood].sort((a, b) => Math.abs(b.ratio - 1) - Math.abs(a.ratio - 1)).slice(0, STOOD_MAX);
    const byDrill = new Map<string, string[]>();
    for (const s of top) {
      const pct = Math.round(Math.abs(s.ratio - 1) * 100);
      const list = byDrill.get(s.drill) ?? [];
      list.push(`${firstName(s.name)} ${s.direction === "under" ? "−" : "+"}${pct}%`);
      byDrill.set(s.drill, list);
    }
    const more = stood.length - top.length;
    lookGroups.push({
      tone: "cobalt",
      title: `${T("Stood out in a drill", "Skáru sig úr í æfingu")} · ${stood.length}`,
      body: [...byDrill].map(([d, l]) => `${d}: ${l.join(", ")}`).join(" · ")
        + (more > 0 ? ` · +${more} ${T("more", "í viðbót")}` : "")
        + T(" (vs the squad's intensity in that drill)", " (miðað við ákefð hópsins í æfingunni)"),
    });
  }

  // ── Per player: movement + plan in one table ───────────────────────────────
  const focusVars = enoughOk ? enough!.team.filter((t) => !isContextOnly(t.key) && (!ev || t.focus)).map((t) => t.key) : [];
  const plById = new Map((pva?.players ?? []).map((p) => [p.player_id, p]));
  const ids = new Set<string>([...(enoughOk ? enough!.players.map((p) => p.playerId) : []), ...(pva?.players ?? []).map((p) => p.player_id)]);
  const enById = new Map((enoughOk ? enough!.players : []).map((p) => [p.playerId, p]));
  const explById = new Map((explosive?.players ?? []).map((p) => [p.playerId, p.value]));
  const explSplit = new Map((explosive?.players ?? []).map((p) => [p.playerId, p]));
  const hasExpl = explById.size > 0;
  const rows = [...ids].map((id) => {
    const e = enById.get(id) ?? null;
    const p = plById.get(id) ?? null;
    return { id, name: e?.name ?? p?.name ?? "—", e, p };
  }).sort((a, b) => (a.e ? PLAYER[a.e.verdict].rank : 9) - (b.e ? PLAYER[b.e.verdict].rank : 9) || (a.p?.pctOfPlan ?? 999) - (b.p?.pctOfPlan ?? 999) || a.name.localeCompare(b.name));

  const teamBy = (k: string) => pva?.team.find((t) => t.kpi === k) ?? null;

  const panels: { id: string; title: string; hint: string; body: React.ReactNode }[] = [];
  if (rows.length) panels.push({
    id: "players",
    title: T("Per player — movement and plan", "Hver leikmaður — hreyfing og áætlun"),
    hint: T(`${rows.length} players · sorted shortest first`, `${rows.length} leikmenn · þeir sem vantaði mest efst`),
    body: (
      <>
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr className="text-right">
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
                {enoughOk && <th scope="col" className="px-3 py-2.5 text-left font-semibold">{ev ? T("Did enough?", "Nóg?") : T("Movement", "Hreyfing")}</th>}
                {focusVars.map((k) => <th key={k} scope="col" className="px-3 py-2.5 font-semibold" title={ENOUGH_TECH[k]}>{L(ENOUGH_LABEL[k])}</th>)}
                {hasExpl && <th scope="col" className="px-3 py-2.5 font-semibold" title={T("Catapult Explosive Efforts B2-B3 (B2 = medium, B3 = high), as in OpenField", "Catapult Explosive Efforts B2-B3 (B2 = miðlungs, B3 = mikil), eins og í OpenField")}>{T("Explosive efforts", "Sprengiátök")}</th>}
                {hasPlan && <th scope="col" className="px-3 py-2.5 font-semibold">{T("Player Load vs plan", "Player Load miðað við áætlun")}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 text-right tabular-nums">
                  <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-800">{r.name}</th>
                  {enoughOk && (
                    <td className="px-3 py-2 text-left">
                      {r.e ? <span className={`inline-flex items-center gap-1.5 font-semibold ${TONE_TEXT[PLAYER[r.e.verdict].tone]}`}><Dot tone={PLAYER[r.e.verdict].tone} size="h-[7px] w-[7px]" />{L(PLAYER[r.e.verdict].word)}</span> : <span className="text-slate-400">—</span>}
                    </td>
                  )}
                  {focusVars.map((k) => {
                    const c = r.e?.byVar[k];
                    return (
                      <td key={k} className="whitespace-nowrap px-3 py-2">
                        {c ? <><span className={`font-semibold ${ev && !r.e!.recovering ? TONE_TEXT[ENOUGH_TONE[c.status]] : "text-slate-800"}`}>{fmt(c.actual)}</span><span className="text-slate-400"> / {fmt(c.dayTarget ?? c.matchRef)}</span></> : <span className="text-slate-400">—</span>}
                      </td>
                    );
                  })}
                  {hasExpl && <td className="px-3 py-2 font-semibold text-slate-800">{explById.has(r.id) ? fmt(explById.get(r.id)) : <span className="font-normal text-slate-400">—</span>}{(() => { const x = explSplit.get(r.id); return x && x.b2 != null && x.b3 != null ? <div className="text-[11px] font-normal text-slate-500">B2 {fmt(x.b2)} · B3 {fmt(x.b3)}{x.perMin != null ? ` · ${x.perMin.toFixed(2)}/${T("min", "mín")}` : ""}</div> : null; })()}</td>}
                  {hasPlan && (
                    <td className="whitespace-nowrap px-3 py-2">
                      {r.p && r.p.pctOfPlan != null
                        ? <span className={`inline-flex items-center justify-end gap-1.5 ${TONE_TEXT[PVA_TONE[r.p.status]]}`}><span className="font-semibold">{r.p.pctOfPlan}%</span><span className="text-slate-500">{L(PVA_WORD[r.p.status])}</span></span>
                        : <span className="text-slate-400">—</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {ev
            ? T("Movement cells: session / the day's target for that player (from his own matches). Enough = 85% of target or more on the judged movements. ", "Hreyfireitir: æfing / markmið dagsins fyrir leikmanninn (úr hans eigin leikjum). Nóg = 85% af markmiði eða meira í metnum hreyfingum. ")
            : enoughOk ? T("Movement cells: session / the player's own match. Shown, not judged (no MD-day). ", "Hreyfireitir: æfing / eigin leikur leikmanns. Sýnt, ekki metið (enginn MD-dagur). ") : ""}
          {hasPlan ? T("Player Load: on plan = 85–115% of the readiness-adjusted target.", "Player Load: á áætlun = 85–115% af markmiði leiðréttu fyrir ástandi.") : ""}
        </p>
      </>
    ),
  });
  if (intensity?.players.length) {
    // Columns: minutes, then everything per minute, then the session's peaks. A column without data anywhere hides.
    type Row = SessionIntensityBlock["median"];
    type ICol = { id: string; label: string; why: string; get: (r: Row) => number | null; show: (v: number) => ReactNode };
    const siCol = (k: IntensityKey): ICol => ({ id: k, label: L(INTENSITY_LABEL[k]), why: L(INTENSITY_WHY[k]), get: (r) => r[k], show: (v) => <>{fmtIntensity(k, v, IS)}{INTENSITY_UNIT[k] && k !== "mPerMin" ? <span className="text-slate-400"> {INTENSITY_UNIT[k]}</span> : null}</> });
    const pmCol = (k: PerMinKey): ICol => ({ id: `pm-${k}`, label: L(PER_MIN_LABEL[k]), why: L(PER_MIN_WHY[k]), get: (r) => r.pm?.[k] ?? null, show: (v) => fmtPerMin(k, v, IS) });
    const order: ICol[] = [
      pmCol("minutes"), siCol("plPerMin"), siCol("mPerMin"),
      ...PER_MIN_KEYS.filter((k) => k !== "minutes").map(pmCol),
      ...INTENSITY_KEYS.filter((k) => k === "maxAccel" || k === "maxDecel").map(siCol),
    ];
    const cols = order.filter((c) => intensity.players.some((p) => c.get(p) != null));
    const cell = (c: ICol, r: Row) => { const v = c.get(r); return v == null ? <span className="text-slate-400">—</span> : c.show(v); };
    panels.push({
      id: "intensity",
      title: T("Per minute — each player, and the sharpest efforts", "Á mínútu — hver leikmaður, og snörpustu átökin"),
      hint: T(`${intensity.players.length} players · highest load per minute first`, `${intensity.players.length} leikmenn · mesta álag á mínútu efst`),
      body: (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr className="text-right">
                  <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
                  {cols.map((c) => <th key={c.id} scope="col" className="px-3 py-2.5 font-semibold" title={c.why}>{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-100 bg-slate-50/60 text-right tabular-nums">
                  <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-600">{T("Squad median", "Miðgildi hóps")}</th>
                  {cols.map((c) => <td key={c.id} className="whitespace-nowrap px-3 py-2 font-semibold text-slate-600">{cell(c, intensity.median)}</td>)}
                </tr>
                {intensity.players.map((p) => (
                  <tr key={p.playerId} className="border-t border-slate-100 text-right tabular-nums">
                    <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-800">{p.name}</th>
                    {cols.map((c) => <td key={c.id} className="whitespace-nowrap px-3 py-2 text-slate-800">{cell(c, p)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {T(
              "Shown, not judged. Per minute = the session total ÷ his minutes, so a long and a short session compare fairly. Minutes come from Catapult's own per-minute figures (distance ÷ metres per minute). Explosive efforts per minute = Catapult's B2-3 rate, as on the OpenField chart. Top accel/decel = the sharpest speed-up and braking of the session (m/s²). From Catapult.",
              "Sýnt, ekki metið. Á mínútu = heildartala æfingar ÷ mínútur hans, svo löng og stutt æfing berast sanngjarnt saman. Mínúturnar koma úr eigin á-mínútu-tölum Catapult (vegalengd ÷ metrar á mínútu). Sprengiátök á mínútu = B2-3 hlutfall Catapult, eins og á grafinu í OpenField. Mesta hröðun/hemlun = snarpasta hraðaaukning og hemlun æfingarinnar (m/s²). Úr Catapult.",
            )}
          </p>
        </>
      ),
    });
  }
  if (hasPlan) panels.push({
    id: "team",
    title: T("All metrics — team plan vs actual", "Allar mælingar — áætlun liðs vs raun"),
    hint: T("Per player, the squad mean · readiness-adjusted targets", "Á leikmann, meðaltal hópsins · markmið leiðrétt fyrir ástandi"),
    body: (
      <>
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr className="text-right">
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Metric", "Mæling")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("Planned", "Áætlað")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("Actual", "Raun")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("% of plan", "% af áætlun")}</th>
              </tr>
            </thead>
            <tbody>
              {PVA_KPIS.filter((k) => avail.has(k)).map((k) => {
                const t = teamBy(k) as KpiCompare | null;
                const st = t?.status ?? "na";
                return (
                  <tr key={k} className="border-t border-slate-100 text-right tabular-nums">
                    <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-800">{PVA_LABEL[k]}</th>
                    <td className="px-3 py-2 text-slate-500">{fmt(t?.planned)}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{fmt(t?.actual)}</td>
                    <td className="px-3 py-2">
                      {t?.pctOfPlan == null ? <span className="text-slate-400">—</span>
                        : <span className={`inline-flex items-center justify-end gap-1.5 font-semibold ${TONE_TEXT[PVA_TONE[st]]}`}><Dot tone={PVA_TONE[st]} size="h-[7px] w-[7px]" />{t.pctOfPlan}% {L(PVA_WORD[st])}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">{T(
          `On plan = 85–115% of target. Over/under = 60–85% or 115–140%. Well over/under = beyond ±40%. Planned = the readiness-adjusted pre-session target; actual = the session mean captured by ${gpsClub ? "GPS" : "IMA"}.`,
          `Á áætlun = 85–115% af markmiði. Yfir/undir = 60–85% eða 115–140%. Vel yfir/undir = meira en ±40%. Áætlað = markmið fyrir æfingu leiðrétt fyrir ástandi; raun = meðaltal æfingar mælt með ${gpsClub ? "GPS" : "IMA"}.`)}</p>
      </>
    ),
  });
  if (enoughOk) panels.push({
    id: "enough",
    title: T("Did we do enough? — each movement type, week so far, method", "Gerðum við nóg? — hver hreyfing, vikan, útreikningur"),
    hint: T("Against each player's own matches, scaled to the day", "Á móti eigin leikjum hvers leikmanns, kvarðað að deginum"),
    body: <SessionEnoughCard enough={enough} bare />,
  });
  if (drills?.state === "ok" && drills.units.length) panels.push({
    id: "drills",
    title: T("Each drill and set — plan and players", "Hver æfing og sett — áætlun og leikmenn"),
    hint: T("Minutes, Player Load, distance, high-speed running, accelerations per set", "Mínútur, Player Load, vegalengd, háhraðahlaup, hraðaaukningar á sett"),
    body: <SessionDrillsCard drills={drills} bare />,
  });
  if (returning.length) panels.push({
    id: "rtt",
    title: T("Return-to-training — how the ramp is going", "Aftur í æfingar — hvernig upptröppun gengur"),
    hint: T(`${returning.length} returning${overRamp.length ? ` · ${overRamp.length} over the ramp` : ""}`, `${returning.length} að koma til baka${overRamp.length ? ` · ${overRamp.length} yfir` : ""}`),
    body: (
      <>
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr className="text-right">
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Stage", "Stig")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("Week load", "Vikuálag")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("Recommended", "Ráðlagt")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{T("vs ramp", "vs upptröppun")}</th>
              </tr>
            </thead>
            <tbody>
              {returning.map((p) => {
                const st = p.thisWeek?.status;
                const tone: Tone = st === "over" ? "red" : st === "on" ? "green" : "neutral";
                const vs = !p.thisWeek ? (p.started ? "—" : T("not started", "ekki byrjað"))
                  : st === "over" ? `+${p.thisWeek.deltaPct}% ${T("over", "yfir")}`
                  : st === "under" ? `${p.thisWeek.deltaPct}%${p.thisWeek.inProgress ? ` ${T("so far", "hingað til")}` : ""}`
                  : T("on plan", "á áætlun");
                const stage = p.rtpStatus ? `${p.rtpStatus.replace(/_/g, " ")} · ${p.rtpStage ?? 0}/5` : (p.currentlyInjured ? T("injured", "meiddur") : T("returned", "til baka"));
                return (
                  <tr key={p.playerId} className="border-t border-slate-100 text-right tabular-nums">
                    <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-800">{p.name}</th>
                    <td className="px-3 py-2 text-left text-slate-600">{stage}</td>
                    <td className="px-3 py-2 text-slate-700">{p.thisWeek ? fmt(p.thisWeek.loadActual) : "—"}</td>
                    <td className="px-3 py-2 text-slate-700">{p.thisWeek ? fmt(p.thisWeek.loadTarget) : "—"}</td>
                    <td className={`px-3 py-2 font-semibold ${TONE_TEXT[tone]}`}>{vs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">{T("Over the ramp = ease off; under is usually fine (a partial week reads “so far”). Same source as the PDF.", "Yfir upptröppun = draga úr; undir er yfirleitt í lagi (hálf vika sýnir „hingað til“). Sama heimild og PDF-ið.")}</p>
      </>
    ),
  });

  const cf = enoughOk && ev && ev !== "yes" ? enough!.counterfactual : null;

  return shell(
    <>
      {/* (0) One verdict that reads both checks */}
      <section aria-labelledby="pt-verdict" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap">
          <div className="min-w-0 flex-[999_1_520px] space-y-3 p-6">
            <div className="flex flex-wrap items-center gap-2">
              {ev && <Chip tone={VERDICT_TONE[ev]}>{ev === "yes" ? T(`Enough for ${mdTxt}`, `Nóg fyrir ${mdTxt}`) : ev === "mostly" ? T(`Mostly enough for ${mdTxt}`, `Að mestu nóg fyrir ${mdTxt}`) : T(`Not enough for ${mdTxt}`, `Ekki nóg fyrir ${mdTxt}`)}</Chip>}
              {pl && plStatus !== "na" && <Chip tone={PVA_TONE[plStatus]}>{L(PVA_WORD[plStatus]).replace(/^./, (c) => c.toUpperCase())}</Chip>}
              {!hasPlan && <Chip tone="neutral">{T("No pre-session plan", "Engin áætlun fyrir æfingu")}</Chip>}
            </div>
            <h2 id="pt-verdict" className="font-display text-2xl font-bold leading-snug tracking-tight text-slate-900 sm:text-[28px]">{headline}</h2>
            {because.length > 0 && <p className="max-w-[72ch] text-[15px] text-slate-700">{because.join(" ")}</p>}
            {enoughOk && enough!.focusNote && <p className="text-sm text-slate-500">{L(enough!.focusNote)}</p>}
            {cf && (
              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-800">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#2740e6]" aria-hidden="true" />
                <div><span className="font-semibold">{T("What would have made it a yes: ", "Hvað hefði gert þetta að já: ")}</span>{L(cf)}</div>
              </div>
            )}
            {enoughOk && enough!.overNote && <p className="text-sm text-amber-800">{L(enough!.overNote)}</p>}
          </div>
          <div className="flex flex-[1_1_260px] flex-col gap-2.5 border-t border-slate-100 bg-slate-50/60 p-6 text-[13px] sm:border-l sm:border-t-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">{T("Confidence", "Vissa")}</div>
            <div className={`font-display text-2xl font-extrabold ${TONE_TEXT[levelTone]}`}>{L(LEVEL_WORD[level])}</div>
            <dl className="space-y-1.5 border-t border-slate-100 pt-2">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">{gpsClub ? T("GPS captured", "Með GPS") : T("With data", "Með gögn")}</dt><dd className="font-semibold text-slate-900">{captured} / {squad}</dd></div>
              {enoughOk && <div className="flex justify-between gap-2"><dt className="text-slate-500">{T("Judged vs match", "Metnir á móti leik")}</dt><dd className="font-semibold text-slate-900">{enough!.confidence.judged} / {enough!.confidence.squad}</dd></div>}
              {enoughOk && <div className="flex justify-between gap-2"><dt className="text-slate-500">{T("Own match reference", "Eigið leikviðmið")}</dt><dd className="font-semibold text-slate-900">{enough!.confidence.ownRef} {T("players", "leikm.")}</dd></div>}
              <div className="flex justify-between gap-2"><dt className="text-slate-500">{T("Effort logged", "Áreynsla skráð")}</dt><dd className="font-semibold text-slate-900">{rpeLogged ? `${data.rpe!.n} ${data.rpe!.n === 1 ? T("response", "svar") : T("responses", "svör")}` : T("none", "engin")}</dd></div>
            </dl>
            <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">{level === "low" ? T("Thin coverage — read with caution. ", "Þunn þekja — lesið með varúð. ") : ""}{T("Rule-computed from the captured session and the pre-session plan. No AI.", "Reiknað eftir reglum úr skráðri æfingu og áætlun. Engin gervigreind.")}</p>
          </div>
        </div>
      </section>

      {/* (1) Plain facts */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
        {facts.map((f, i) => (
          <div key={i} className={`flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 ${f.rtp ? "shadow-[inset_4px_0_0_#7a5cc4]" : ""}`}>
            <div className={`font-display text-[32px] font-extrabold leading-none ${f.rtp ? "text-[#4f3590]" : f.tone ? TONE_TEXT[f.tone] : "text-slate-900"}`}>{f.value}</div>
            <div className="font-semibold text-slate-900">{f.label}</div>
            {f.sub && <div className="text-[13px] text-slate-500">{f.sub}</div>}
          </div>
        ))}
      </div>

      {/* (1) Heart rate: the session, the hottest drill, low / moderate / high */}
      {drills && <SessionHeartRate drills={drills} IS={IS} />}

      {/* (1) Where the load came from, then players to look at — stacked, each full width (side by side the
          players column was too narrow to read). */}
      <div className="space-y-4">
        <section aria-labelledby="pt-drills" className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="pt-drills" className="font-display text-xl font-bold text-slate-900">{T("Where the load came from", "Hvaðan álagið kom")}</h3>
            <span className="text-xs text-slate-500">{T("Share of the session's Player Load · shown, not judged", "Hlutur af Player Load æfingar · sýnt, ekki metið")}</span>
          </div>
          {drills?.state === "ok" && drills.units.length ? (
            <>
              {drills.verdict && <p className="text-sm text-slate-800">{L(drills.verdict)}</p>}
              <ul className="space-y-3.5">
                {(() => { const colorOf = drillColors(drills.units); return [...drills.units].sort((a, b) => (b.share.pl ?? 0) - (a.share.pl ?? 0)).map((u) => (
                  <li key={u.key} className="space-y-1.5">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span><span aria-hidden="true" className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: colorOf.get(u.key) }} />{u.kind !== "other" && <span className="mr-1.5 inline-block rounded bg-[#e6e9fc] px-1.5 py-0.5 align-[1px] text-[11px] font-bold text-[#2740e6]">{L(KIND_LABEL[u.kind])}</span>}<span className={`font-semibold ${u.tied ? "text-slate-900" : "italic text-slate-600"}`}>{u.label}</span>
                        <span className="text-slate-500"> · {u.m.min == null ? "—" : Math.round(u.m.min)} {T("min", "mín")}{u.sets.length > 1 ? ` · ${u.sets.length} ${T("sets", "sett")}` : ""}{!u.tied ? ` · ${T("not tied to a drill", "ekki tengt æfingu")}` : ""}{u.pm?.dist != null ? ` · ${fmtPm(u.pm.dist, 0)} m/${T("min", "mín")}` : ""}{u.pm?.pl != null ? ` · ${fmtPm(u.pm.pl, 1)} ${T("load/min", "álag/mín")}` : ""}{u.m.expl != null && u.m.expl > 0 ? ` · ${fmt1(u.m.expl)} ${T("explosive", "sprengiátök")}${u.explPerMin != null ? ` (${u.explPerMin.toFixed(2)}/${T("min", "mín")})` : ""}` : ""}</span></span>
                      <span className="font-display font-bold tabular-nums text-slate-900">{u.share.pl == null ? "—" : `${Math.round(u.share.pl)}%`}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, u.share.pl ?? 0)}%`, backgroundColor: colorOf.get(u.key) }} />
                    </div>
                    {(u.plan || (u.setChangePct != null && Math.abs(u.setChangePct) >= 10)) && (
                      <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-slate-500">
                        {u.plan && (
                          <>
                            <span>{T("Plan", "Áætlun")}: <span className="font-semibold text-slate-900">{fmt(u.m.pl)} {T("of", "af")} {fmt(u.plan.plannedPl)} Player Load{u.plan.pctOfPlan != null ? ` (${u.plan.pctOfPlan}%)` : ""}</span></span>
                            <span className={`inline-flex items-center gap-1.5 font-semibold ${TONE_TEXT[PVA_TONE[u.plan.status]]}`}><Dot tone={PVA_TONE[u.plan.status]} size="h-[7px] w-[7px]" />{L(PVA_WORD[u.plan.status])}</span>
                            {u.plan.sets?.setsDiffer && <span>{T(`ran ${u.plan.sets.sets} of ${u.plan.plannedSets} sets`, `${u.plan.sets.sets} af ${u.plan.plannedSets} settum keyrð`)}</span>}
                          </>
                        )}
                        {u.setChangePct != null && Math.abs(u.setChangePct) >= 10 && (
                          <span>{T(`last set ${Math.round(Math.abs(u.setChangePct))}% ${u.setChangePct < 0 ? "less" : "more"} intense than the first`, `síðasta sett ${Math.round(Math.abs(u.setChangePct))}% ${u.setChangePct < 0 ? "minni" : "meiri"} ákefð en það fyrsta`)}</span>
                        )}
                      </div>
                    )}
                    {u.why && (
                      <div className="text-[13px] leading-relaxed text-slate-700">
                        <p>
                          <span className="font-semibold text-[#2740e6]">{T(`Why ${L(STIMULUS_LABEL[u.why.type]).toLowerCase()}`, `Hvers vegna ${L(STIMULUS_LABEL[u.why.type]).toLowerCase()}`)}</span>
                          {u.planned ? <span className="text-slate-500"> ({u.asPlanned ? T("as planned", "eins og áætlað") : T(`planned ${L(STIMULUS_LABEL[u.planned.type]).toLowerCase()}`, `áætlað ${L(STIMULUS_LABEL[u.planned.type]).toLowerCase()}`)})</span> : null} · {L(u.why.headline)}
                        </p>
                        <details className="mt-1">
                          <summary className="w-fit cursor-pointer select-none font-medium text-[#2740e6] hover:underline">{T("The full explanation", "Öll skýringin")}</summary>
                          <div className="mt-1 rounded-xl border border-slate-100 bg-slate-50/60 px-4 pb-4">
                            <DrillWhyPoints why={u.why} is={IS} />
                            <DrillWhySums why={u.why} is={IS} />
                            {u.drillId ? <a href={`/coach/ssg?format=${u.drillId}`} className="mt-2 inline-block font-medium text-[#2740e6] hover:underline">{T("Every player and every run of this drill →", "Allir leikmenn og allar keyrslur drillsins →")}</a> : null}
                          </div>
                        </details>
                      </div>
                    )}
                    {usual.get(u.key) && (
                      <div className="text-[13px] text-slate-600" title={T("The mean of this drill's GPS runs before this day, per player per minute of the sets. 10% or more = more / less intense. Shown, not judged.", "Meðaltal GPS-keyrslna þessa drills fyrir þennan dag, á leikmann á mínútu settanna. 10% eða meira = ákafara / rólegra. Sýnt, ekki dæmt.")}>
                        <span className="font-semibold text-[#2740e6]">{T("Usual", "Vanalega")}</span> · {L(usual.get(u.key)!.text)}
                        {u.drillId ? <> <a href={`/coach/ssg?format=${u.drillId}`} className="whitespace-nowrap font-medium text-[#2740e6] hover:underline">{T("run by run →", "keyrsla fyrir keyrslu →")}</a></> : null}
                      </div>
                    )}
                    {matchPeak.get(u.key) && (
                      <div className="text-[13px] text-slate-600" title={T("Each set's load and distance per minute, per player, as a % of his own hardest minutes of about the same length in a match (median of his 45+ min matches in the year before). 100% = as hard as his match peak. Shown, not judged.", "Álag og vegalengd hvers setts á mínútu, á leikmann, sem % af erfiðustu mínútum hans í leik, álíka löngum (miðgildi leikja hans með 45+ mín. árið á undan). 100% = jafn erfitt og toppurinn hans í leik. Sýnt, ekki dæmt.")}>
                        <span className="font-semibold text-[#2740e6]">{T("Match peak", "Toppur í leik")}</span> · {L(matchPeak.get(u.key)!)}
                      </div>
                    )}
                    {drills.units.some((x) => x.hr) && <div className="text-[13px] text-slate-500">{hrLine(u.hr, IS ? "is" : "en")}</div>}
                  </li>
                )); })()}
              </ul>
              {drills.notRun.length > 0 && (
                <p className="text-[13px] text-amber-800">{T("Planned but not run: ", "Planað en ekki keyrt: ")}{drills.notRun.map((n) => n.label).join(", ")}</p>
              )}
              <p className="text-xs text-slate-500">{L(drills.confidence.note)}</p>
            </>
          ) : (
            <p className="text-sm text-slate-600">{T(
              "No Catapult periods that day, so the session can't be split into drills. Cut each drill (or each set) into its own period, named with the drill code, e.g. “S04 4v4+2 L1”.",
              "Engir Catapult-kaflar þann dag, svo ekki er hægt að skipta æfingunni í æfingar. Klipptu hverja æfingu (eða hvert sett) í eigin kafla, nefndan með kóða æfingar, t.d. „S04 4v4+2 L1“.")}</p>
          )}
        </section>

        <section aria-labelledby="pt-look" className="min-w-0 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="pt-look" className="font-display text-xl font-bold text-slate-900">{T("Players to look at", "Leikmenn að skoða")}</h3>
          {lookGroups.length ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
              {lookGroups.map((g, i) => (
                <li key={i} className="min-w-0 space-y-1 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <div className={`flex items-center gap-2 text-[13px] font-bold ${TONE_TEXT[g.tone]}`}><Dot tone={g.tone} />{g.title}</div>
                  <div className="text-sm text-slate-700">{g.body}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">{T("Nobody stands out: no one short, above plan or over a return ramp.", "Enginn sker sig úr: enginn undir, yfir áætlun eða yfir upptröppun.")}</p>
          )}
          {shortened > 0 && <p className="text-xs text-slate-500">{T(`${shortened} shortened session${shortened === 1 ? "" : "s"} (left early or modified) shown but not judged.`, `${shortened} styttri æfing${shortened === 1 ? "" : "ar"} (fór fyrr eða breytt) sýnd en ekki metin.`)}</p>}
        </section>
      </div>

      {/* (2) Behind the numbers */}
      {panels.length > 0 && (
        <section aria-labelledby="pt-details" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 px-6 py-4">
            <h3 id="pt-details" className="font-display text-xl font-bold text-slate-900">{T("Behind the numbers", "Á bak við tölurnar")}</h3>
            <span className="text-xs text-slate-500">{T("For the S&C read · same data as the PDF", "Fyrir S&C · sömu gögn og í PDF")}</span>
          </div>
          {panels.map((p) => {
            const isOpen = open === p.id;
            return (
              <div key={p.id} className="border-b border-slate-100 last:border-b-0">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : p.id)}
                  aria-expanded={isOpen}
                  aria-controls={`pt-panel-${p.id}`}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-6 py-3 text-left hover:bg-slate-50/60"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-slate-900">{p.title}</span>
                    <span className="text-[13px] text-slate-500">{p.hint}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#2740e6]">
                    {isOpen ? T("Hide", "Fela") : T("Show", "Sýna")}
                    <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </span>
                </button>
                {isOpen && <div id={`pt-panel-${p.id}`} className="px-6 pb-6">{p.body}</div>}
              </div>
            );
          })}
        </section>
      )}
    </>,
  );
}
