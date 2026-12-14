"use client";

export const dynamic = "force-dynamic";

/**
 * Player game-data report — per-match GPS + IMA for one player, minutes-adjusted
 * to per-90, with squad benchmarks and an optional AI-written profile. Built to
 * be shared with the player's agent (on-screen + Print/Save-PDF).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import CoachTutorialButton from "@/components/coach/tutorials/CoachTutorialButton";
import PageCrossRef from "@/components/coach/PageCrossRef";
import { formatMatchLabel } from "@/lib/micropulse/matchLabel";
import type { MatchLoadVerdict } from "@/lib/micropulse/matchMinutes";
import { matchVerdictBadge } from "@/lib/micropulse/matchMinutesVerdict";
import { strideVerdictBadge } from "@/lib/micropulse/strideLength/verdictBadge";
import { VERDICT_KINDS, type StrideResult } from "@/lib/micropulse/strideLength";
import DPrimeSprintCostBlock from "@/components/coach/DPrimeSprintCostBlock";
import type { CriticalSpeedRead, CsCombinedResult, CsTestRead, AnaerobicSpeedReserveRead } from "@/lib/micropulse/load/criticalSpeed";
import { ProfileRadar, MatchTrendBars, ChartZoom, FormSummary, type RadarMetric, type TrendBar } from "@/components/coach/PlayerGameReportCharts";
import { computeForm, DRIVER_AXES } from "@/lib/micropulse/playerGameReport";

type P90 = {
  total_distance: number; hsr: number; sprint: number; player_load: number;
  accel: number; decel: number; ima_acc: number; ima_dec: number; cod: number; jumps: number; ima_hsr: number;
  efforts: number; hml: number;
};
type Raw = P90 & { top_speed_kmh: number };
type Match = {
  date: string; opponent: string | null; competition: string | null; is_home: boolean | null;
  minutes: number; has_gps: boolean; estimated?: boolean; raw: Raw | null; p90: P90 | null;
  verdict?: MatchLoadVerdict | null; contaminated?: boolean;
};
type Bench = { player: number; team_avg: number; percentile: number; rank: number; n: number } | null;
type Report = {
  player: { id: string; full_name: string; position: string | null; age: number | null };
  season: { year: number; from: string; to: string };
  summary: {
    matches_played: number; matches_with_gps: number; total_minutes: number;
    qualifying_matches: number; per90_avg: P90; best_top_speed_kmh: number;
  };
  benchmarks: Record<string, Bench>;
  availableKeys?: string[];
  matches: Match[];
  roster: Array<{ id: string; full_name: string; position: string | null }>;
};

const n0 = (v: number | null | undefined) => (v == null ? "·" : Math.round(v).toLocaleString());
const km1 = (m: number | null | undefined) => (m == null ? "·" : (m / 1000).toFixed(1));
const f1 = (v: number | null | undefined) => (v == null ? "·" : (Math.round(v * 10) / 10).toLocaleString());

export default function PlayerGameReportPage() {
  const [sport, setSport] = useState<"football" | "basketball" | null>(null);
  const token = useCallback(async () => {
    const sb = getSupabaseClient();
    const { data: { session } } = await sb.auth.getSession();
    return session?.access_token ?? "";
  }, []);
  useEffect(() => {
    (async () => {
      const t = await token();
      if (!t) { setSport("football"); return; }
      try {
        const res = await fetch(`/api/coach/player-game-report/basketball?roster_only=1`, { headers: { Authorization: `Bearer ${t}` } });
        const j = await res.json().catch(() => null);
        setSport(j?.sport === "basketball" ? "basketball" : "football");
      } catch { setSport("football"); }
    })();
  }, [token]);

  if (sport === null) return <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-500">…</div>;
  return (
    <>
      <div className="pgr-noprint mx-auto flex max-w-6xl justify-end px-4 pt-4">
        <CoachTutorialButton slug="player-game-report" label={{ en: "How to read", is: "Hvernig á að lesa" }} />
      </div>
      {sport === "basketball" ? <BasketballGameReport /> : <FootballGameReport />}
    </>
  );
}

function FootballGameReport() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const thisYear = new Date().getFullYear();
  const [season, setSeason] = useState(thisYear);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [roster, setRoster] = useState<Report["roster"]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [per90, setPer90] = useState(true);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [stride, setStride] = useState<StrideResult | null>(null);
  // D′ reserve + per-sprint cost — same read as the Conditioning card, shown when the player has
  // a usable CS/D′ fit. { csKmh, dPrimeM, dPrimePercentile, mssKmh } or null.
  const [csSprint, setCsSprint] = useState<{ csKmh: number; dPrimeM: number; dPrimePercentile: number | null; mssKmh: number | null } | null>(null);

  const token = useCallback(async () => {
    const sb = getSupabaseClient();
    const { data: { session } } = await sb.auth.getSession();
    return session?.access_token ?? "";
  }, []);

  // Load the roster once (any player) so the picker is populated even before a pick.
  const load = useCallback(async (pid: string | null, yr: number) => {
    setLoading(true); setErr(null);
    try {
      const t = await token();
      if (!t) { setErr(IS ? "Ekki innskráð(ur)" : "Not signed in"); return; }
      // No player yet → ask the API to resolve the first roster member.
      const qs = pid ? `player_id=${pid}&season=${yr}` : `season=${yr}&bootstrap=1`;
      const res = await fetch(`/api/coach/player-game-report?${qs}`, { headers: { Authorization: `Bearer ${t}` } });
      const json = await res.json();
      if (!res.ok) { setErr(json.error ?? "Failed"); setReport(null); return; }
      setReport(json as Report);
      if ((json as Report).roster?.length) setRoster((json as Report).roster);
      setNarrative(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally { setLoading(false); }
  }, [token, IS]);

  // Bootstrap: fetch roster via a lightweight call, then pick the first player.
  useEffect(() => {
    (async () => {
      const t = await token();
      if (!t) return;
      const res = await fetch(`/api/coach/player-game-report?roster_only=1&season=${season}`, { headers: { Authorization: `Bearer ${t}` } });
      const json = await res.json().catch(() => null);
      const r = (json?.roster ?? []) as Report["roster"];
      if (r.length) { setRoster(r); setPlayerId((cur) => cur ?? r[0].id); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (playerId) void load(playerId, season); }, [playerId, season, load]);

  // Stride-length verdict for the player's LATEST match — "still pushing, or
  // just turning his legs over?" One fetch off the shared engine; null unless
  // the latest session is verdict-worthy (match/big).
  useEffect(() => {
    let alive = true;
    (async () => {
      setStride(null);
      if (!playerId || !report) return;
      const latest = report.matches.map((m) => m.date).filter(Boolean).sort().at(-1);
      if (!latest) return;
      try {
        const t = await token();
        if (!t) return;
        const res = await fetch(`/api/coach/stride-length?playerId=${playerId}&date=${latest}`, { headers: { Authorization: `Bearer ${t}` } });
        const j = await res.json();
        if (alive && res.ok && VERDICT_KINDS.includes(j.kind)) setStride(j as StrideResult);
      } catch { /* stride optional — never break the report */ }
    })();
    return () => { alive = false; };
  }, [playerId, report, token]);

  // D′ reserve + per-sprint cost for the player. Mirrors the Conditioning card's `primary`
  // selection (3-min test > multi-effort field test > guardrailed MII fit) so the game report
  // shows the same CS/D′ the coach sees there. Optional — never breaks the report.
  useEffect(() => {
    let alive = true;
    (async () => {
      setCsSprint(null);
      if (!playerId) return;
      try {
        const t = await token();
        if (!t) return;
        const h = { Authorization: `Bearer ${t}` };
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
  }, [playerId, token]);

  const matches = useMemo(() => report?.matches ?? [], [report]);
  const gpsMatches = useMemo(() => matches.filter((m) => m.has_gps), [matches]);

  // Form lens: recent window vs season baseline (null when too few matches).
  const form = useMemo(
    () => (report ? computeForm(report.matches, report.summary.per90_avg, report.availableKeys ?? []) : null),
    [report],
  );
  const formLabel = (key: string): string => ({
    total_distance: IS ? "Vegal." : "Dist", hsr: "HSR", sprint: IS ? "Sprettur" : "Sprint",
    efforts: IS ? "Átök" : "Efforts", hml: "HML", ima_acc: "Acc", ima_dec: "Dec", cod: "CoD",
  } as Record<string, string>)[key] ?? key;

  // ── Chart data: percentile radar (player vs squad) + per-match trend bars ──
  const charts = useMemo(() => {
    if (!report) return null;
    const shortOpp = (m: Match) =>
      (m.opponent ?? m.date.slice(5)).replace(/\s*\([^)]*\)\s*$/, "").split(" ")[0].slice(0, 7);
    // Drop-empty per team: only metrics the squad actually carries. Core/Lite
    // teams drop the empty IMA columns (cod) and surface efforts/HML instead;
    // Pro teams keep their IMA columns and drop efforts.
    const avail = report.availableKeys ? new Set(report.availableKeys) : null;
    type Cfg = { key: string; label: string; fmt: (v: number | null | undefined) => string };
    // Two profiles, mirroring the player app + the Engine/Driver framing the
    // system follows: ENGINE = GPS volume (how much running), DRIVER = genuine
    // IMA (how explosively the player moves — ima_accel/decel, CoD, jumps, HI
    // running). On Lite/Core the IMA keys are absent → the Driver radar drops.
    const engineCfg: Cfg[] = [
      { key: "total_distance", label: IS ? "Vegal." : "Dist", fmt: n0 },
      { key: "hsr", label: "HSR", fmt: n0 },
      { key: "sprint", label: IS ? "Sprettur" : "Sprint", fmt: n0 },
      { key: "top_speed_kmh", label: IS ? "Hraði" : "Speed", fmt: f1 },
      { key: "hml", label: "HML", fmt: n0 },
      { key: "efforts", label: IS ? "Átök" : "Efforts", fmt: f1 },
      { key: "accel", label: "Acc", fmt: f1 },
      { key: "decel", label: "Dec", fmt: f1 },
    ];
    // Driver = HOW he moves: each movement as all efforts + its high-intensity band, jumps, and ONE long-run
    // axis (DRIVER_AXES, shared with the player app and the transfer report).
    const driverCfg: Cfg[] = DRIVER_AXES.map((a) => ({ key: a.key, label: IS ? a.short.is : a.short.en, fmt: a.dp === 0 ? n0 : f1 }));
    const buildRadar = (cfg: Cfg[]): RadarMetric[] => cfg
      .filter((c) => !avail || avail.has(c.key))
      .map((c) => {
        const b = report.benchmarks[c.key];
        return b ? { label: c.label, percentile: b.percentile, valueLabel: c.fmt(b.player) } : null;
      })
      .filter((x): x is RadarMetric => x != null);
    const radarEngine = buildRadar(engineCfg);
    const radarDriver = buildRadar(driverCfg);
    const series = (key: keyof typeof report.summary.per90_avg): TrendBar[] =>
      gpsMatches.map((m) => ({ label: shortOpp(m), value: (m.p90?.[key] as number) ?? 0 }));
    return {
      radarEngine, radarDriver,
      distance: { bars: series("total_distance"), avg: report.summary.per90_avg.total_distance },
      hsr: { bars: series("hsr"), avg: report.summary.per90_avg.hsr },
      sprint: { bars: series("sprint"), avg: report.summary.per90_avg.sprint },
    };
  }, [report, gpsMatches, IS]);

  async function generateNarrative() {
    if (!report) return;
    setAiBusy(true);
    try {
      const t = await token();
      const res = await fetch(`/api/coach/player-game-report/narrative`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${t}` },
        body: JSON.stringify({
          lang,
          player: { ...report.player, season: report.season.year },
          summary: report.summary,
          benchmarks: report.benchmarks,
          availableKeys: report.availableKeys,
        }),
      });
      const json = await res.json();
      if (res.ok) setNarrative(json.narrative);
      else setErr(json.error ?? "AI failed");
    } catch (e) { setErr(e instanceof Error ? e.message : "AI error"); }
    finally { setAiBusy(false); }
  }

  const t = {
    title: IS ? "Leikgögn leikmanns" : "Player game report",
    intro: IS ? "Líkamleg frammistaða per leik, stillt á per-90." : "Physical performance per match, normalised to per-90.",
    player: IS ? "Leikmaður" : "Player", season: IS ? "Tímabil" : "Season",
    print: IS ? "Prenta / Vista PDF" : "Print / Save PDF",
    per90: IS ? "Per 90 mín" : "Per 90 min", totals: IS ? "Heildartölur" : "Totals",
    matchesPlayed: IS ? "Leikir" : "Matches", withGps: IS ? "með GPS" : "with GPS",
    minutes: IS ? "Mínútur" : "Minutes", topSpeed: IS ? "Hæsti hraði" : "Top speed",
    benchTitle: IS ? "Per-90 vs liðið" : "Per-90 vs squad",
    teamAvg: IS ? "Lið" : "Squad", inSquad: IS ? "í liðinu" : "in squad",
    aiTitle: IS ? "AI lýsing" : "AI summary",
    aiGenerate: IS ? "Búa til AI lýsingu" : "Generate AI summary",
    aiBusy: IS ? "Skrifa…" : "Writing…",
    aiLabel: IS ? "AI-mynduð úr gögnunum hér að neðan" : "AI-generated from the data below",
    perMatch: IS ? "Per leikur" : "Per match",
    date: IS ? "Dags." : "Date", opp: IS ? "Andstæðingur" : "Opponent", comp: IS ? "Mót" : "Comp",
    min: IS ? "Mín" : "Min", dist: IS ? "Vegalengd" : "Distance", hsr: "HSR (m)", sprint: IS ? "Sprettur (m)" : "Sprint (m)",
    acc: "Acc", dec: "Dec", imaAcc: "IMA Acc", imaDec: "IMA Dec", cod: "CoD", jumps: IS ? "Stökk" : "Jumps",
    noData: IS ? "Engin leikgögn fyrir þennan leikmann á tímabilinu." : "No match data for this player in this season.",
    home: IS ? "H" : "H", away: IS ? "Ú" : "A", generated: IS ? "Útbúin" : "Generated",
  };

  // Metric config for the benchmark cards (headline per-90 metrics). Drop-empty
  // per team via availableKeys: Core/Lite teams drop the empty IMA cards (CoD,
  // jumps) and gain Hard efforts + HML; Pro teams keep their IMA cards.
  const benchAvail = report?.availableKeys ? new Set(report.availableKeys) : null;
  const benchCards: Array<{ key: string; label: string; unit: string; fmt: (v: number | null | undefined) => string }> = [
    { key: "total_distance", label: IS ? "Vegalengd" : "Distance", unit: "m", fmt: n0 },
    { key: "hsr", label: IS ? "Háhraðahlaup" : "High-speed running", unit: "m", fmt: n0 },
    { key: "sprint", label: IS ? "Sprettir" : "Sprinting", unit: "m", fmt: n0 },
    { key: "top_speed_kmh", label: IS ? "Hæsti hraði" : "Top speed", unit: "km/h", fmt: f1 },
    { key: "accel", label: IS ? "Hröðun" : "Accelerations", unit: "", fmt: f1 },
    { key: "decel", label: IS ? "Hraðaminnkun" : "Decelerations", unit: "", fmt: f1 },
    { key: "cod", label: IS ? "Stefnubreytingar" : "Change of direction", unit: "", fmt: f1 },
    { key: "jumps", label: IS ? "Stökk" : "Jumps", unit: "", fmt: f1 },
    { key: "efforts", label: IS ? "Hörð átök (acc+dec)" : "Hard efforts (acc+dec)", unit: "", fmt: f1 },
    { key: "hml", label: IS ? "Háorkuvegalengd (HML)" : "High metabolic load (HML)", unit: "m", fmt: n0 },
  ].filter((c) => !benchAvail || benchAvail.has(c.key));

  // Variable per-match table columns — same drop-empty rule, so a Lite team's
  // table shows efforts/HML where a Pro team's shows the IMA split.
  const matchCols = ([
    { key: "accel",   label: t.acc,    fmt: f1 },
    { key: "decel",   label: t.dec,    fmt: f1 },
    { key: "ima_acc", label: t.imaAcc, cls: "text-emerald-700", fmt: f1 },
    { key: "ima_dec", label: t.imaDec, cls: "text-emerald-700", fmt: f1 },
    { key: "cod",     label: t.cod,    cls: "text-emerald-700", fmt: f1 },
    { key: "jumps",   label: t.jumps,  cls: "text-emerald-700", fmt: f1 },
    { key: "efforts", label: IS ? "Átök" : "Eff", fmt: f1 },
    { key: "hml",     label: "HML",    fmt: n0 },
  ] as Array<{ key: keyof P90; label: string; cls?: string; fmt: (v: number | null | undefined) => string }>)
    .filter((c) => !benchAvail || benchAvail.has(c.key));

  function topPctLabel(b: Bench): { text: string; tone: string } {
    if (!b) return { text: "·", tone: "bg-slate-100 text-slate-500" };
    if (b.rank === 1) return { text: IS ? "#1 í liðinu" : "#1 in squad", tone: "bg-emerald-100 text-emerald-700" };
    const topPct = Math.max(1, 100 - b.percentile);
    const tone = b.percentile >= 70 ? "bg-emerald-100 text-emerald-700" : b.percentile >= 40 ? "bg-slate-100 text-slate-600" : "bg-amber-100 text-amber-700";
    return { text: `${IS ? "efstu" : "top"} ${topPct}%`, tone };
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body * { visibility: hidden; }
          #pgr-report, #pgr-report * { visibility: visible; }
          #pgr-report { position: absolute; left: 0; top: 0; width: 100%; }
          .pgr-noprint { display: none !important; }
          .pgr-section { break-inside: avoid; }
        }
      `}</style>

      {/* Controls (not printed) */}
      <PageCrossRef
        className="pgr-noprint mb-3"
        en="This page: a shareable per-match GPS + IMA report (per-90, benchmarked, printable). For his season physical profile → Power Curve Intelligence. For match-to-match movement → Player Match Movement."
        is="Þessi síða: deilanleg GPS + IMA skýrsla per leik (per-90, viðmið, prentanleg). Fyrir season-prófílinn → Afl-kúrfu greining. Fyrir hreyfingu milli leikja → Leikmanna-hreyfing."
      />
      <div className="pgr-noprint mb-5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px]">
            <label className="block text-[11px] uppercase tracking-wide text-slate-500">{t.player}</label>
            <select
              value={playerId ?? ""}
              onChange={(e) => setPlayerId(e.target.value || null)}
              className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            >
              {roster.length === 0 && <option value="">—</option>}
              {roster.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}{p.position ? ` · ${p.position}` : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wide text-slate-500">{t.season}</label>
            <select value={season} onChange={(e) => setSeason(Number(e.target.value))}
              className="mt-0.5 rounded-md border border-slate-300 px-2 py-1.5 text-sm">
              {[thisYear, thisYear - 1, thisYear - 2].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="flex rounded-md border border-slate-300 p-0.5 text-xs">
            <button type="button" onClick={() => setPer90(true)} className={`rounded px-2 py-1 ${per90 ? "bg-slate-900 text-white" : "text-slate-600"}`}>{t.per90}</button>
            <button type="button" onClick={() => setPer90(false)} className={`rounded px-2 py-1 ${!per90 ? "bg-slate-900 text-white" : "text-slate-600"}`}>{t.totals}</button>
          </div>
          <button type="button" onClick={() => window.print()} disabled={!report || gpsMatches.length === 0}
            className="ml-auto rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
            🖨 {t.print}
          </button>
        </div>
      </div>

      {err && <div className="pgr-noprint mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
      {loading && <div className="pgr-noprint mb-4 text-sm text-slate-500">…</div>}

      {report && (
        <div id="pgr-report" className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800">
          {/* Header */}
          <div className="pgr-section mb-4 flex items-end justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-xl font-bold text-slate-900">{report.player.full_name}</div>
              <div className="text-xs text-slate-500">
                {[report.player.position, report.player.age != null ? `${report.player.age} ${IS ? "ára" : "yrs"}` : null].filter(Boolean).join(" · ")}
                {report.player.position || report.player.age != null ? " · " : ""}{t.intro}
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              <div>{t.season}: <b className="text-slate-700">{report.season.year}</b></div>
              <div>{t.generated}: {new Date().toISOString().slice(0, 10)}</div>
            </div>
          </div>

          {gpsMatches.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">{t.noData}</div>
          ) : (
            <>
              {/* AI summary — sits directly under the player's name, the first
                  thing a coach reads, rather than buried mid-page. */}
              <div className="pgr-section mb-5 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                    <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">AI</span>
                    {t.aiTitle}
                  </div>
                  {!narrative && (
                    <button type="button" onClick={generateNarrative} disabled={aiBusy}
                      className="pgr-noprint rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50">
                      {aiBusy ? t.aiBusy : t.aiGenerate}
                    </button>
                  )}
                </div>
                {narrative ? (
                  <>
                    <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-700">{narrative}</p>
                    <div className="mt-1.5 text-[9px] text-indigo-400">{t.aiLabel}</div>
                  </>
                ) : (
                  <p className="pgr-noprint text-[11px] text-slate-500">{t.aiLabel}.</p>
                )}
              </div>

              {/* Season summary tiles */}
              <div className="pgr-section mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile label={`${t.matchesPlayed} (${t.withGps})`} value={`${report.summary.matches_played} (${report.summary.matches_with_gps})`} />
                <Tile label={t.minutes} value={n0(report.summary.total_minutes)} />
                <Tile label={`${t.topSpeed} (km/h)`} value={f1(report.summary.best_top_speed_kmh)} accent />
                <Tile label={`HSR ${t.per90} (m)`} value={n0(report.summary.per90_avg.hsr)} />
              </div>

              {/* Form lens — recent window vs season baseline */}
              {form && (
                <div className="pgr-section mb-6">
                  <FormSummary form={form} metricLabel={formLabel} isIS={IS} />
                </div>
              )}

              {/* Visualisations — Engine (GPS) + Driver (IMA) radars + trends.
                  Two profiles when the club captures IMA; Lite/Core drops the
                  Driver radar and shows Engine alongside the trends. */}
              {charts && (charts.radarEngine.length >= 3 || charts.radarDriver.length >= 3) && (
                <div className="pgr-section mb-6">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{IS ? "Prófíll & þróun" : "Profile & trends"}</div>
                  {/* Engine vs Driver explainer — the GPS/IMA framing isn't obvious
                      to every coach. Only shown when both radars are present. */}
                  {charts.radarDriver.length >= 3 && (
                    <div className="pgr-section mb-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                      {IS ? (
                        <><span className="font-semibold text-emerald-700">Vél (GPS)</span> = hve mikið leikmaðurinn skilar — vegalengd, háhraði, sprettir, hraði (hráa aflið, eins og hestöfl). <span className="font-semibold text-violet-700">Stýring (IMA)</span> = hvernig hann hreyfir sig — hröðunir og hemlanir (allar og kröftugustu), stefnubreytingar, stökk og löng hlaup. Tveir leikmenn geta haft sömu vél en gjörólíka stýringu. <span className="text-slate-400">(hugmynd: Niklas Virtanen, &bdquo;Data as a language&ldquo;, Catapult)</span></>
                      ) : (
                        <><span className="font-semibold text-emerald-700">Engine (GPS)</span> = how much the player brings — distance, high-speed running, sprints, top speed (the running he did in this game; tactics and score drive it, so it is not a fitness test — Bok et al. 2026). <span className="font-semibold text-violet-700">Driver (IMA)</span> = how he moves — accelerations and braking (all, and the hardest), changes of direction, jumps and long runs. Two players can have the same engine but a very different driver. <span className="text-slate-400">(concept: Niklas Virtanen, “Data as a language”, Catapult)</span></>
                      )}
                    </div>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    {charts.radarEngine.length >= 3 && (
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <div className="mb-1 flex items-center gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-700">{IS ? "Vél" : "Engine"}</span>
                          <span className="text-[11px] font-semibold text-slate-700">{IS ? "Líkamlegur prófíll (GPS) vs lið" : "Physical profile (GPS) vs squad"}</span>
                        </div>
                        <ChartZoom title={IS ? "Líkamlegur prófíll (GPS) vs lið" : "Physical profile (GPS) vs squad"} large={<ProfileRadar metrics={charts.radarEngine} maxHeight={560} />}>
                          <ProfileRadar metrics={charts.radarEngine} />
                        </ChartZoom>
                      </div>
                    )}
                    {charts.radarDriver.length >= 3 && (
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <div className="mb-1 flex items-center gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-700">{IS ? "Hreyfing" : "Driver"}</span>
                          <span className="text-[11px] font-semibold text-slate-700">{IS ? "Líkamlegur prófíll (IMA) vs lið" : "Physical profile (IMA) vs squad"}</span>
                        </div>
                        <ChartZoom title={IS ? "Líkamlegur prófíll (IMA) vs lið" : "Physical profile (IMA) vs squad"} large={<ProfileRadar metrics={charts.radarDriver} maxHeight={560} />}>
                          <ProfileRadar metrics={charts.radarDriver} />
                        </ChartZoom>
                        {/* IMA is new to many coaches — plain glossary of the Driver axes. */}
                        <details className="mt-2 group">
                          <summary className="cursor-pointer list-none text-[11px] font-medium text-violet-700 marker:content-none">
                            <span className="inline-flex items-center gap-1">
                              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700">i</span>
                              {IS ? "Hvað þýða þessar breytur?" : "What do these mean?"}
                              <span className="text-slate-400 group-open:hidden">▸</span>
                              <span className="hidden text-slate-400 group-open:inline">▾</span>
                            </span>
                          </summary>
                          <ul className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-600">
                            <li><b>{IS ? "Hröðun" : "Acc"}</b> — {IS ? "allar hraðaaukningar sem pod-inn nemur, á 90 mín." : "every acceleration the pod picks up, per 90 min."}</li>
                            <li><b>{IS ? "Kröftug hröð." : "Hard acc"}</b> — {IS ? "bara þær kröftugustu (efsta IMA-bandið): alvöru sprengikraftur, ekki jafnt hlaup." : "only the hardest ones (top IMA band): real explosive bursts, not steady running."}</li>
                            <li><b>{IS ? "Hemlun" : "Dec"}</b> — {IS ? "allar hemlanir á 90 mín." : "every braking effort, per 90 min."}</li>
                            <li><b>{IS ? "Kröftug heml." : "Hard dec"}</b> — {IS ? "snöggustu hemlanirnar (efsta bandið): mesta álagið á vöðva og sinar." : "the sharpest stops (top band): the heaviest load on muscles and tendons."}</li>
                            <li><b>{IS ? "Stefnubr." : "CoD"}</b> — {IS ? "allar beygjur og snúningar. Flestar eru mjúkar (um 8 af hverjum 10)." : "every cut and turn. Most are gentle (about 8 in 10)."}</li>
                            <li><b>{IS ? "Snarpar stefnubr." : "Sharp CoD"}</b> — {IS ? "bara snörpustu beygjurnar (efsta bandið, báðar hliðar): liprasti leikurinn sést hér." : "only the sharpest cuts (top band, both sides): the most agile game shows here."}</li>
                            <li><b>{IS ? "Stökk" : "Jumps"}</b> — {IS ? "stökk: frákast og lending (skallar, návígi)." : "jumps: take-offs and landings (headers, aerial duels)."}</li>
                            <li><b>{IS ? "Löng hlaup" : "Long runs"}</b> — {IS ? "metrar í hlaupum sem stóðu 18 sek eða lengur. Í leik eru nær öll á leikhraða. Mælir úthaldshlaup, ekki spretti (sprettir koma úr GPS)." : "metres in runs that lasted 18 s or more. In a match almost all are at match pace. It shows sustained running, not sprinting (sprints come from GPS)."}</li>
                          </ul>
                          <p className="mt-1.5 text-[10px] text-slate-400">{IS ? "Miðað við liðið, hver ás = hlutfallsröð leikmannsins í hópnum. McBurnie 2022, Harper 2022, Green 2023." : "Compared to the squad: each axis is the player's percentile in the group. McBurnie 2022, Harper 2022, Green 2023."}</p>
                        </details>
                      </div>
                    )}
                    <div className={`space-y-3 rounded-lg border border-slate-200 bg-white p-3 ${charts.radarDriver.length >= 3 ? "md:col-span-2" : ""}`}>
                      <ChartZoom title={IS ? "Vegalengd /90 (m)" : "Distance /90 (m)"} large={<MatchTrendBars title={IS ? "Vegalengd /90 (m)" : "Distance /90 (m)"} unit="m" bars={charts.distance.bars} avg={charts.distance.avg} maxHeight={440} />}>
                        <MatchTrendBars title={IS ? "Vegalengd /90 (m)" : "Distance /90 (m)"} unit="m" bars={charts.distance.bars} avg={charts.distance.avg} />
                      </ChartZoom>
                      <ChartZoom title={IS ? "Háhraðahlaup /90 (m)" : "High-speed running /90 (m)"} large={<MatchTrendBars title={IS ? "Háhraðahlaup /90 (m)" : "High-speed running /90 (m)"} unit="m" bars={charts.hsr.bars} avg={charts.hsr.avg} color="#0ea5e9" maxHeight={440} />}>
                        <MatchTrendBars title={IS ? "Háhraðahlaup /90 (m)" : "High-speed running /90 (m)"} unit="m" bars={charts.hsr.bars} avg={charts.hsr.avg} color="#0ea5e9" />
                      </ChartZoom>
                    </div>
                  </div>
                </div>
              )}

              {/* Benchmark cards */}
              <div className="pgr-section mb-6">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{t.benchTitle}</div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {benchCards.map((c) => {
                    const b = report.benchmarks[c.key];
                    const lbl = topPctLabel(b);
                    return (
                      <div key={c.key} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <div className="flex items-start justify-between gap-1">
                          <div className="text-[11px] font-medium leading-tight text-slate-600">{c.label}</div>
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold ${lbl.tone}`}>{lbl.text}</span>
                        </div>
                        <div className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                          {c.fmt(b?.player)}<span className="ml-1 text-[10px] font-normal text-slate-400">{c.unit}{c.key === "top_speed_kmh" ? "" : `${IS ? "/90" : "/90"}`}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">{t.teamAvg}: {c.fmt(b?.team_avg)} · #{b?.rank ?? "·"}/{b?.n ?? "·"}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stride length — latest match. "Still pushing, or just turning
                  his legs over?" A DRIVER signal neither distance nor cadence shows. */}
              {stride && (() => {
                const b = strideVerdictBadge(stride, IS ? "IS" : "EN");
                return (
                  <div className="pgr-section rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {IS ? "Skreflengd — síðasti leikur" : "Stride length — last match"}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: b.dot }} />
                      <span className="text-sm font-bold text-slate-900">{b.label}</span>
                      {stride.provisional && (
                        <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-600">
                          {IS ? `Lítið öryggi · ${stride.historyN}` : `Low conf · ${stride.historyN}`}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[12px] leading-snug text-slate-600">{IS ? stride.reasonIs : stride.reason}</div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-slate-500">
                      {stride.strideLengthM != null && <span>{IS ? "Í leiknum" : "This match"}: <span className="font-semibold text-slate-800">{stride.strideLengthM} m</span></span>}
                      {stride.normM != null && <span>{IS ? "Venjulega" : "Usual"}: <span className="font-semibold text-slate-700">{stride.normM} m</span></span>}
                    </div>
                  </div>
                );
              })()}

              {/* D′ reserve + per-sprint cost — the anaerobic tank and what a sprint of a given
                  intensity draws from it. Same read as the Conditioning card. */}
              {csSprint && (
                <div className="pgr-section">
                  <DPrimeSprintCostBlock csKmh={csSprint.csKmh} dPrimeM={csSprint.dPrimeM} dPrimePercentile={csSprint.dPrimePercentile} mssKmh={csSprint.mssKmh} />
                </div>
              )}

              {/* Per-match table */}
              <div className="pgr-section">
                <div className="mb-1.5 flex items-baseline justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">{t.perMatch}</div>
                  <div className="text-[10px] text-slate-400">{per90 ? t.per90 : t.totals}</div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-[9px] uppercase tracking-wide text-slate-500">
                        <th className="px-1.5 py-1 text-left font-semibold">{t.date}</th>
                        <th className="px-1.5 py-1 text-left font-semibold">{t.opp}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{t.min}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{t.dist}{per90 ? "" : " (km)"}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{t.hsr}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{t.sprint}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{t.topSpeed}</th>
                        {matchCols.map((c) => (
                          <th key={c.key} className={`px-1.5 py-1 text-right font-medium ${c.cls ?? ""}`}>{c.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map((m) => {
                        const d = per90 ? m.p90 : m.raw;
                        return (
                          <tr key={m.date} className="border-b border-slate-100">
                            <td className="px-1.5 py-0.5 text-slate-600">{m.date}</td>
                            <td className="px-1.5 py-0.5 font-medium text-slate-800">{formatMatchLabel(m.opponent, m.is_home, { home: t.home, away: t.away })}{m.estimated ? <span className="ml-1 rounded-full border border-amber-300 px-1 py-0.5 text-[8px] font-semibold uppercase text-amber-600" title={IS ? "Áætlað — ekki raunmæling" : "Estimated — not a pod measurement"}>{IS ? "áætl." : "est."}</span> : null}{(() => {
                              if (!m.verdict) return null;
                              const b = matchVerdictBadge(m.verdict, IS ? "IS" : "EN");
                              if (!b.flagged) return null;
                              const tone = b.tone === "bad" ? "border-red-300 text-red-600" : b.tone === "warn" ? "border-amber-300 text-amber-700" : "border-zinc-300 text-zinc-500";
                              return <span className={`ml-1 rounded-full border px-1 py-0.5 text-[8px] font-semibold uppercase ${tone}`} title={b.reason}>{b.label}</span>;
                            })()}</td>
                            <td className="px-1.5 py-0.5 text-right tabular-nums text-slate-500">{m.minutes || "·"}</td>
                            {!m.has_gps ? (
                              <td colSpan={4 + matchCols.length} className="px-1.5 py-0.5 text-center text-[10px] italic text-slate-400">{IS ? "engin GPS" : "no GPS"}</td>
                            ) : (
                              <>
                                <td className="px-1.5 py-0.5 text-right tabular-nums">{per90 ? n0(d?.total_distance) : km1(m.raw?.total_distance)}</td>
                                <td className="px-1.5 py-0.5 text-right tabular-nums">{n0(d?.hsr)}</td>
                                <td className="px-1.5 py-0.5 text-right tabular-nums">{n0(d?.sprint)}</td>
                                <td className="px-1.5 py-0.5 text-right tabular-nums font-semibold">{f1(m.raw?.top_speed_kmh)}</td>
                                {matchCols.map((c) => (
                                  <td key={c.key} className={`px-1.5 py-0.5 text-right tabular-nums ${c.cls ?? ""}`}>{c.fmt(d?.[c.key])}</td>
                                ))}
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-2 text-[9px] text-slate-400">
                MicroPulse · micropulse.is · GPS = Catapult · IMA = inertial movement (accel/decel, change-of-direction, jumps, long continuous runs ≥18 s) · {IS ? "per-90 = stillt á 90 mín" : "per-90 = normalised to 90 min"}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-lg border p-2.5 ${accent ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-0.5 text-lg font-bold tabular-nums ${accent ? "text-emerald-700" : "text-slate-900"}`}>{value}</div>
    </div>
  );
}

// ── Basketball player game report ──────────────────────────────────────────
// Indoor / no-GPS → box-score based, not per-90. One player's per-game stats +
// season averages + his shot charts, for the shareable/printable report.
type BBIma = { playerLoad: number; imaAccel: number; imaDecel: number; imaCoD: number; jumps: number; imaTotal: number };
type BBGame = {
  gameId: string; date: string | null; opponent: string | null; homeAway: string | null; kkiRef: string | null;
  minutes: number | null; points: number | null;
  fgm: number | null; fga: number | null; tpm: number | null; tpa: number | null; ftm: number | null; fta: number | null;
  oreb: number | null; dreb: number | null; reb: number | null;
  assists: number | null; steals: number | null; blocks: number | null; turnovers: number | null; fouls: number | null;
  plusMinus: number | null; efficiency: number | null;
  ima: BBIma | null;
};
type BBReport = {
  sport: string; season: number; availableSeasons: number[];
  player: { id: string; full_name: string; position: string | null } | null;
  roster: Array<{ id: string; full_name: string; position: string | null }>;
  games: BBGame[];
  summary: {
    games: number; minutes: number; mpg: number; ppg: number; rpg: number; apg: number; spg: number; bpg: number; topg: number;
    fgPct: number | null; tpPct: number | null; ftPct: number | null;
    totals: Record<string, number>;
  };
  imaSample: boolean;
  imaSummary: BBIma | null;
};

// One player's shot chart (a KKÍ court GIF), fetched as an auth blob and shown.
function ShotImg({ gameId, kkiRef, is }: { gameId: string; kkiRef: string; is: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true; let objUrl: string | null = null;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch(`/api/coach/player-stats/shot-chart?gameId=${gameId}&playerId=${kkiRef}`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        if (!res.ok) { if (alive) setErr(true); return; }
        objUrl = URL.createObjectURL(await res.blob());
        if (alive) setUrl(objUrl); else URL.revokeObjectURL(objUrl);
      } catch { if (alive) setErr(true); }
    })();
    return () => { alive = false; if (objUrl) URL.revokeObjectURL(objUrl); };
  }, [gameId, kkiRef]);
  if (err) return <div className="px-2 py-3 text-center text-[10px] text-slate-400">{is ? "ekkert skot-kort" : "no shot chart"}</div>;
  if (!url) return <div className="px-2 py-3 text-center text-[10px] text-slate-400">…</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={is ? "Skot-kort" : "Shot chart"} className="w-full rounded-md border border-slate-200" />;
}

function BasketballGameReport() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const [report, setReport] = useState<BBReport | null>(null);
  const [roster, setRoster] = useState<BBReport["roster"]>([]);
  const [seasons, setSeasons] = useState<number[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [season, setSeason] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [statView, setStatView] = useState<"box" | "ima">("box");

  const token = useCallback(async () => {
    const sb = getSupabaseClient();
    const { data: { session } } = await sb.auth.getSession();
    return session?.access_token ?? "";
  }, []);

  // Bootstrap the roster + default season.
  useEffect(() => {
    (async () => {
      const t = await token();
      if (!t) return;
      const res = await fetch(`/api/coach/player-game-report/basketball?roster_only=1`, { headers: { Authorization: `Bearer ${t}` } });
      const j = await res.json().catch(() => null);
      if (j?.roster?.length) { setRoster(j.roster); setPlayerId((c) => c ?? j.roster[0].id); }
      if (j?.season) setSeason((c) => c ?? j.season);
    })();
  }, [token]);

  const load = useCallback(async (pid: string, yr: number | null) => {
    setLoading(true); setErr(null);
    try {
      const t = await token();
      if (!t) { setErr(IS ? "Ekki innskráð(ur)" : "Not signed in"); return; }
      const qs = `player_id=${pid}${yr ? `&season=${yr}` : ""}`;
      const res = await fetch(`/api/coach/player-game-report/basketball?${qs}`, { headers: { Authorization: `Bearer ${t}` } });
      const j = await res.json();
      if (!res.ok) { setErr(j.error ?? "Failed"); setReport(null); return; }
      setReport(j as BBReport);
      if ((j as BBReport).roster?.length) setRoster((j as BBReport).roster);
      if ((j as BBReport).availableSeasons?.length) setSeasons((j as BBReport).availableSeasons);
      if (season == null && (j as BBReport).season) setSeason((j as BBReport).season);
    } catch (e) { setErr(e instanceof Error ? e.message : "Network error"); }
    finally { setLoading(false); }
  }, [token, IS, season]);

  useEffect(() => { if (playerId) void load(playerId, season); }, [playerId, season, load]);

  const games = useMemo(() => report?.games ?? [], [report]);
  const played = useMemo(() => games.filter((g) => (g.minutes ?? 0) > 0 || (g.points ?? 0) > 0 || (g.reb ?? 0) > 0), [games]);
  const shotGames = useMemo(() => games.filter((g) => g.kkiRef && /^\d+$/.test(g.kkiRef)), [games]);

  const ma = (m: number | null, a: number | null) => (m == null && a == null ? "·" : `${m ?? 0}/${a ?? 0}`);
  const nn = (v: number | null) => (v == null ? "·" : v);
  const oppLabel = (g: BBGame) => `${g.opponent ? `vs ${g.opponent}` : (IS ? "Leikur" : "Game")}${g.homeAway ? ` (${g.homeAway === "home" ? (IS ? "H" : "H") : (IS ? "Ú" : "A")})` : ""}`;

  const cols: Array<{ h: string; t?: string; get: (g: BBGame) => string | number; tot?: string; bold?: boolean }> = [
    { h: is("Mín", "Min"), get: (g) => (g.minutes != null ? Math.round(g.minutes) : "·") },
    { h: is("Stig", "Pts"), get: (g) => nn(g.points), tot: `${report?.summary.totals.points ?? 0}`, bold: true },
    { h: "2ja", t: is("2-stiga", "2-point"), get: (g) => ma((g.fgm ?? 0) - (g.tpm ?? 0) || null, (g.fga ?? 0) - (g.tpa ?? 0) || null) },
    { h: "3ja", t: is("3-stiga", "3-point"), get: (g) => ma(g.tpm, g.tpa) },
    { h: is("Skot", "FG"), t: is("Vallarskot", "Field goals"), get: (g) => ma(g.fgm, g.fga) },
    { h: is("Víti", "FT"), t: is("Vítaskot", "Free throws"), get: (g) => ma(g.ftm, g.fta) },
    { h: is("Frák", "Reb"), get: (g) => nn(g.reb), tot: `${report?.summary.totals.reb ?? 0}` },
    { h: is("Sto", "Ast"), get: (g) => nn(g.assists), tot: `${report?.summary.totals.assists ?? 0}` },
    { h: "Stl", get: (g) => nn(g.steals), tot: `${report?.summary.totals.steals ?? 0}` },
    { h: is("Var", "Blk"), get: (g) => nn(g.blocks), tot: `${report?.summary.totals.blocks ?? 0}` },
    { h: is("Tap", "TO"), get: (g) => nn(g.turnovers), tot: `${report?.summary.totals.turnovers ?? 0}` },
    { h: is("Vil", "PF"), get: (g) => nn(g.fouls), tot: `${report?.summary.totals.fouls ?? 0}` },
    { h: "+/-", get: (g) => nn(g.plusMinus) },
  ];
  function is(a: string, b: string) { return IS ? a : b; }

  const s = report?.summary;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body * { visibility: hidden; }
          #pgr-report, #pgr-report * { visibility: visible; }
          #pgr-report { position: absolute; left: 0; top: 0; width: 100%; }
          .pgr-noprint { display: none !important; }
          .pgr-section { break-inside: avoid; }
        }
      `}</style>

      {/* Controls (not printed) */}
      <PageCrossRef
        className="pgr-noprint mb-3"
        en="This page: a shareable per-match GPS + IMA report (per-90, benchmarked, printable). For his season physical profile → Power Curve Intelligence. For match-to-match movement → Player Match Movement."
        is="Þessi síða: deilanleg GPS + IMA skýrsla per leik (per-90, viðmið, prentanleg). Fyrir season-prófílinn → Afl-kúrfu greining. Fyrir hreyfingu milli leikja → Leikmanna-hreyfing."
      />
      <div className="pgr-noprint mb-5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px]">
            <label className="block text-[11px] uppercase tracking-wide text-slate-500">{is("Leikmaður", "Player")}</label>
            <select value={playerId ?? ""} onChange={(e) => setPlayerId(e.target.value || null)}
              className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm">
              {roster.length === 0 && <option value="">—</option>}
              {roster.map((p) => <option key={p.id} value={p.id}>{p.full_name}{p.position ? ` · ${p.position}` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wide text-slate-500">{is("Tímabil", "Season")}</label>
            <select value={season ?? ""} onChange={(e) => setSeason(Number(e.target.value))}
              className="mt-0.5 rounded-md border border-slate-300 px-2 py-1.5 text-sm">
              {(seasons.length ? seasons : season ? [season] : []).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          {report?.imaSample && report?.imaSummary && (
            <div className="flex rounded-md border border-slate-300 p-0.5 text-xs">
              <button type="button" onClick={() => setStatView("box")} className={`rounded px-2 py-1 ${statView === "box" ? "bg-slate-900 text-white" : "text-slate-600"}`}>{is("Tölfræði", "Box score")}</button>
              <button type="button" onClick={() => setStatView("ima")} className={`rounded px-2 py-1 ${statView === "ima" ? "bg-violet-600 text-white" : "text-slate-600"}`}>{is("Hreyfing · IMA", "Movement · IMA")}</button>
            </div>
          )}
          <button type="button" onClick={() => window.print()} disabled={!report || played.length === 0}
            className="ml-auto rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
            🖨 {is("Prenta / Vista PDF", "Print / Save PDF")}
          </button>
        </div>
      </div>

      {err && <div className="pgr-noprint mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
      {loading && <div className="pgr-noprint mb-4 text-sm text-slate-500">…</div>}

      {report && (
        <div id="pgr-report" className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800">
          {/* Header */}
          <div className="pgr-section mb-4 flex items-end justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-xl font-bold text-slate-900">{report.player?.full_name ?? "—"}</div>
              <div className="text-xs text-slate-500">
                {[report.player?.position].filter(Boolean).join(" · ")}
                {report.player?.position ? " · " : ""}{is("Körfubolti — box-score per leik.", "Basketball — box score per game.")}
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              <div>{is("Tímabil", "Season")}: <b className="text-slate-700">{report.season}</b></div>
              <div>{is("Útbúin", "Generated")}: {new Date().toISOString().slice(0, 10)}</div>
            </div>
          </div>

          {played.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
              {is("Engin leikgögn fyrir þennan leikmann á tímabilinu.", "No match data for this player in this season.")}
            </div>
          ) : statView === "ima" && report.imaSummary ? (
            <>
              {/* SAMPLE banner — honesty first: illustrative demo IMA, never a real measurement. */}
              <div className="pgr-section mb-4 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{is("Sýnigögn", "Sample")}</span>
                  <span className="text-[12px] font-semibold text-violet-900">{is("IMA hreyfiprófíll — til skýringar", "IMA movement profile — for illustration")}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-violet-800">
                  {is(
                    "Þetta eru SÝNItölur, ekki raunmælingar. Innandyra virkar GPS ekki — en Catapult innanhúss-pods mæla IMA: hröðun, hemlun, stefnubreytingar og stökk („Stýringin“). Svona líta gögnin út þegar liðið er komið með podana.",
                    "These are SAMPLE numbers, not real measurements. Indoors GPS fails — but Catapult indoor pods measure IMA: accelerations, decelerations, changes of direction and jumps (the “Driver”). This is what the data looks like once the team wears the pods.",
                  )}
                </p>
              </div>

              {/* Season IMA averages (per game) */}
              <div className="pgr-section mb-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
                <Tile label={is("PlayerLoad/leik", "PlayerLoad/gm")} value={`${report.imaSummary.playerLoad}`} />
                <Tile label={is("IMA alls/leik", "IMA total/gm")} value={`${report.imaSummary.imaTotal}`} accent />
                <Tile label={is("Hröðun/leik", "Accel/gm")} value={`${report.imaSummary.imaAccel}`} />
                <Tile label={is("Hemlun/leik", "Decel/gm")} value={`${report.imaSummary.imaDecel}`} />
                <Tile label={is("Stefnub./leik", "CoD/gm")} value={`${report.imaSummary.imaCoD}`} />
                <Tile label={is("Stökk/leik", "Jumps/gm")} value={`${report.imaSummary.jumps}`} />
              </div>

              {/* Per-game IMA table */}
              <div className="pgr-section mb-4">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{is("Per leikur — IMA", "Per game — IMA")}</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-[9px] uppercase tracking-wide text-slate-500">
                        <th className="px-1.5 py-1 text-left font-semibold">{is("Dags.", "Date")}</th>
                        <th className="px-1.5 py-1 text-left font-semibold">{is("Andstæðingur", "Opponent")}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{is("Mín", "Min")}</th>
                        <th className="px-1.5 py-1 text-right font-medium">PlayerLoad</th>
                        <th className="px-1.5 py-1 text-right font-medium">{is("IMA alls", "IMA total")}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{is("Hröðun", "Accel")}</th>
                        <th className="px-1.5 py-1 text-right font-medium">{is("Hemlun", "Decel")}</th>
                        <th className="px-1.5 py-1 text-right font-medium">CoD</th>
                        <th className="px-1.5 py-1 text-right font-medium">{is("Stökk", "Jumps")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {games.filter((g) => g.ima).map((g) => (
                        <tr key={g.gameId} className="border-b border-slate-100">
                          <td className="px-1.5 py-0.5 text-slate-600">{g.date}</td>
                          <td className="px-1.5 py-0.5 font-medium text-slate-800">{oppLabel(g)}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums text-slate-500">{g.minutes != null ? Math.round(g.minutes) : "·"}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums">{g.ima!.playerLoad}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums font-semibold text-violet-700">{g.ima!.imaTotal}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums">{g.ima!.imaAccel}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums">{g.ima!.imaDecel}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums">{g.ima!.imaCoD}</td>
                          <td className="px-1.5 py-0.5 text-right tabular-nums">{g.ima!.jumps}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Engine / Driver framing */}
              <div className="pgr-section mb-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                <b className="text-violet-700">{is("Stýring (IMA)", "Driver (IMA)")}</b> {is("= hvernig leikmaðurinn hreyfir sig: snöggar hröðunir/hemlanir, stefnubreytingar og stökk — álagið sem stigin ein sýna aldrei. Í körfubolta er þetta lykilmerkið (GPS deyr innandyra).", "= how the player moves: sharp accelerations/decelerations, changes of direction and jumps — the load the box score never shows. In basketball this is the key signal (GPS dies indoors).")} <span className="text-slate-400">(McBurnie 2022, Green 2023)</span>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-2 text-[9px] text-slate-400">
                MicroPulse · micropulse.is · {is("IMA = Catapult innanhúss-hreyfimæling. SÝNIGÖGN — til skýringar, ekki raunmæling. Snertir ekki readiness-litinn.", "IMA = Catapult indoor movement analysis. SAMPLE DATA — for illustration, not a real measurement. Never touches the readiness colour.")}
              </div>
            </>
          ) : (
            <>
              {/* Season averages */}
              <div className="pgr-section mb-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
                <Tile label={is("Leikir", "Games")} value={`${s?.games ?? 0}`} />
                <Tile label={is("Mín/leik", "MPG")} value={`${s?.mpg ?? 0}`} />
                <Tile label={is("Stig/leik", "PPG")} value={`${s?.ppg ?? 0}`} accent />
                <Tile label={is("Frák/leik", "RPG")} value={`${s?.rpg ?? 0}`} />
                <Tile label={is("Stoðs/leik", "APG")} value={`${s?.apg ?? 0}`} />
                <Tile label={is("Stl+Var/leik", "STL+BLK")} value={`${Math.round(((s?.spg ?? 0) + (s?.bpg ?? 0)) * 10) / 10}`} />
              </div>
              {/* Shooting splits */}
              <div className="pgr-section mb-5 grid grid-cols-3 gap-3">
                <Tile label={is("Vallarskot %", "FG%")} value={s?.fgPct != null ? `${s.fgPct}%` : "·"} />
                <Tile label={is("3ja %", "3P%")} value={s?.tpPct != null ? `${s.tpPct}%` : "·"} />
                <Tile label={is("Víti %", "FT%")} value={s?.ftPct != null ? `${s.ftPct}%` : "·"} />
              </div>

              {/* Per-game box score */}
              <div className="pgr-section mb-6">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{is("Per leikur", "Per game")}</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-[9px] uppercase tracking-wide text-slate-500">
                        <th className="px-1.5 py-1 text-left font-semibold">{is("Dags.", "Date")}</th>
                        <th className="px-1.5 py-1 text-left font-semibold">{is("Andstæðingur", "Opponent")}</th>
                        {cols.map((c) => <th key={c.h} title={c.t} className="px-1.5 py-1 text-right font-medium">{c.h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {games.map((g) => (
                        <tr key={g.gameId} className="border-b border-slate-100">
                          <td className="px-1.5 py-0.5 text-slate-600">{g.date}</td>
                          <td className="px-1.5 py-0.5 font-medium text-slate-800">{oppLabel(g)}</td>
                          {cols.map((c) => <td key={c.h} className={`px-1.5 py-0.5 text-right tabular-nums ${c.bold ? "font-semibold text-slate-900" : "text-slate-600"}`}>{c.get(g)}</td>)}
                        </tr>
                      ))}
                      <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
                        <td className="px-1.5 py-1 text-slate-800" colSpan={2}>{is("Samtals", "Total")}</td>
                        {cols.map((c) => <td key={c.h} className="px-1.5 py-1 text-right tabular-nums text-slate-900">{c.tot ?? ""}</td>)}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Shot charts — every game he played, his own shots (green=made, red=missed) */}
              {shotGames.length > 0 && (
                <div className="pgr-section mb-2">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{is("Skot-kort — öll skotin á tímabilinu", "Shot charts — all his shots this season")}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {shotGames.map((g) => (
                      <div key={g.gameId} className="rounded-lg border border-slate-100">
                        <div className="px-2 pt-1.5 text-[11px] font-medium text-slate-600">{oppLabel(g)}{g.date ? ` · ${g.date}` : ""}</div>
                        <div className="p-1.5"><ShotImg gameId={g.gameId} kkiRef={g.kkiRef!} is={IS} /></div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">{is("Grænt = hitt, rautt = misst. Heimild: KKÍ.", "Green = made, red = missed. Source: KKÍ.")}</div>
                </div>
              )}

              <div className="mt-4 border-t border-slate-200 pt-2 text-[9px] text-slate-400">
                MicroPulse · micropulse.is · {is("Körfubolti — box-score úr KKÍ-feed. Lýsandi — snertir ekki readiness-litinn.", "Basketball — box score from the KKÍ feed. Descriptive — never touches the readiness colour.")}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
