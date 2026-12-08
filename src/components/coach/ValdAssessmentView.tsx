"use client";

/**
 * One player's VALD Assessment, the whole /coach/force-plate page (2026-12-06): the player dropdown is the title (no
 * separate list), then the verdict with its confidence → the plain why (benchmarks) → key reads (groin, sprints) →
 * how he compares + what to train → recommendations → AI summary; raw tables, the injury test guide and coach inputs
 * sit in folds below.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { buildRtpReportDocument, type RtpSprintInput } from "@/lib/micropulse/rtp/rtpReportDocument";
import { buildPdfRenderModel } from "@/lib/micropulse/reporting/pdfModel";
import type { SmartSpeedRead } from "@/lib/integrations/vald/smartspeedRead";
import { downloadReportPdf } from "@/components/reporting/ReportPdf";
import PagePurpose from "@/components/coach/PagePurpose";
import BodyMassWidget from "@/components/coach/BodyMassWidget";
import DPrimeSprintCostBlock from "@/components/coach/DPrimeSprintCostBlock";
import ValdBenchmarkPanel from "@/components/coach/ValdBenchmarkPanel";
import ValdTrainingFocus from "@/components/coach/ValdTrainingFocus";
import SmartSpeedCard from "@/components/coach/SmartSpeedCard";
import CmjFatigueLine from "@/components/coach/CmjFatigueLine";
import { djRsiFromBattery, cmrjRsiFromBattery, slHamstringLsiFromBattery, beltSquatRelForceFromBattery, buildValdTrainingPlan } from "@/lib/micropulse/vald/valdSummary";
import { buildGroinStrength, findGroinAdductorTest, GROIN_STRENGTH_CITATION } from "@/lib/micropulse/vald/groinStrength";
import type { RtpAssessment, RtpCod, RtpCriterion, RtpLimbStrengthTest } from "@/lib/micropulse/rtp/types";
import { recommendValdTests, REGION_LABEL, type RtpRegion } from "@/lib/micropulse/rtp/testRecommender";
import type { CriticalSpeedRead, CsCombinedResult, CsTestRead, AnaerobicSpeedReserveRead } from "@/lib/micropulse/load/criticalSpeed";

const STATUS_STYLE: Record<RtpCriterion["status"], string> = {
  PASS: "bg-[#eaf3ec] text-[#145233] border-[#b0d6bd]",
  CAUTION: "bg-[#faf1de] text-[#7c5210] border-[#e9c983]",
  FLAG: "bg-[#f8e9e3] text-[#72291c] border-[#e6b6a6]",
  NO_DATA: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

export default function ValdAssessmentView({ playerId, onSwitchPlayer, initialPlayers = [] }: { playerId: string; onSwitchPlayer: (id: string) => void; initialPlayers?: Array<{ id: string; full_name: string }> }) {

  const [assessment, setAssessment] = useState<RtpAssessment | null>(null);
  const [manualRegion, setManualRegion] = useState<string>(""); // override / fallback when no injury recorded
  const [players, setPlayers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrLoading, setNarrLoading] = useState(false);
  const [showFacts, setShowFacts] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [valgusSev, setValgusSev] = useState<string>("none");
  const [valgusNote, setValgusNote] = useState<string>("");
  const [valgusSaving, setValgusSaving] = useState(false);
  // Anaerobic sprint capacity (D′ reserve) — same CS/D′ read as the Conditioning card, shown when
  // the player's curve is pinned. Threaded into the PDF too so the report matches the screen.
  const [csSprint, setCsSprint] = useState<RtpSprintInput | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true); setError(null); setNarrative(null);
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        if (!session) { setError("Not signed in."); setLoading(false); return; }
        const res = await fetch(`/api/coach/rtp/${playerId}`, { headers: { Authorization: `Bearer ${session.access_token}` } });
        const json = await res.json();
        if (!res.ok) { if (alive) setError(json.error ?? "Failed to load"); setLoading(false); return; }
        if (!alive) return;
        setAssessment(json.assessment);
        if (json.assessment?.valgus) { setValgusSev(json.assessment.valgus.severity ?? "none"); setValgusNote(json.assessment.valgus.note ?? ""); }
        // Team roster for the switcher.
        const teamId = json.assessment?.player?.teamId;
        if (teamId) {
          const { data: roster } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true).order("full_name");
          if (alive) setPlayers((roster ?? []) as Array<{ id: string; full_name: string }>);
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [playerId, refresh]);

  // D′ reserve + per-sprint cost. Mirrors the Conditioning card's `primary` selection (3-min test
  // > multi-effort field test > guardrailed MII fit) so the RTP report shows the same CS/D′.
  useEffect(() => {
    let alive = true;
    (async () => {
      setCsSprint(null);
      if (!playerId) return;
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        if (!session) return;
        const h = { Authorization: `Bearer ${session.access_token}` };
        const [peak, test] = await Promise.all([
          fetch(`/api/coach/load/peak-period?player=${playerId}`, { headers: h }).then((r) => r.ok ? r.json() : null).catch(() => null) as Promise<{ criticalSpeed?: CsCombinedResult; asr?: AnaerobicSpeedReserveRead | null } | null>,
          fetch(`/api/coach/player/${playerId}/cs-test`, { headers: h }).then((r) => r.ok ? r.json() : null).catch(() => null) as Promise<{ read?: CsTestRead; threeMt?: CriticalSpeedRead | null } | null>,
        ]);
        if (!alive) return;
        const combined = peak?.criticalSpeed ?? null;
        const threeMtCs = test?.threeMt && test.threeMt.csMetresPerMin != null ? test.threeMt : null;
        const testCs = test?.read?.cs && test.read.cs.csMetresPerMin != null ? test.read.cs : null;
        const combinedCs = combined && combined.csMetresPerMin != null && (combined.usedTestAnchor || combined.confidence !== "low") ? combined : null;
        const primary: CriticalSpeedRead | null = threeMtCs ?? testCs ?? combinedCs;
        if (primary && primary.csKmh != null && primary.dPrimeM != null) {
          setCsSprint({ csKmh: primary.csKmh, dPrimeM: primary.dPrimeM, dPrimePercentile: primary.dPrimePercentile, mssKmh: peak?.asr?.mssKmh ?? null });
        }
      } catch { /* D′ read optional — never break the report */ }
    })();
    return () => { alive = false; };
  }, [playerId]);

  async function saveValgus() {
    setValgusSaving(true);
    try {
      const sb = getSupabaseClient();
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      const res = await fetch(`/api/coach/rtp/${playerId}/valgus`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ severity: valgusSev, note: valgusNote }),
      });
      if (res.ok) { setNarrative(null); setRefresh((r) => r + 1); }
    } finally {
      setValgusSaving(false);
    }
  }

  // The sprint card's own read (SmartSpeedCard hands it up), so the PDF says what the card says.
  const [smartSpeed, setSmartSpeed] = useState<SmartSpeedRead | null>(null);
  const doc = useMemo(() => (assessment ? buildRtpReportDocument(assessment, narrative, csSprint, smartSpeed) : null), [assessment, narrative, csSprint, smartSpeed]);

  async function generateNarrative() {
    if (!assessment) return;
    setNarrLoading(true);
    try {
      const sb = getSupabaseClient();
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      const res = await fetch("/api/coach/rtp/narrative", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ assessment, lang: "EN" }),
      });
      const json = await res.json();
      if (res.ok) setNarrative(json.narrative);
      else setNarrative(`(AI summary unavailable: ${json.error ?? res.status})`);
    } finally {
      setNarrLoading(false);
    }
  }

  function downloadPdf() {
    if (!doc || !assessment) return;
    const model = buildPdfRenderModel(doc);
    downloadReportPdf(model, `RTP_${assessment.player.fullName.replace(/\s+/g, "_")}_${assessment.assessmentDate}.pdf`);
  }

  const roster = players.length ? players : initialPlayers;
  const current = roster.find((p) => p.id === playerId);

  // Header: the player dropdown IS the page title (no separate player list), test guide + PDF on the right.
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-3">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
          {assessment?.mode === "RTP" ? "Return-to-play assessment" : "VALD Assessment"}
          {assessment?.player.position ? ` · ${assessment.player.position}` : ""}
        </div>
        <select
          value={playerId}
          onChange={(e) => onSwitchPlayer(e.target.value)}
          aria-label="Player"
          className="font-display mt-0.5 max-w-full cursor-pointer rounded-lg border border-zinc-300 bg-white py-1 pl-2.5 pr-8 text-xl font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#2740e6]"
        >
          {roster.length === 0 || !current ? <option value={playerId}>{assessment?.player.fullName ?? "Player"}</option> : null}
          {roster.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/coach/force-plate/testing-guide" className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:border-[#2740e6] hover:text-[#2740e6]">
          Test guide
        </Link>
        <button type="button" onClick={downloadPdf} disabled={!doc} className="rounded-lg bg-[#2740e6] px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Download PDF</button>
      </div>
    </div>
  );

  if (loading || error || !assessment) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-6">
        {header}
        <div className={`text-sm ${error ? "text-[#a83e28]" : "text-zinc-500"}`}>{error ?? (loading ? "Loading assessment…" : "No assessment.")}</div>
      </div>
    );
  }

  const a = assessment;
  const decisionTone = a.rtt?.currentlyInjured || a.criteria.some((c) => c.status === "FLAG")
    ? "bg-[#f8e9e3] text-[#72291c] border-[#e6b6a6]"
    : a.criteria.some((c) => c.status === "CAUTION")
      ? "bg-[#faf1de] text-[#7c5210] border-[#e9c983]"
      : "bg-[#eaf3ec] text-[#145233] border-[#b0d6bd]";
  const injuryBodyPart = a.injury?.active ? a.injury.bodyPart : null;
  const reco = recommendValdTests(manualRegion || injuryBodyPart);
  const nb = a.limbStrength.find((l) => l.device === "nordbord");
  const ff = a.limbStrength.find((l) => l.device === "forceframe");
  const nbMean = nb && nb.leftN != null && nb.rightN != null ? (nb.leftN + nb.rightN) / 2 : null;
  // The newest VALD test behind the page — said with its age, so an old test reads as old.
  const latestTest = [a.imtp?.testDate, a.cmj?.testDate, ...a.battery.map((b) => b.testDate), ...a.limbStrength.map((l) => l.testDate)]
    .filter((d): d is string => !!d)
    .sort()
    .pop() ?? null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-6">
      {header}
      <PagePurpose
        en="turn a player's VALD tests — ForceDecks jump, NordBord hamstring, ForceFrame groin, SmartSpeed sprints — into one picture: verdict, why, then the numbers"
        is="breyta VALD prófum leikmanns — ForceDecks stökk, NordBord hamstring, ForceFrame nára, SmartSpeed sprettir — í eina mynd: niðurstaða, af hverju, svo tölurnar"
        tutorial="force-plate-assessment"
      />

      {/* Layer 0 — the verdict, first and boldest, with its confidence (which tests it rests on). */}
      <section className={`rounded-xl border px-4 py-4 ${decisionTone}`}>
        <div className="text-[11px] font-bold uppercase tracking-wide opacity-80">{a.mode === "RTP" ? "Return-to-play decision (rules)" : "Assessment summary (rules)"}</div>
        <p className="font-display mt-1 text-lg font-bold leading-snug">{verdictText(a.decision)}</p>
        <p className="mt-1 text-xs opacity-80">
          {a.criteriaMet} of {a.criteriaTotal} measured criteria met{a.injury?.weeksPostInjury != null ? ` · ${a.injury.weeksPostInjury} weeks post-injury` : ""}{a.injury?.stage != null ? ` · RTP stage ${a.injury.stage}/5` : ""}
        </p>
        {a.domains.length ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {a.domains.map((d) => (
              <span key={d.domain} title={d.keyFinding} className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[d.status]}`}>
                {d.domain} · {d.status === "NO_DATA" ? "no data" : d.status.toLowerCase()}
              </span>
            ))}
          </div>
        ) : null}
        <p className="mt-2.5 text-[11.5px] opacity-75">
          Based on{latestTest ? ` (latest test ${latestTest}, ${testAge(latestTest)})` : ""}: {a.coverage.present.map(prettyLimbLabel).join(", ") || "—"}{a.coverage.pending.length ? ` · not measured yet: ${a.coverage.pending.join(", ")}` : ""}
        </p>
        {a.recommendations.length || !narrative ? (
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-black/10 pt-3">
            {a.recommendations.length ? (
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide opacity-80">Next step (rules)</div>
                <ul className="mt-1 space-y-0.5 text-[13px] font-medium">
                  {a.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            ) : <span />}
            {!narrative ? (
              <button type="button" onClick={generateNarrative} disabled={narrLoading} className="shrink-0 rounded-lg border border-[#2740e6] bg-white px-3 py-1 text-xs font-semibold text-[#2740e6] disabled:opacity-50">
                {narrLoading ? "Writing…" : "Generate AI summary"}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* AI executive summary — only once generated; labelled AI, rephrases the rule statuses, shows the facts used. */}
      {narrative ? (
        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-zinc-900">Executive summary</div>
            <span className="text-[11px] font-medium text-zinc-400">AI synthesis · Claude Haiku</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-zinc-700">{narrative}</p>
          <button type="button" onClick={() => setShowFacts((v) => !v)} className="mt-2 text-[11px] font-semibold text-[#2740e6]">{showFacts ? "Hide facts used" : "Show facts used"}</button>
          {showFacts ? (
            <pre className="mt-1.5 max-h-56 overflow-auto rounded-lg bg-zinc-50 p-2 text-[10px] text-zinc-600">{JSON.stringify({ cmj: a.cmj, cod: a.cod, criteria: a.criteria, injury: a.injury }, null, 2)}</pre>
          ) : null}
        </section>
      ) : null}

      {/* Layer 1 — the plain why: each benchmark with its target, visible without a click. */}
      {a.criteria.length ? (
        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="text-sm font-semibold text-zinc-900">Why — {a.mode === "RTP" ? "RTP criteria" : "benchmarks"} <span className="font-normal text-zinc-400">({a.criteriaMet}/{a.criteriaTotal} {a.mode === "RTP" ? "met" : "in target"})</span></div>
          <div className="mt-2 divide-y divide-zinc-100">
            {a.criteria.map((c) => (
              <div key={c.key} className="flex items-center gap-2 py-1.5 text-[13px]">
                <span className={`w-[68px] shrink-0 rounded-full border px-2 py-0.5 text-center text-[10px] font-bold ${STATUS_STYLE[c.status]}`}>{c.status === "NO_DATA" ? "NO DATA" : c.status}</span>
                <span className="min-w-0 flex-1 text-zinc-700">{c.label} <span className="text-zinc-400">· target {c.target}</span></span>
                <span className="font-semibold tabular-nums text-zinc-900">{c.current}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Today's jump-fatigue read (CMJ: height, contraction time, RSI, CV-gated phases) — beside the colour, never it. */}
      <CmjFatigueLine playerId={playerId} lastCmjDate={a.cmj?.testDate ?? null} />

      {/* Key reads — groin strength and sprints, each verdict → facts → details. Both self-hide without data. */}
      <div className="grid gap-4 md:grid-cols-2 md:[&>*:only-child]:col-span-2">
        <GroinAdductorCard limbStrength={a.limbStrength} />
        <SmartSpeedCard playerId={playerId} pop={a.benchmarkPop} onRead={setSmartSpeed} />
      </div>

      <ValdTrainingFocus plan={buildValdTrainingPlan(a, false)} is={false} />

      {/* How he compares with other players — cited population bands (context, never the verdict); the levers are in Training focus. */}
      <Fold title="How he compares with other players" sub="Population reference bands, cited — context, not the verdict">
        <ValdBenchmarkPanel
          pop={a.benchmarkPop}
          imtpRelForceNkg={a.imtp?.relPeakForceNkg}
          imtpRelForce200Nkg={a.imtp?.relForce200Nkg}
          imtpForce100N={a.imtp?.force100N}
          imtpForce200N={a.imtp?.force200N}
          imtpRfd0100Ns={a.imtp?.rfd100}
          imtpRfd0200Ns={a.imtp?.rfd200}
          imtpAsymPct={a.imtp?.asymmetryPct}
          cmjJumpHeightCm={a.cmj?.jumpHeightCm}
          cmjRsiMod={a.cmj?.rsiMod}
          cmjRelPeakPowerWkg={a.cmj?.relPeakPowerWkg}
          cmjAsymPct={a.cmj?.asymmetryPct}
          djRsi={djRsiFromBattery(a.battery)}
          cmrjRsi={cmrjRsiFromBattery(a.battery)}
          beltSquatRelForceNkg={beltSquatRelForceFromBattery(a.battery)}
          slHamstringLsi={slHamstringLsiFromBattery(a.battery)}
          nordbordMeanN={nbMean}
          groinAsymPct={ff?.asymmetryPct ?? null}
          hideImprove
          embedded
        />
      </Fold>

      {/* Layer 2 — every raw number, behind one toggle, grouped by device; empty fields listed, not shown as dashes. */}
      <Fold
        title="All measurements"
        sub={`${latestTest ? `Latest test ${latestTest} (${testAge(latestTest)}) · ` : ""}force plate, NordBord, ForceFrame, change of direction, sprint capacity`}
      >
        <div className="space-y-5">
          {a.imtp || a.cmj || a.battery.length ? (
            <MeasureGroup title="Force plate" device="ForceDecks">
              {a.imtp ? (
                <MetricCard title="Isometric mid-thigh pull (IMTP)" date={a.imtp.testDate} rows={[
                  ["Peak force", a.imtp.peakForceN == null ? null : `${a.imtp.peakForceN} N`],
                  ["Rel. peak force", a.imtp.relPeakForceNkg == null ? null : `${a.imtp.relPeakForceNkg.toFixed(1)} N/kg`],
                  ["Net peak force", a.imtp.netPeakForceN == null ? null : `${a.imtp.netPeakForceN} N`],
                  ["Force @100ms", a.imtp.force100N == null ? null : `${a.imtp.force100N} N`],
                  ["Force @200ms", a.imtp.force200N == null ? null : `${a.imtp.force200N} N`],
                  ["Rel. force @200ms", a.imtp.relForce200Nkg == null ? null : `${a.imtp.relForce200Nkg.toFixed(1)} N/kg`],
                  ["RFD 0-100ms", a.imtp.rfd100 == null ? null : `${a.imtp.rfd100} N/s`],
                  ["RFD 0-200ms", a.imtp.rfd200 == null ? null : `${a.imtp.rfd200} N/s`],
                  ["Impulse @200ms", a.imtp.impulse200 == null ? null : `${a.imtp.impulse200} N·s`],
                  ["Left / right", a.imtp.leftN == null && a.imtp.rightN == null ? null : `${a.imtp.leftN ?? "—"} / ${a.imtp.rightN ?? "—"} N`],
                  ["Asymmetry", a.imtp.asymmetryPct == null ? null : `${a.imtp.asymmetryPct.toFixed(1)}%`],
                  ...(a.imtp.lsiPct != null ? [["LSI (inv/uninv)", `${a.imtp.lsiPct}%`] as [string, string]] : []),
                ]} foot={`Mean of ${a.imtp.trialCount} trial${a.imtp.trialCount === 1 ? "" : "s"}`} />
              ) : null}
              {a.cmj ? (
                <MetricCard title="Countermovement jump (CMJ)" date={a.cmj.testDate} rows={[
                  ["Jump height", a.cmj.jumpHeightCm == null ? null : `${a.cmj.jumpHeightCm.toFixed(1)} cm`],
                  ["RSI-modified", a.cmj.rsiMod == null ? null : a.cmj.rsiMod.toFixed(2)],
                  ["Peak power", a.cmj.peakPowerW == null ? null : `${Math.round(a.cmj.peakPowerW)} W`],
                  ["Rel. peak power", a.cmj.relPeakPowerWkg == null ? null : `${a.cmj.relPeakPowerWkg.toFixed(1)} W/kg`],
                  ["Contraction time", a.cmj.contractionTimeMs == null ? null : `${Math.round(a.cmj.contractionTimeMs)} ms`],
                  ["Concentric peak velocity", a.cmj.concentricPeakVelocityMS == null ? null : `${a.cmj.concentricPeakVelocityMS.toFixed(2)} m/s`],
                  ["Concentric RFD", a.cmj.concentricRfdNS == null ? null : `${Math.round(a.cmj.concentricRfdNS)} N/s`],
                  ["Limb asymmetry", a.cmj.asymmetryPct == null ? null : `${a.cmj.asymmetryPct.toFixed(1)}%${a.cmj.asymmetrySide ? ` (${a.cmj.asymmetrySide})` : ""}`],
                ]} foot={`Mean of ${a.cmj.trialCount} trial${a.cmj.trialCount === 1 ? "" : "s"}`} />
              ) : null}
              {a.battery.map((b) => (
                <MetricCard key={b.testType} title={b.label} date={b.testDate} rows={[
                  [b.primaryLabel, b.primaryValue == null ? null : `${b.primaryValue}${b.primaryUnit ? " " + b.primaryUnit : ""}`],
                  ...(b.relForceNkg != null ? [["Rel. peak force", `${b.relForceNkg.toFixed(1)} N/kg`] as [string, string]] : []),
                  ["Left / right", b.left == null && b.right == null ? null : `${b.left ?? "—"} / ${b.right ?? "—"}`],
                  ["Asymmetry", b.asymmetryPct == null ? null : `${b.asymmetryPct.toFixed(1)}%`],
                  ...(b.stiffnessAsymPct != null ? [["Stiffness asym", `${b.stiffnessAsymPct.toFixed(1)}%`] as [string, string]] : []),
                  ...(b.lsiPct != null ? [["LSI (inv/uninv)", `${b.lsiPct}%`] as [string, string]] : []),
                ]} />
              ))}
            </MeasureGroup>
          ) : null}
          {a.limbStrength.length ? (
            <MeasureGroup title="Hamstring & hip strength" device={[...new Set(a.limbStrength.map((l) => (l.device === "nordbord" ? "NordBord" : "ForceFrame")))].join(" · ")}>
              {a.limbStrength.map((l) => (
                <LimbStrengthCard key={`${l.device}-${l.testType}-${l.direction ?? ""}`} test={l} />
              ))}
            </MeasureGroup>
          ) : null}
          {a.cod || csSprint ? (
            <MeasureGroup title="On the pitch" device="GPS">
              {a.cod ? (
                <MetricCard title={`Change of direction (last ${a.cod.windowDays} days)`} rows={[
                  ["Left / right (high-intensity)", `${a.cod.highLeft} / ${a.cod.highRight}`],
                  ["Asymmetry", a.cod.asymPct == null ? null : `${a.cod.asymPct.toFixed(1)}%`],
                ]} chip={COD_CHIP[a.cod.flag]} foot={`${a.cod.sessions} session${a.cod.sessions === 1 ? "" : "s"}`} />
              ) : null}
              {/* Anaerobic sprint capacity (D′ reserve) — same CS/D′ read as the Conditioning card; in the PDF too. */}
              {csSprint ? (
                <div className="mb-4 break-inside-avoid">
                  <DPrimeSprintCostBlock csKmh={csSprint.csKmh} dPrimeM={csSprint.dPrimeM} dPrimePercentile={csSprint.dPrimePercentile} mssKmh={csSprint.mssKmh} />
                </div>
              ) : null}
            </MeasureGroup>
          ) : null}
        </div>
      </Fold>

      {/* Which VALD tests to run for an injury (rule-based decision support) — open when the player is injured. */}
      <Fold title="Which VALD tests to run" sub={injuryBodyPart ? `For the current injury: ${injuryBodyPart}` : "Pick an injury region"} defaultOpen={!!injuryBodyPart}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12px] text-zinc-500">
            {reco.regionLabel.en}{a.injury?.bodySide && a.injury.bodySide !== "na" ? ` · ${a.injury.bodySide} side` : ""} — compare the injured limb to the healthy side (LSI) and to the player&apos;s pre-injury / squad norm.
          </div>
          <select value={manualRegion} onChange={(e) => setManualRegion(e.target.value)} className="rounded-lg border border-zinc-300 px-2 py-1 text-[12px]">
            <option value="">{injuryBodyPart ? `From injury: ${injuryBodyPart}` : "Pick a region…"}</option>
            {(Object.keys(REGION_LABEL) as RtpRegion[]).map((r) => <option key={r} value={r}>{REGION_LABEL[r].en}</option>)}
          </select>
        </div>
        <div className="mt-2.5 space-y-2">
          {reco.tests.map((t) => (
            <div key={t.key} className="flex items-start gap-2 text-[12.5px]">
              <span className="mt-0.5 w-[74px] shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-center text-[9.5px] font-semibold text-zinc-600">{t.device}</span>
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-zinc-800">{t.name.en}</span>
                <span className="text-zinc-500"> — {t.measures.en}</span>
                <div className="text-[11px] font-medium text-[#1c7a4a]">Target: {t.criterion.en}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2.5 border-t border-zinc-100 pt-2 text-[11px] leading-relaxed text-zinc-400">{reco.note.en} Cite: {reco.citations.join("; ")}.</div>
      </Fold>

      {/* Coach inputs — body mass (for per-kg figures) and the video-assessed dynamic valgus. */}
      <Fold title="Coach inputs" sub="Body mass · dynamic valgus (coach-assessed video)">
        <div className="space-y-4">
          <BodyMassWidget playerId={playerId} />
          <div>
            <div className="text-sm font-semibold text-zinc-900">Dynamic valgus <span className="font-normal text-zinc-400">· coach-assessed video (manual)</span></div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {(["none", "mild", "moderate", "severe"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setValgusSev(s)} className={`rounded-full border px-3 py-1 text-[12px] font-medium capitalize ${valgusSev === s ? "border-[#2740e6] bg-[#2740e6] text-white" : "border-zinc-300 bg-white text-zinc-600"}`}>{s}</button>
              ))}
              <input value={valgusNote} onChange={(e) => setValgusNote(e.target.value)} placeholder="Note (e.g. mild medial shift, right knee)" className="min-w-[220px] flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-sm" />
              <button type="button" onClick={saveValgus} disabled={valgusSaving} className="rounded-lg bg-[#2740e6] px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{valgusSaving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      </Fold>
    </div>
  );
}

/** The rule verdict without its "ASSESSMENT — " / "RTP — " prefix (the card's label already says which). */
function verdictText(decision: string): string {
  const t = decision.replace(/^(ASSESSMENT|RTP)\s*[—–-]\s*/u, "");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : decision;
}

/** A collapsed section (layer 2): title + one-line "what's inside", opens in place. */
function Fold({ title, sub, defaultOpen = false, children }: { title: string; sub?: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border border-zinc-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-zinc-900">{title}</span>
          {sub ? <span className="block text-[11.5px] text-zinc-500">{sub}</span> : null}
        </span>
        <span className="shrink-0 text-[12px] font-medium text-[#2740e6]"><span className="group-open:hidden">Show ▾</span><span className="hidden group-open:inline">Hide ▴</span></span>
      </summary>
      <div className="border-t border-zinc-100 px-4 py-4">{children}</div>
    </details>
  );
}

/** NordBord/ForceFrame strength card: latest test up top, expandable history
 *  (all tests of this type, newest first) when the player has more than one. */
function LimbStrengthCard({ test }: { test: RtpLimbStrengthTest }) {
  const [open, setOpen] = useState(false);
  const l = test;
  const asymText = l.asymmetryPct == null ? "—" : `${l.asymmetryPct.toFixed(1)}%${l.asymmetrySide ? ` (${l.asymmetrySide} weaker)` : ""}`;
  const hasHistory = l.history.length > 1;
  const r0 = (v: number | null) => (v == null ? "—" : `${Math.round(v)}`);
  return (
    <div className="mb-4 break-inside-avoid rounded-xl border border-zinc-200 bg-white p-4">
      <CardHead title={prettyLimbLabel(l.label)} date={l.testDate} chip={statusChip(l.status)} />
      <div className="mt-2 divide-y divide-zinc-100">
        {[
          ["Left / right (peak)", `${r0(l.leftN)} / ${r0(l.rightN)} N`],
          ...(l.avgLeftN != null || l.avgRightN != null ? [["Left / right (average)", `${r0(l.avgLeftN)} / ${r0(l.avgRightN)} N`] as [string, string]] : []),
          ...(l.maxRfdLeftNS != null || l.maxRfdRightNS != null ? [["Max RFD (left / right)", `${r0(l.maxRfdLeftNS)} / ${r0(l.maxRfdRightNS)} N/s`] as [string, string]] : []),
          ["Asymmetry", asymText],
          ...(l.lsiPct != null ? [["LSI (inv/uninv)", `${l.lsiPct}%`] as [string, string]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-1.5 text-[13px]">
            <span className="text-zinc-500">{k}</span>
            <span className="font-semibold text-zinc-900">{v}</span>
          </div>
        ))}
      </div>
      {hasHistory && (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 flex items-center gap-1 text-[12px] font-medium text-[#2740e6]">
            {open ? "Hide history" : `Show history (${l.history.length} tests)`} <span className="text-[10px]">{open ? "▴" : "▾"}</span>
          </button>
          {open && (
            <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-100">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                    <th className="px-2.5 py-1.5 text-left">Date</th>
                    {l.device === "forceframe" && <th className="px-2.5 py-1.5 text-left">Test</th>}
                    <th className="px-2.5 py-1.5 text-right">L / R</th>
                    <th className="px-2.5 py-1.5 text-right">Asym</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50">
                  {l.history.map((h, i) => (
                    <tr key={`${h.testDate}-${i}`} className={i === 0 ? "bg-[#f7f9ff]" : ""}>
                      <td className="px-2.5 py-1.5 text-zinc-500">{h.testDate ?? "—"}{i === 0 ? " ·latest" : ""}</td>
                      {l.device === "forceframe" && <td className="px-2.5 py-1.5 text-zinc-500">{h.movement ?? l.testType}</td>}
                      <td className="px-2.5 py-1.5 text-right tabular-nums text-zinc-700">{h.leftN ?? "—"} / {h.rightN ?? "—"}</td>
                      <td className={`px-2.5 py-1.5 text-right tabular-nums font-semibold ${h.status === "FLAG" ? "text-[#a83e28]" : h.status === "CAUTION" ? "text-[#b06a12]" : h.status === "PASS" ? "text-[#1c7a4a]" : "text-zinc-400"}`}>
                        {h.asymmetryPct == null ? "—" : `${h.asymmetryPct.toFixed(1)}%${h.asymmetrySide ? ` ${h.asymmetrySide[0].toUpperCase()}` : ""}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Absolute hip-adductor strength lead (ForceFrame groin). Leads with the absolute number — the
 *  risk-relevant signal (Buchheit/Heiderscheit/Kotsifaki; King) — with asymmetry demoted to a
 *  supporting fact, and a personal-norm trend vs the player's own baseline. Descriptive, cited;
 *  never the readiness colour, never an injury-prediction claim. Self-hides with no ForceFrame data. */
function GroinAdductorCard({ limbStrength }: { limbStrength: RtpLimbStrengthTest[] }) {
  const read = buildGroinStrength(findGroinAdductorTest(limbStrength));
  if (!read.present) return null; // empty-state is handled by the raw ForceFrame card below — never a fabricated 0
  const concern = !!read.trend?.dropped;
  return (
    <div className={`rounded-xl border bg-white p-4 ${concern ? "border-[#e3c6a0]" : "border-zinc-200"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-semibold text-zinc-900">Adductor strength (groin)</div>
        <div className="text-[11px] text-zinc-400">ForceFrame{read.testDate ? ` · ${read.testDate}` : ""}</div>
      </div>
      {/* Layer 0 — the one-line verdict, first and boldest. */}
      <p className={`mt-1.5 text-[15px] font-bold ${concern ? "text-[#b06a12]" : "text-zinc-900"}`}>{read.verdict.en}</p>
      {/* Layer 1 — 2-3 plain facts (absolute L/R + the key number) without a click. */}
      <ul className="mt-1.5 space-y-0.5 text-[13px] text-zinc-600">
        {read.facts.map((f, i) => <li key={i}>{f.en}</li>)}
      </ul>
      <p className="mt-2 text-[11px] text-zinc-400">
        Absolute adductor strength is the modifiable risk factor; the add:abd ratio is not.
        <span className="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-zinc-500">{GROIN_STRENGTH_CITATION}</span>
      </p>
    </div>
  );
}

/** A device group in "All measurements": a small heading, then cards in two masonry columns (no ragged gaps). */
function MeasureGroup({ title, device, children }: { title: string; device?: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">{title}</h3>
        {device ? <span className="text-[11px] text-zinc-400">{device}</span> : null}
      </div>
      <div className="columns-1 gap-4 sm:columns-2">{children}</div>
    </section>
  );
}

/** Card title + test date with its age (+ the rule status chip when the card has one). */
type Chip = { tone: RtpCriterion["status"]; label: string };
const statusChip = (s: RtpCriterion["status"]): Chip => ({ tone: s, label: s === "NO_DATA" ? "no data" : s.toLowerCase() });
const COD_CHIP: Record<RtpCod["flag"], Chip> = {
  ok: { tone: "PASS", label: "ok" },
  watch: { tone: "CAUTION", label: "watch" },
  concern: { tone: "FLAG", label: "concern" },
  high: { tone: "FLAG", label: "high" },
  no_data: { tone: "NO_DATA", label: "no data" },
};

function CardHead({ title, date, chip }: { title: string; date?: string | null; chip?: Chip | null }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-zinc-900">{title}</div>
        {date ? <div className="text-[11px] text-zinc-400">{date} · {testAge(date)}</div> : null}
      </div>
      {chip ? (
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_STYLE[chip.tone]}`}>{chip.label}</span>
      ) : null}
    </div>
  );
}

/** "today", "5 days ago", "3 weeks ago", "19 months ago" — how old a test is, said plainly. */
function testAge(date: string): string {
  const days = Math.floor((Date.now() - new Date(`${date.slice(0, 10)}T12:00:00Z`).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 1) return "today";
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  const months = Math.round(days / 30.44);
  return months < 24 ? `${months} months ago` : `${Math.round(days / 365.25)} years ago`;
}

/** Plain names for the ForceFrame hip rows ("Hip AD/AB (groin) · Adduction" → "Hip adduction (groin)"). Display only —
 *  the stored label keeps "(groin)" for the readers that match on it. */
function prettyLimbLabel(label: string): string {
  if (/^hip ad\/ab/i.test(label)) {
    if (/groin|squeeze|adduct/i.test(label)) return "Hip adduction (groin)";
    if (/pull|abduct/i.test(label)) return "Hip abduction";
  }
  return label;
}

function MetricCard({ title, rows, date, chip, foot }: { title: string; rows: [string, string | null][]; date?: string | null; chip?: Chip | null; foot?: string }) {
  const shown = rows.filter((r): r is [string, string] => r[1] != null);
  const missing = rows.filter((r) => r[1] == null).map((r) => r[0]);
  return (
    <div className="mb-4 break-inside-avoid rounded-xl border border-zinc-200 bg-white p-4">
      <CardHead title={title} date={date} chip={chip} />
      <div className="mt-2 divide-y divide-zinc-100">
        {shown.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
            <span className="text-zinc-500">{k}</span>
            <span className="font-semibold tabular-nums text-zinc-900">{v}</span>
          </div>
        ))}
      </div>
      {foot || missing.length ? (
        <p className="mt-2 text-[11px] leading-snug text-zinc-400">
          {foot}{foot && missing.length ? " · " : ""}{missing.length ? `Not in this test: ${missing.join(", ")}` : ""}
        </p>
      ) : null}
    </div>
  );
}
