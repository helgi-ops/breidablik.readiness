"use client";

/**
 * Coach view — Drill intensity (2026-12-11): every drill the team has run with GPS, drill against drill, per player
 * per minute (drillIntensity engine); any drill opens run by run.
 *
 * Small-sided games, run by run (2026-12-10). Every time a small-sided game from the drill library is
 * run with GPS, its load is kept as its own run, and the latest run reads against the one before.
 *
 * Layered read: (0) one sentence → (1) 2–3 plain facts + confidence → (2) every run in a table, the sets, the
 * players and the method behind "Show details". Rules, not AI. Shown, never judged, and never the readiness colour
 * (ssgHistory engine — the same numbers as that day's Post-Training report).
 */

import * as React from "react";
import Link from "next/link";
import ShowDetails from "@/components/common/ShowDetails";
import DrillWhyCard from "@/components/coach/DrillWhyCard";
import PlayerInDrillView from "@/components/coach/PlayerInDrillView";
import DrillPoolView from "@/components/coach/DrillPoolView";
import type { PoolRead } from "@/lib/micropulse/drillPool";
import type { PidRead } from "@/lib/micropulse/drillIntensity/playerInDrill";
import WeekPlanCard from "@/components/coach/WeekPlanCard";
import type { WeekPlanPayload } from "@/lib/micropulse/drillIntensity/weekPlanLoader";
import { ImaGpsDrills } from "@/components/coach/ImaGpsCards";
import { IMA_GPS_METHOD, drillsImaGps } from "@/lib/micropulse/drillIntensity/imaGps";
import { useLang } from "@/lib/lang";
import { authFetch } from "@/lib/client/authFetch";
import { useInBrowser } from "@/lib/client/useInBrowser";
import { PITCH_DOUBT_LABEL, pitchSizeText } from "@/lib/micropulse/pitchSession/ssgPitch";
import { METRIC_LABEL, PER_MIN_DIGITS, PER_MIN_METRICS, type MetricKey, type Metrics, type PerMinMetric } from "@/lib/micropulse/drillReport";
import {
  rankFormatsFor, sidesOnly, sortFormats, ssgDay, RUN_CHANGE_PCT,
  type Bi, type SsgCandidate, type SsgDetail, type SsgFormat, type SsgFormatSummary, type SsgOverview, type SsgRun,
} from "@/lib/micropulse/ssgHistory";
import {
  INTENSITY_DIGITS, INTENSITY_METRICS, STEADY_RUNS, shortDrillName,
  peakText, type DrillIntensity, type IntensityDrill, type IntensityKind, type IntensityMetric,
} from "@/lib/micropulse/drillIntensity";
import { WEEK_GOAL_LABEL, WEEK_STATUS_TEXT, type DrillWeek } from "@/lib/micropulse/drillIntensity/week";
import { EXPOSURE_METHOD, exposureOrder, exposureStatus, weekStarts, type WeekExposureRead } from "@/lib/micropulse/drillIntensity/weekExposureRead";
import { buildSeasonRead, gradeDay, PLAN_VS_PLAYED_METHOD, PLAYED_LABEL, type PlayedAs, type SeasonRow } from "@/lib/micropulse/drillIntensity/planVsPlayed";
import { CUT_PERIODS_HELP, EFFORTS_METHOD, MOVEMENT_LABEL, sessionsComeWhole, type PeriodShape } from "@/lib/micropulse/drillIntensity/movement";
import { LOCO_HSR_PCT, IMA_HIGH_PCT, MIXED_HSR_PCT, STIMULUS_LABEL, STIMULUS_METHOD, stimulusReason, type MeasuredStimulus, type StimulusHitRate, type StimulusPlayer, type StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";

const CARD = "rounded-2xl bg-white shadow-card";
const COLS: MetricKey[] = ["pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"];
type Scope = "guide" | "run" | "all";
type View = "compare" | "ssg" | "week" | "season" | "players" | "pool";

const isPm = (k: MetricKey): k is PerMinMetric => (PER_MIN_METRICS as readonly MetricKey[]).includes(k);
const dec = (n: number, digits: number, is: boolean) => { const s = n.toFixed(digits); return is ? s.replace(".", ",") : s; };

/** The type a drill, run or set played as, with its two numbers under it (or why there is no type). */
function TypeCell({ s, L, T, planned, hit }: { s: StimulusRead | null | undefined; L: (b: Bi) => string; T: (en: string, isText: string) => string; planned?: string | null; hit?: StimulusHitRate | null }) {
  if (!s) return <span className="text-slate-400" title={T("No match minutes to read against", "Engar leikmínútur til að bera saman við")}>—</span>;
  const nums = [s.imaPct != null ? `IMA ${s.imaPct}%` : null, s.hsrPct != null ? `${T("HSR", "Háhr.")} ${s.hsrPct}%` : null].filter(Boolean).join(" · ");
  const t = s.type as MeasuredStimulus | null;
  const off = planned && t ? !(planned === t || (planned === "technical" && t === "light")) : false;
  return (
    <span className="block whitespace-nowrap">
      <span className="font-medium text-slate-900">
        {t ? L(STIMULUS_LABEL[t]) : "—"}
      </span>
      {s.short ? <span className="ml-1 text-[10.5px] font-normal text-slate-400" title={T("Short set: a few metres of high-speed running move it a lot", "Stutt sett: nokkrir metrar af háhraðahlaupi hreyfa það mikið")}>{T("short", "stutt")}</span> : null}
      {planned ? (
        <span className="block text-[10.5px] font-normal text-slate-500">
          {off ? T(`planned ${L(STIMULUS_LABEL[planned as MeasuredStimulus]).toLowerCase()}`, `áætlað ${L(STIMULUS_LABEL[planned as MeasuredStimulus]).toLowerCase()}`) : T("as planned", "eins og áætlað")}
        </span>
      ) : null}
      {nums ? <span className="block text-[10.5px] font-normal text-slate-500" title={T("Hard movements (IMA) and high-speed running (HSR) per minute, as a % of the players' own match level", "Kröftugar hreyfingar (IMA) og háhraðahlaup á mínútu, sem % af leikstigi leikmannanna sjálfra")}>{nums}</span> : null}
      {hit && hit.hits != null ? (
        <span className={`block text-[10.5px] font-medium ${hit.enough ? "text-[#2740e6]" : "text-slate-400"}`} title={L(hit.text)}>
          {T("planned type", "áætluð gerð")} {L(hit.short)}{hit.enough ? "" : ` (${T("few", "fáar")})`}
        </span>
      ) : null}
    </span>
  );
}

/** Hard movements per minute with their % of the match under. */
function ImaCell({ s, is, T }: { s: StimulusRead | null | undefined; is: boolean; T: (en: string, isText: string) => string }) {
  if (s?.imaPerMin == null) return <span className="text-slate-400" title={T("No IMA split for these runs", "Engin IMA-sundurliðun fyrir þessar keyrslur")}>—</span>;
  return <>{dec(s.imaPerMin, 1, is)}{s.imaPct != null ? <span className="block text-[10.5px] font-normal text-slate-500">{s.imaPct}% {T("of match", "af leik")}</span> : null}</>;
}
const IMA_FULL: Bi = {
  en: "Hard movements per minute, from Catapult's IMA: accelerations, braking and changes of direction of medium and high intensity (the same count as Catapult's explosive efforts, bands 2–3). Under it: % of the players' own matches.",
  is: "Kröftugar hreyfingar á mínútu, úr IMA frá Catapult: hraðaaukningar, hemlanir og stefnubreytingar af miðlungs og mikilli ákefð (sama talning og sprengiátök B2–3 hjá Catapult). Undir: % af leikjum leikmannanna sjálfra.",
};

/** One set, deeper: why it is the type it is, and every player — his load, running and starts and stops per minute,
 *  against his own match level, and his own type. Players who rested are listed last, never counted. */
function SetDeep({ s, names, L, T, is }: { s: StimulusRead; names: Record<string, string>; L: (b: Bi) => string; T: (en: string, isText: string) => string; is: boolean }) {
  return (
    <div className="space-y-2">
      <p className="text-[13px] leading-relaxed text-slate-800">{L(stimulusReason(s))}</p>
      <PlayerTable rows={s.perPlayer ?? []} names={names} L={L} T={T} is={is} />
      <p className="text-[11.5px] text-slate-500">{T("Per minute of the set, against each player's own matches of 45+ min in the year before; a player with fewer than 3 such matches against the squad's (“squad match”). The set's type is the mean of the players who played it.", "Á mínútu settsins, miðað við leiki hvers leikmanns með 45+ mín. árið á undan; leikmaður með færri en 3 slíka leiki miðað við hópinn („leikur hóps“). Gerð settsins er meðaltal leikmannanna sem spiluðu það.")}</p>
    </div>
  );
}

/** Players of a set or a run against their own match level, per minute. */
function PlayerTable({ rows, names, L, T, is }: { rows: StimulusPlayer[]; names: Record<string, string>; L: (b: Bi) => string; T: (en: string, isText: string) => string; is: boolean }) {
  const n = (v: number | null, d: number) => (v == null ? "—" : dec(v, d, is));
  const pct = (v: number | null) => (v == null ? "—" : `${v}%`);
  if (!rows.length) return null;
  return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[12px]">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Player", "Leikmaður")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Min", "Mín")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Load / min", "Álag / mín")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">{T("m / min", "m / mín")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium" title={T("Hard movements per minute: accelerations, braking and changes of direction, medium and high (IMA); his match level under it", "Kröftugar hreyfingar á mínútu: hraðaaukningar, hemlanir og stefnubreytingar, miðlungs og miklar (IMA); leikstig hans undir")}>{T("Hard IMA / min", "Kröftugt IMA / mín")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">{T("% of match", "% af leik")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium" title={T("High-speed running (speed bands 5 + 6), metres per minute; his match level under it", "Háhraðahlaup (hraðabönd 5 + 6), metrar á mínútu; leikstig hans undir")}>{T("HSR m / min", "Háhr. m / mín")}</th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">{T("% of match", "% af leik")}</th>
                <th scope="col" className="py-1 text-left font-medium">{T("His type", "Gerð hans")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.playerId} className={`border-b border-white/60 ${p.resting ? "text-slate-400" : "text-slate-700"}`}>
                  <td className="py-1 pr-2 font-medium">{names[p.playerId] ?? T("Player", "Leikmaður")}{p.resting ? <span className="ml-1 font-normal">· {T("rested", "hvíldi")}</span> : null}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{n(p.min, 1)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{n(p.plPerMin, 1)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{n(p.distPerMin, 0)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{n(p.imaPerMin, 1)}{p.matchImaPerMin != null ? <span className="block text-[10.5px] text-slate-400">{p.matchRef === "squad" ? T("squad match", "leikur hóps") : T("match", "leikur")} {n(p.matchImaPerMin, 1)}</span> : null}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{pct(p.imaPct)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{n(p.hsrPerMin, 1)}{p.matchHsrPerMin != null ? <span className="block text-[10.5px] text-slate-400">{p.matchRef === "squad" ? T("squad match", "leikur hóps") : T("match", "leikur")} {n(p.matchHsrPerMin, 1)}</span> : null}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{pct(p.hsrPct)}</td>
                  <td className="py-1 text-left">{p.resting ? "—" : p.type ? L(STIMULUS_LABEL[p.type]) : <span className="text-slate-400" title={T("Fewer than 3 matches of 45+ min in the year before", "Færri en 3 leikir með 45+ mín. árið á undan")}>{T("no match level", "ekkert leikstig")}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
  );
}

function pitchLine(f: SsgFormat, is: boolean): string {
  const parts: string[] = [];
  const size = pitchSizeText(f.lengthM, f.widthM, f.transferAreas);
  if (size) parts.push(size);
  if (f.areaPerPlayer != null) parts.push(`${Math.round(f.areaPerPlayer)} m² ${is ? "á leikmann" : "per player"}`);
  if (parts.length && f.pitchDoubt) parts.push(PITCH_DOUBT_LABEL[f.pitchDoubt][is ? "is" : "en"]);
  return parts.join(" · ");
}

/** The page opens on what the link asks for (?format=, ?view=), which the server does not know: drawn in the browser only. */
export default function SsgPage() {
  return useInBrowser() ? <DrillIntensityPage /> : null;
}

function DrillIntensityPage() {
  const [langRaw] = useLang();
  const is = langRaw === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);

  const [overview, setOverview] = React.useState<SsgOverview | null>(null);
  const [teamId, setTeamId] = React.useState<string | null>(null);
  const [teamName, setTeamName] = React.useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  // A link can open one game (?format=<id>).
  const [sel, setSel] = React.useState<string | null>(() => new URLSearchParams(window.location.search).get("format"));
  const [detail, setDetail] = React.useState<SsgDetail | null>(null);
  const [reload, setReload] = React.useState(0);
  const [scope, setScope] = React.useState<Scope>("guide");
  const [side, setSide] = React.useState<string>("all");
  const [perMin, setPerMin] = React.useState(true);
  const [view, setView] = React.useState<View>(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    return v === "ssg" || v === "week" || v === "season" || v === "players" || v === "pool" ? v : "compare";
  });
  const [intensity, setIntensity] = React.useState<DrillIntensity | null>(null);
  const [pid, setPid] = React.useState<PidRead | null>(null);
  const [pool, setPool] = React.useState<PoolRead | null>(null);
  /** How the team's GPS sessions are cut, sent only when there is no drill to read (Lite teams: whole sessions). */
  const [periods, setPeriods] = React.useState<PeriodShape | null>(null);
  const [weeks, setWeeks] = React.useState<{ weeks: DrillWeek[]; method: Bi; exposure: WeekExposureRead[]; citations: string[] } | null>(null);

  React.useEffect(() => {
    if (view !== "week" && view !== "season") return;
    if (weeks) return; // one read serves both the week and the season
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/ssg-history?view=weeks", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the weeks."); return; }
        setErr(null);
        setTeamId((t) => t ?? json.teamId ?? null);
        setTeamName((t) => t ?? json.teamName ?? null);
        setWeeks({ weeks: json.weeks as DrillWeek[], method: json.method as Bi, exposure: (json.exposure ?? []) as WeekExposureRead[], citations: (json.exposureCitations ?? []) as string[] });
        setPeriods((json.periods ?? null) as PeriodShape | null);
      } catch {
        if (!off) setErr("Could not read the weeks.");
      }
    })();
    return () => { off = true; };
  }, [reload, view]); // eslint-disable-line react-hooks/exhaustive-deps -- `weeks` only short-cuts a second read

  // Each view reads only its own data (the two reads are not small): the table on "Drill against drill", the games on
  // the SSG view. Both also give the team id the tie/untie buttons need.
  // "Other clubs' drills" (roadmap 2027 item 10): read when the tab opens.
  React.useEffect(() => {
    if (view !== "pool") return;
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/drill-pool", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the shared drills."); return; }
        setErr(null);
        setPool(json.pool as PoolRead);
      } catch {
        if (!off) setErr("Could not read the shared drills.");
      }
    })();
    return () => { off = true; };
  }, [reload, view]);

  // "The player in the drill" (roadmap 2027 item 8): read once, when the tab opens.
  React.useEffect(() => {
    if (view !== "players") return;
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/ssg-history?view=players", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the players."); return; }
        setErr(null);
        setTeamId((t) => t ?? json.teamId ?? null);
        setTeamName((t) => t ?? json.teamName ?? null);
        setPid(json.players as PidRead);
      } catch {
        if (!off) setErr("Could not read the players.");
      }
    })();
    return () => { off = true; };
  }, [reload, view]);

  React.useEffect(() => {
    if (view !== "compare") return;
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/ssg-history?view=intensity", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the drills."); return; }
        setErr(null);
        setTeamId((t) => t ?? json.teamId ?? null);
        setTeamName((t) => t ?? json.teamName ?? null);
        setIntensity(json.intensity as DrillIntensity);
        setPeriods((json.periods ?? null) as PeriodShape | null);
      } catch {
        if (!off) setErr("Could not read the drills.");
      }
    })();
    return () => { off = true; };
  }, [reload, view]);

  React.useEffect(() => {
    if (view !== "ssg") return;
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/ssg-history", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the small-sided games."); return; }
        setErr(null);
        setTeamId(json.teamId ?? null);
        setTeamName(json.teamName ?? null);
        setOverview(json.overview as SsgOverview);
      } catch {
        if (!off) setErr("Could not read the small-sided games.");
      }
    })();
    return () => { off = true; };
  }, [reload, view]);

  React.useEffect(() => {
    if (!sel) return;
    let off = false;
    (async () => {
      try {
        const res = await authFetch(`/api/coach/ssg-history?format=${encodeURIComponent(sel)}`, { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the game."); return; }
        setErr(null);
        setDetail(json.detail as SsgDetail);
      } catch {
        if (!off) setErr("Could not read the game.");
      }
    })();
    return () => { off = true; };
  }, [sel, reload]);

  const switchView = (v: View) => {
    setView(v);
    setSel(null);
    setDetail(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("format");
      if (v !== "compare") url.searchParams.set("view", v); else url.searchParams.delete("view");
      window.history.replaceState(null, "", url.toString());
    }
  };

  const open = (id: string | null) => {
    setSel(id);
    setDetail(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("format", id); else url.searchParams.delete("format");
      if (view !== "compare") url.searchParams.set("view", view); else url.searchParams.delete("view");
      window.history.replaceState(null, "", url.toString());
      window.scrollTo({ top: 0 });
    }
  };

  /** Tie (or, with drillId null, untie) a day's periods to a game. */
  const assign = async (date: string, norms: string[], drillId: string | null): Promise<boolean> => {
    if (!teamId) return false;
    try {
      const res = await authFetch("/api/coach/drill-periods/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ team_id: teamId, date, period_norms: norms, drill_id: drillId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) { setErr(json.error ?? "Could not save."); return false; }
      setErr(null);
      setReload((n) => n + 1);
      return true;
    } catch {
      setErr("Could not save.");
      return false;
    }
  };

  const formats = React.useMemo(() => overview?.formats ?? [], [overview]);
  const hasGuide = formats.some((f) => f.guide);
  const effScope: Scope = scope === "guide" && !hasGuide ? "all" : scope;
  const inScope = React.useMemo(
    () => formats.filter((f) => (effScope === "all" ? true : effScope === "run" ? f.runs > 0 : f.guide || f.runs > 0)),
    [formats, effScope],
  );
  const sides = React.useMemo(() => {
    const s = new Set<string>();
    for (const f of inScope) { const k = sidesOnly(f.side); if (k) s.add(k); }
    return [...s].sort((a, b) => Number(a.split("v")[0]) - Number(b.split("v")[0]) || a.localeCompare(b));
  }, [inScope]);
  const shown = React.useMemo(
    () => inScope
      .filter((f) => side === "all" || sidesOnly(f.side) === side)
      .sort((a, b) => Number(b.runs > 0) - Number(a.runs > 0) || (b.lastDate ?? "").localeCompare(a.lastDate ?? "") || a.name.localeCompare(b.name)),
    [inScope, side],
  );

  // PDF of what is on screen: one game with its runs, or the games shown (scope + sides) as a sheet.
  const pdfReady = sel ? !!detail : view === "ssg" && !!overview && shown.length > 0;
  const pdf = async () => {
    if (pdfBusy || !pdfReady) return;
    setPdfBusy(true);
    try {
      const { downloadSsgGamePdf, downloadSsgGamesPdf } = await import("@/components/coach/SsgPdf");
      const lang = is ? "IS" : "EN";
      if (sel && detail) await downloadSsgGamePdf(detail, teamName, lang);
      else if (overview) {
        const scopeLabel = `${effScope === "guide" ? T("SSG guide", "SSG-leiðarvísir") : effScope === "run" ? T("Run with GPS", "Keyrð með GPS") : T("Whole library", "Allt safnið")}${side === "all" ? "" : ` · ${side}`}`;
        await downloadSsgGamesPdf(overview, sortFormats(shown), scopeLabel, teamName, lang);
      }
    } catch {
      setErr(T("Could not make the PDF.", "Tókst ekki að búa til PDF."));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/coach/library" className="text-[12px] text-slate-500 hover:text-slate-800">← {T("Coaching Library", "Þjálfarasafn")}</Link>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-slate-900">{T("Drill intensity", "Ákefð drilla")}</h1>
          <p className="mt-1 max-w-3xl text-[13.5px] text-slate-600">
            {T("How intense each drill really is, per player per minute, from every time it has been run with GPS — so a short drill and a long one read side by side. Every run is kept, and the latest is read against the one before.",
              "Hversu ákaft hvert drill er í raun, á leikmann á mínútu, úr hverju skipti sem það hefur verið keyrt með GPS — svo stutt og langt drill lesast hlið við hlið. Hver keyrsla er geymd og sú síðasta borin saman við þá á undan.")}
          </p>
        </div>
        {pdfReady ? (
          <button type="button" onClick={pdf} disabled={pdfBusy}
            title={sel ? T("This game with every run", "Þetta spil með öllum keyrslum") : T("The games shown below, with picture, code and pitch", "Spilin sem sjást hér fyrir neðan, með mynd, kóða og velli")}
            className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1f33c0] disabled:opacity-60">
            {pdfBusy ? T("Making PDF…", "Bý til PDF…") : sel ? (view === "ssg" ? T("PDF of this game", "PDF af þessu spili") : T("PDF of this drill", "PDF af þessu drilli")) : T("PDF of the games", "PDF af spilunum")}
          </button>
        ) : null}
      </div>

      <div><div role="tablist" aria-label={T("View", "Sýn")} className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white text-[13px]">
        {([
          { k: "compare" as View, label: T("Drill against drill", "Drill á móti drilli") },
          { k: "ssg" as View, label: T("Small-sided games, run by run", "Lítil spil, keyrsla fyrir keyrslu") },
          { k: "week" as View, label: T("The week: planned against played", "Vikan: áætlað á móti spiluðu") },
          { k: "season" as View, label: T("The season: planned against played", "Tímabilið: áætlað á móti spiluðu") },
          { k: "players" as View, label: T("The player in the drill", "Leikmaðurinn í drillunni") },
          { k: "pool" as View, label: T("Other clubs' drills", "Drillur annarra félaga") },
        ]).map((o) => (
          <button key={o.k} type="button" role="tab" aria-selected={!sel && view === o.k} onClick={() => switchView(o.k)}
            className={`px-3 py-1.5 font-semibold ${!sel && view === o.k ? "bg-[#2740e6] text-white" : "text-slate-600 hover:bg-slate-50"}`}>{o.label}</button>
        ))}
      </div></div>

      {err ? <p className="text-[13px] text-[#a83e28]">{err}</p> : null}
      {!sel && view === "ssg" && !overview && !err ? <p className="text-[13px] text-slate-500">{T("Reading the small-sided games…", "Les litlu spilin…")}</p> : null}
      {!sel && view === "compare" && !intensity && !err ? <p className="text-[13px] text-slate-500">{T("Reading the drills…", "Les drillin…")}</p> : null}
      {!sel && view === "pool" && !pool && !err ? <p className="text-[13px] text-slate-500">{T("Reading the shared drills…", "Les sameiginlegu drillurnar…")}</p> : null}
      {!sel && view === "players" && !pid && !err ? <p className="text-[13px] text-slate-500">{T("Reading the players…", "Les leikmennina…")}</p> : null}
      {!sel && (view === "week" || view === "season") && !weeks && !err ? <p className="text-[13px] text-slate-500">{T("Reading the weeks…", "Les vikurnar…")}</p> : null}

      {!sel && view !== "ssg" && sessionsComeWhole(periods) ? (
        <section className={`${CARD} border-[#2740e6]/30 p-4 md:p-5`}>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#2740e6]">{T("How to get each drill's numbers", "Hvernig hvert drill fær tölur")}</p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-slate-700">{L(CUT_PERIODS_HELP)}</p>
        </section>
      ) : null}

      {sel ? (
        <>
          <button type="button" onClick={() => open(null)} className="text-[13px] font-medium text-[#2740e6] hover:underline">← {view === "ssg" ? T("All games", "Öll spil") : view === "week" ? T("The week", "Vikan") : T("All drills", "Öll drill")}</button>
          {!detail && !err ? <p className="text-[13px] text-slate-500">{T("Reading the runs…", "Les keyrslurnar…")}</p> : null}
          {detail ? <Detail d={detail} is={is} L={L} T={T} perMin={perMin} setPerMin={setPerMin} onUntie={(run) => assign(run.date, run.periods.map((p) => p.norm), null)} /> : null}
        </>
      ) : view === "compare" ? (
        intensity ? <IntensityView d={intensity} is={is} L={L} T={T} onOpen={(id) => open(id)} teamName={teamName} /> : null
      ) : view === "week" ? (
        weeks ? <WeekView weeks={weeks.weeks} method={weeks.method} exposure={weeks.exposure} citations={weeks.citations} is={is} L={L} T={T} onOpen={(id) => open(id)} teamName={teamName} /> : null
      ) : view === "pool" ? (
        pool ? <DrillPoolView d={pool} L={L} T={T} /> : null
      ) : view === "players" ? (
        pid ? <PlayerInDrillView d={pid} is={is} L={L} T={T} /> : null
      ) : view === "season" ? (
        weeks ? <SeasonView weeks={weeks.weeks} is={is} L={L} T={T} /> : null
      ) : overview ? (
        <>
          {/* (0) + (1) */}
          <section className={`${CARD} p-4 md:p-5`}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Rules compute — not AI", "Reglur reikna — ekki AI")}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(overview.verdict)}</p>
            <Facts facts={overview.facts} L={L} />
            <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(overview.confidence)}</p>
          </section>

          {overview.candidates.length ? (
            <Candidates cands={overview.candidates} formats={formats} is={is} T={T} onTie={(c, id) => assign(c.date, c.periods.map((p) => p.norm), id)} />
          ) : null}

          {/* The games */}
          <section className={`${CARD} p-4 md:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-slate-900">{T("The games", "Spilin")} <span className="font-normal text-slate-500">· {shown.length}</span></h2>
              <div role="group" aria-label={T("Which games", "Hvaða spil")} className="inline-flex overflow-hidden rounded-md border border-slate-200 text-[12px]">
                {([
                  ...(hasGuide ? [{ k: "guide" as Scope, label: T("SSG guide", "SSG-leiðarvísir") }] : []),
                  { k: "run" as Scope, label: T("Run with GPS", "Keyrð með GPS") },
                  { k: "all" as Scope, label: T("Whole library", "Allt safnið") },
                ]).map((o) => (
                  <button key={o.k} type="button" aria-pressed={effScope === o.k} onClick={() => { setScope(o.k); setSide("all"); }}
                    className={`px-2.5 py-1 font-semibold ${effScope === o.k ? "bg-[#2740e6] text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}>{o.label}</button>
                ))}
              </div>
            </div>
            {sides.length > 1 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["all", ...sides].map((s) => (
                  <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}
                    className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${side === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                    {s === "all" ? T("All", "Öll") : s}
                  </button>
                ))}
              </div>
            ) : null}
            {shown.length ? (
              <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
                {shown.map((f) => <FormatCard key={f.id} f={f} is={is} T={T} onOpen={() => open(f.id)} />)}
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-slate-500">
                {effScope === "run"
                  ? T("No game has a run yet. Tie a day's SSG periods to a game above, or name the periods in OpenField with the game's code.", "Ekkert spil er með keyrslu enn. Tengdu SSG-kafla dagsins við spil hér að ofan, eða nefndu kaflana í OpenField með kóða spilsins.")
                  : T("No games here.", "Engin spil hér.")}
              </p>
            )}
          </section>

          <ShowDetails label={{ EN: "How this is counted", IS: "Hvernig þetta er talið" }}>
            <p className="text-[13px] leading-relaxed text-slate-600">{L(overview.method)}</p>
          </ShowDetails>
        </>
      ) : null}
    </div>
  );
}


/** Lið 3: each training day's goal against what its drills played as, one week at a time. */
function WeekView({ weeks, method, exposure, citations, is, L, T, onOpen, teamName }: {
  weeks: DrillWeek[]; method: Bi; exposure: WeekExposureRead[]; citations: string[]; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string; onOpen: (id: string) => void; teamName: string | null;
}) {
  const [i, setI] = React.useState(0);
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const starts = weekStarts(weeks, exposure);
  if (!starts.length) return <p className="text-[13px] text-slate-500">{T("No drill has a run with GPS yet.", "Ekkert drill er með keyrslu með GPS enn.")}</p>;
  const start = starts[Math.min(i, starts.length - 1)];
  const w = weeks.find((x) => x.weekStart === start) ?? null;
  const e = exposure.find((x) => x.weekStart === start) ?? null;
  const dayName = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const end = new Date(Date.parse(`${start}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
  const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const typeName = (t: string | null) => (t ? L(STIMULUS_LABEL[t as keyof typeof STIMULUS_LABEL] ?? { en: t, is: t }) : "—");
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <button type="button" disabled={i >= starts.length - 1} onClick={() => setI(i + 1)} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">← {T("Earlier", "Fyrr")}</button>
        <span className="font-semibold text-slate-900">{T("Week of", "Vika")} {short(start)} – {short(end)}</span>
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">{T("Later", "Síðar")} →</button>
        <button type="button" disabled={pdfBusy}
          onClick={async () => {
            if (pdfBusy) return;
            setPdfBusy(true);
            try {
              const { downloadDrillWeekPdf } = await import("@/components/coach/SsgPdf");
              // This week, while its match is ahead: the plan and the rules' drill too (same read as the card).
              let plan: { payload: WeekPlanPayload; method: Bi } | null = null;
              if (i === 0 && e?.soFar) {
                const res = await authFetch("/api/coach/week-plan", { cache: "no-store" }).catch(() => null);
                const j = res?.ok ? await res.json().catch(() => null) : null;
                if (j?.ok && j.plan) plan = { payload: j.plan as WeekPlanPayload, method: j.method as Bi };
              }
              await downloadDrillWeekPdf({ weekStart: start, w, e, method, citations, plan }, teamName, is ? "IS" : "EN");
            } catch (e) {
              console.warn("Week PDF failed:", e);
            } finally { setPdfBusy(false); }
          }}
          className="ml-auto rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {pdfBusy ? T("Making PDF…", "Bý til PDF…") : T("PDF of this week", "PDF af þessari viku")}
        </button>
      </div>

      {e ? <ExposureStrip e={e} citations={citations} is={is} L={L} T={T} /> : null}
      {/* The rest of this week before the match + the rules' drill when it falls short (current week only). */}
      {i === 0 && e?.soFar ? <WeekPlanCard is={is} /> : null}

      {/* (0) + (1) */}
      {w ? <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("The drills against the day's plan · rules compute — not AI · shown, not judged", "Drillin á móti áætlun dagsins · reglur reikna — ekki AI · sýnt, ekki dæmt")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(w.verdict)}</p>
        <Facts facts={w.facts} L={L} />
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(w.confidence)}</p>
      </section> : <section className={`${CARD} p-4 md:p-5`}>
        <p className="text-[13.5px] text-slate-600">{T("No drill was tied to a GPS period this week, so the drills are not read against the day's plan.", "Ekkert drill var tengt GPS-kafla í vikunni, svo drillin eru ekki lesin á móti áætlun dagsins.")}</p>
      </section>}

      {(w?.days ?? []).map((d) => (
        <section key={d.date} className={`${CARD} p-4 md:p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold capitalize text-slate-900">{dayName(d.date)}</h2>
            <span className="text-[12px] text-slate-500">
              {d.mdLabel ?? ""}{d.mdLabel && d.goal ? " · " : ""}{d.goal ? L(WEEK_GOAL_LABEL[d.goal] ?? { en: d.goal, is: d.goal }) : ""}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-slate-700">{L(d.line)}</p>
          {(() => { const g = gradeDay(d); return g ? <p className="mt-1 text-[13.5px] font-medium text-slate-900">{L(g.line)}</p> : null; })()}
          <ul className="mt-2 divide-y divide-slate-100 text-[13px]">
            {d.drills.map((x, k) => (
              <li key={`${x.id}-${k}`} className="py-1.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <button type="button" onClick={() => onOpen(x.id)} className="font-medium text-[#2740e6] hover:underline">{x.code ? `${x.code} · ` : ""}{x.name}</button>
                  <span className="text-slate-600">{T("planned", "áætlað")} {typeName(x.planned)} → {T("played", "spilaðist")} {typeName(x.played)}</span>
                  {x.min != null ? <span className="text-slate-500">{Math.round(x.min)} {T("min", "mín.")}</span> : null}
                  <span className={`rounded px-1.5 py-0.5 text-[11.5px] font-semibold ${x.status === "missed" || x.status === "other_plan" ? "bg-[#2740e6]/10 text-[#2740e6]" : "bg-slate-100 text-slate-600"}`}>{L(WEEK_STATUS_TEXT[x.status])}</span>
                </div>
                {x.pitchFix ? <p className="mt-0.5 text-[12.5px] text-slate-600"><span className="font-semibold">{T("Pitch", "Völlur")}:</span> {L(x.pitchFix)}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ShowDetails label={{ EN: "How this is counted", IS: "Hvernig þetta er talið" }}>
        <p className="text-[13px] leading-relaxed text-slate-600">{L(method)}</p>
      </ShowDetails>
    </>
  );
}


function SeasonRows({ title, rows, used, L, T }: { title: string; rows: SeasonRow[]; used: PlayedAs[]; L: (b: Bi) => string; T: (en: string, isText: string) => string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-[12.5px]">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            <th className="py-1.5 pr-3 font-medium">{title}</th>
            <th className="py-1.5 pr-3 text-right font-medium">{T("Sessions", "Æfingar")}</th>
            <th className="py-1.5 pr-3 text-right font-medium">{T("As planned", "Eins og skipulagt")}</th>
            {used.map((t) => <th key={t} className="py-1.5 pr-3 text-right font-medium">{L(PLAYED_LABEL[t])}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((x) => (
            <tr key={x.key}>
              <td className="py-1.5 pr-3 text-slate-800">{L(x.label)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{x.sessions}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums font-semibold">{x.asPlanned}</td>
              {used.map((t) => <td key={t} className="py-1.5 pr-3 text-right tabular-nums text-slate-600">{x.played[t] ?? "–"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Planned against played over the season (planVsPlayed.ts): verdict → facts → tables behind "Show details". */
function SeasonView({ weeks, is, L, T }: { weeks: DrillWeek[]; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string }) {
  const r = React.useMemo(() => buildSeasonRead(weeks), [weeks]);
  const types: PlayedAs[] = ["mechanical", "mixed", "locomotive", "light", "split"];
  const used = types.filter((t) => [...r.byGoal].some((x) => (x.played[t] ?? 0) > 0));
  const dateOf = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Planned against played, each session · rules compute — not AI · shown, not judged", "Áætlað á móti spiluðu, hver æfing · reglur reikna — ekki AI · sýnt, ekki metið")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(r.verdict)}</p>
        <Facts facts={r.facts} L={L} />
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(r.confidence)}</p>
      </section>
      {r.sessions.length ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <h2 className="text-[16px] font-semibold text-slate-900">{T("Each session", "Hver æfing")} <span className="font-normal text-slate-500">· {r.sessions.length}</span></h2>
          <ul className="mt-2 divide-y divide-slate-100 text-[13px]">
            {r.sessions.slice(0, 12).map((g) => (
              <li key={g.date} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5">
                <span className="w-28 shrink-0 capitalize text-slate-500">{dateOf(g.date)}</span>
                <span className="min-w-0 flex-1 text-slate-800">{L(g.line)}</span>
                <span className={`rounded px-1.5 py-0.5 text-[11.5px] font-semibold ${g.asPlanned ? "bg-slate-100 text-slate-600" : "bg-[#2740e6]/10 text-[#2740e6]"}`}>{g.asPlanned ? T("as planned", "eins og skipulagt") : T("other type", "önnur gerð")}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <ShowDetails label={{ EN: "Show details", IS: "Sýna nánar" }}>
              <div className="space-y-4">
                <SeasonRows used={used} L={L} T={T} title={T("Planned as", "Skipulagt sem")} rows={r.byGoal} />
                <SeasonRows used={used} L={L} T={T} title={T("MD day", "MD-dagur")} rows={r.byMd} />
                <SeasonRows used={used} L={L} T={T} title={T("Month", "Mánuður")} rows={r.byMonth} />
                {r.sessions.length > 12 ? (
                  <ul className="divide-y divide-slate-100 text-[12.5px]">
                    {r.sessions.slice(12).map((g) => (
                      <li key={g.date} className="flex flex-wrap gap-x-3 py-1"><span className="w-28 shrink-0 capitalize text-slate-500">{dateOf(g.date)}</span><span className="min-w-0 flex-1 text-slate-700">{L(g.line)}</span></li>
                    ))}
                  </ul>
                ) : null}
                <p className="text-[13px] leading-relaxed text-slate-600">{L(PLAN_VS_PLAYED_METHOD)}</p>
              </div>
            </ShowDetails>
          </div>
        </section>
      ) : null}
    </>
  );
}

/** The training week against the match (weekExposure): verdict → facts → per-player table behind "Show details". */
function ExposureStrip({ e, citations, is, L, T }: { e: WeekExposureRead; citations: string[]; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string }) {
  const t = e.team, sf = e.soFar;
  const facts = sf ? sf.facts : [...t.facts, ...(t.counterfactual ? [t.counterfactual] : [])];
  const f = (x: number | null) => (x == null ? "–" : is ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
  return (
    <section className={`${CARD} p-4 md:p-5`}>
      <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{sf ? T("The training week against the match — so far", "Æfingavikan á móti leik — hingað til") : T("The training week against the match", "Æfingavikan á móti leik")} · {T("rules compute — not AI", "reglur reikna — ekki AI")}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(sf ? sf.verdict : t.verdict)}</p>
      <Facts facts={facts} L={L} />
      {e.movement === "efforts" ? <p className="mt-2 text-[12px] text-slate-500">{T("Movement here = accelerations + braking from GPS: this team's units send no IMA.", "Hreyfingar hér = hraðaaukningar + hemlanir úr GPS: tæki liðsins senda ekki IMA.")}</p> : null}
      <p className="mt-2 text-[12px] text-slate-500">{L(t.confidence)}</p>
      <div className="mt-2">
        <ShowDetails label={{ EN: "Show details", IS: "Sýna nánar" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-1.5 pr-3 font-medium">{T("Player", "Leikmaður")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium">{T("Running from training", "Hlaup af æfingum")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium" title={e.movement ? L(MOVEMENT_LABEL[e.movement]) : undefined}>{e.movement === "efforts" ? T("Accel + braking from training", "Hraðaaukn. + hemlanir af æfingum") : T("Movement from training", "Hreyfingar af æfingum")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium">{T("Running from the match", "Hlaup úr leiknum")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium">{T("Match min", "Mín. í leik")}</th>
                  <th className="py-1.5 pr-3 text-right font-medium">{T("Sessions", "Æfingar")}</th>
                  <th className="py-1.5 pr-3 font-medium">{T("Status", "Staða")}</th>
                  <th className="py-1.5 text-right font-medium">{T("High-speed m missing", "Háhraða-m sem vantar")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exposureOrder(t.players).map((p) => {
                  const s = exposureStatus(p, sf);
                  return (
                    <tr key={p.player_id}>
                      <td className="py-1.5 pr-3 text-slate-800">{e.names[p.player_id] ?? T("Not on the squad now", "Ekki í hópnum núna")}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{f(p.run.training)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{f(p.move.training)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums text-slate-500">{p.run.match == null ? "–" : `+${f(p.run.match)}`}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{p.matchMinutes ? Math.round(p.matchMinutes) : "–"}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{p.sessions}</td>
                      <td className="py-1.5 pr-3"><span className={`rounded px-1.5 py-0.5 text-[11.5px] font-semibold ${s.flag ? "bg-[#2740e6]/10 text-[#2740e6]" : "bg-slate-100 text-slate-600"}`}>{L(s.text)}</span></td>
                      <td className="py-1.5 text-right tabular-nums">{!sf && p.missingHsrM != null ? p.missingHsrM : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12px] text-slate-500">{T("In matches of the player's own match level: 1.0 = as much as he does in 90 minutes of a match.", "Í leikjum á við leikmanninn sjálfan: 1,0 = jafn mikið og hann gerir á 90 mínútum í leik.")}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{L(EXPOSURE_METHOD)}</p>
          {e.movement === "efforts" ? <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{L(EFFORTS_METHOD)}</p> : null}
          {citations.length ? <p className="mt-1 text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {citations.join("; ")}</p> : null}
        </ShowDetails>
      </div>
    </section>
  );
}

function Facts({ facts, L }: { facts: Bi[]; L: (b: Bi) => string }) {
  if (!facts.length) return null;
  return (
    <ul className="mt-2 space-y-1.5 text-[13.5px] text-slate-700">
      {facts.map((f, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden />
          <span>{L(f)}</span>
        </li>
      ))}
    </ul>
  );
}

const SHORT: Record<IntensityMetric, { en: string; is: string; full: { en: string; is: string } }> = {
  pl: { en: "Load", is: "Álag", full: { en: "Player Load per minute", is: "Player Load á mínútu" } },
  dist: { en: "Distance m", is: "Vegal. m", full: { en: "Distance per minute (m)", is: "Vegalengd á mínútu (m)" } },
  hsr: { en: "High-speed m", is: "Háhraði m", full: { en: "High-speed running per minute (m, speed bands 5 + 6)", is: "Háhraðahlaup á mínútu (m, hraðabönd 5 + 6)" } },
  sprint: { en: "Sprint m", is: "Sprettir m", full: { en: "Sprint distance per minute (m, speed band 6)", is: "Sprettvegalengd á mínútu (m, hraðaband 6)" } },
  accel: { en: "Accel.", is: "Hraðaaukn.", full: { en: "Accelerations per minute", is: "Hraðaaukningar á mínútu" } },
  decel: { en: "Braking", is: "Hemlanir", full: { en: "Braking per minute", is: "Hemlanir á mínútu" } },
  cod: { en: "Turns", is: "Stefnubr.", full: { en: "Changes of direction per minute", is: "Stefnubreytingar á mínútu" } },
  expl: { en: "Explosive", is: "Sprengiátök", full: { en: "Explosive efforts per minute", is: "Sprengiátök á mínútu" } },
  plPerM: { en: "Load per m", is: "Álag á metra", full: { en: "Player Load per metre: high = much turning and braking for the ground covered", is: "Player Load á metra: hátt = mikið um snúninga og hemlanir miðað við vegalengd" } },
};
const KIND_LABEL: Record<IntensityKind, { en: string; is: string }> = {
  ssg: { en: "Small-sided games", is: "Lítil spil" },
  possession: { en: "Possession", is: "Boltahald" },
  running: { en: "Running", is: "Hlaup" },
  other: { en: "Other", is: "Annað" },
  warmup: { en: "Warm-ups", is: "Upphitun" },
};
type KindFilter = "all" | IntensityKind;

/** Drill against drill: every drill with GPS runs, per player per minute, sortable by any variable. */
function IntensityView({ d, is, L, T, onOpen, teamName }: {
  d: DrillIntensity; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string; onOpen: (id: string) => void; teamName: string | null;
}) {
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const lang = is ? "is" : "en";
  const [sortBy, setSortBy] = React.useState<IntensityMetric | "peak" | "ima">(() => (d.drills.some((x) => x.measured?.imaPerMin != null) ? "ima" : "pl"));
  const [kind, setKind] = React.useState<KindFilter>("all");
  const kinds = React.useMemo(() => (["ssg", "possession", "running", "other", "warmup"] as IntensityKind[]).filter((k) => d.drills.some((x) => x.kind === k)), [d]);
  const hasPeak = d.drills.some((x) => x.peakAvg?.pl != null);
  const hasType = d.drills.some((x) => x.measured != null);
  const hasIma = d.drills.some((x) => x.measured?.imaPerMin != null);
  // Catapult's explosive efforts (bands 2–3) are the same count as the hard movements: never the same number twice.
  const cols = INTENSITY_METRICS.filter((k) => !(hasIma && k === "expl") && d.drills.some((x) => x.avg[k] != null));
  const sortVal = (x: IntensityDrill) => (sortBy === "peak" ? x.peakAvg?.pl ?? null : sortBy === "ima" ? x.measured?.imaPerMin ?? null : x.avg[sortBy]);
  const rows = React.useMemo(() => {
    const xs = d.drills.filter((x) => (kind === "all" ? x.kind !== "warmup" : x.kind === kind));
    const sv = (x: IntensityDrill) => (sortBy === "peak" ? x.peakAvg?.pl ?? null : sortBy === "ima" ? x.measured?.imaPerMin ?? null : x.avg[sortBy]);
    return xs.sort((a, b) => (sv(b) ?? -Infinity) - (sv(a) ?? -Infinity) || a.name.localeCompare(b.name));
  }, [d, kind, sortBy]);
  const imaGps = React.useMemo(() => drillsImaGps(d.drills), [d]);
  const max = Math.max(0, ...rows.map((x) => sortVal(x) ?? 0));
  const val = (x: IntensityDrill, k: IntensityMetric) => (x.avg[k] == null ? "—" : dec(x.avg[k] as number, INTENSITY_DIGITS[k], is));

  return (
    <>
      {/* (0) + (1) */}
      <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Rules compute — not AI · shown, not judged", "Reglur reikna — ekki AI · sýnt, ekki dæmt")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
        <Facts facts={d.facts} L={L} />
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
      </section>

      {imaGps ? <ImaGpsDrills d={imaGps} is={is} onOpen={onOpen} /> : null}

      {d.drills.length ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-slate-900">{T("Drill against drill", "Drill á móti drilli")} <span className="font-normal text-slate-500">· {rows.length}</span></h2>
            {rows.length ? (
              <button type="button" disabled={pdfBusy}
                onClick={async () => {
                  if (pdfBusy) return;
                  setPdfBusy(true);
                  try {
                    const { downloadDrillIntensityPdf } = await import("@/components/coach/SsgPdf");
                    const scope = kind === "all" ? T("All drills", "Öll drill") : L(KIND_LABEL[kind]);
                    const sortLabel = sortBy === "peak" ? T("match peak", "toppi í leik") : sortBy === "ima" ? T("hard movements (IMA)", "kröftugum hreyfingum (IMA)") : L(SHORT[sortBy].full).toLowerCase();
                    await downloadDrillIntensityPdf(d, rows, scope, sortLabel, teamName, is ? "IS" : "EN");
                  } catch (e) {
                    console.warn("Drill intensity PDF failed:", e);
                  } finally { setPdfBusy(false); }
                }}
                className="order-last inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:order-none">
                {pdfBusy ? T("Making PDF…", "Bý til PDF…") : T("PDF of this table", "PDF af töflunni")}
              </button>
            ) : null}
            {kinds.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {(["all", ...kinds] as KindFilter[]).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
                    className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${kind === k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                    {k === "all" ? T("All drills", "Öll drill") : L(KIND_LABEL[k])}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] text-slate-500">
            {T(`Per player per minute (load per metre: per metre), the mean of the drill's runs. Click a column to sort, a drill to see it run by run. Fewer than ${STEADY_RUNS} runs: read with care.`,
              `Á leikmann á mínútu (álag á metra: á metra), meðaltal keyrslna drillsins. Smelltu á dálk til að raða, á drill til að sjá það keyrslu fyrir keyrslu. Færri en ${STEADY_RUNS} keyrslur: lestu varlega.`)}
          </p>
          {rows.length ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[1060px] text-[13px]">
                <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                  <tr>
                    <th scope="col" className="px-2 py-2 text-left font-medium">{T("Drill", "Drill")}</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">{T("Runs", "Keyrslur")}</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium" title={T("Minutes per player in a run (median)", "Mínútur á leikmann í keyrslu (miðgildi)")}>{T("Min", "Mín")}</th>
                    {hasType ? (
                      <th scope="col" className="px-2 py-2 text-left font-medium" title={T("What it played as — mechanical, mixed or locomotive — against the players' own match level per minute; and against what it was planned for.", "Hvernig það spilaðist — vélrænt, blandað eða hlaupaálag — miðað við leikstig leikmannanna sjálfra á mínútu; og miðað við það sem var áætlað.")}>{T("Type", "Gerð")}</th>
                    ) : null}
                    {hasIma ? (
                      <th scope="col" aria-sort={sortBy === "ima" ? "descending" : "none"} className="px-1 py-1 text-right font-medium">
                        <button type="button" onClick={() => setSortBy("ima")} title={L(IMA_FULL)}
                          className={`rounded px-1.5 py-1 ${sortBy === "ima" ? "bg-[#2740e6]/10 font-semibold text-[#2740e6]" : "hover:bg-slate-100"}`}>
                          {T("Hard IMA", "Kröftugt IMA")}{sortBy === "ima" ? " ↓" : ""}
                        </button>
                      </th>
                    ) : null}
                    {hasPeak ? (
                      <th scope="col" aria-sort={sortBy === "peak" ? "descending" : "none"} className="px-1 py-1 text-right font-medium">
                        <button type="button" onClick={() => setSortBy("peak")}
                          title={T("Load per minute as a % of each player's own hardest minutes of the same length in a match (distance per minute under it). 100% = as hard as his match peak.", "Álag á mínútu sem % af erfiðustu mínútum hvers leikmanns í leik, jafnlöngum (vegalengd á mínútu undir). 100% = jafn erfitt og toppurinn hans í leik.")}
                          className={`rounded px-1.5 py-1 ${sortBy === "peak" ? "bg-[#2740e6]/10 font-semibold text-[#2740e6]" : "hover:bg-slate-100"}`}>
                          {T("Match peak", "Toppur í leik")}{sortBy === "peak" ? " ↓" : ""}
                        </button>
                      </th>
                    ) : null}
                    {cols.map((k) => (
                      <th key={k} scope="col" aria-sort={sortBy === k ? "descending" : "none"} className="px-1 py-1 text-right font-medium">
                        <button type="button" title={L(SHORT[k].full)} onClick={() => setSortBy(k)}
                          className={`rounded px-1.5 py-1 ${sortBy === k ? "bg-[#2740e6]/10 font-semibold text-[#2740e6]" : "hover:bg-slate-100"}`}>
                          {L(SHORT[k])}{sortBy === k ? " ↓" : ""}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((x) => {
                    const thin = x.runs.length < STEADY_RUNS;
                    const v = sortVal(x);
                    return (
                      <tr key={x.id} onClick={() => onOpen(x.id)} className={`cursor-pointer hover:bg-slate-50 ${thin ? "text-slate-500" : "text-slate-800"}`}>
                        <td className="px-2 py-2">
                          <button type="button" title={x.name} onClick={(e) => { e.stopPropagation(); onOpen(x.id); }} className="text-left font-medium text-slate-900 hover:text-[#2740e6] hover:underline">
                            {x.code ? <span className="mr-1.5 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white">{x.code}</span> : null}
                            {shortDrillName(x.name)}
                          </button>
                          <span className="block text-[11.5px] text-slate-500">
                            {L(KIND_LABEL[x.kind])}
                            {x.lengthM != null && x.widthM != null ? ` · ${pitchSizeText(x.lengthM, x.widthM, x.transferAreas)}` : ""}
                            {x.players != null ? ` · ${x.players} ${T("players", "leikm.")}` : ""}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                          {x.runs.length}
                          <span className="block text-[11px] text-slate-500">{T("last", "síðast")} {ssgDay(x.lastDate, lang)}</span>
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{x.minPerRun == null ? "—" : dec(x.minPerRun, 1, is)}</td>
                        {hasType ? <td className="px-2 py-2 text-left" title={x.stimulusRead ? L(x.stimulusRead.text) : undefined}><TypeCell s={x.measured} L={L} T={T} planned={x.planned?.type ?? null} hit={x.hitRate} /></td> : null}
                        {hasIma ? (
                          <td className={`px-2 py-2 text-right tabular-nums ${sortBy === "ima" ? "font-semibold text-slate-900" : ""}`}>
                            <ImaCell s={x.measured} is={is} T={T} />
                            {sortBy === "ima" && v != null && max > 0 ? (
                              <span className="mt-1 block h-1 rounded-full bg-slate-100" aria-hidden>
                                <span className="block h-1 rounded-full bg-[#2740e6]" style={{ width: `${Math.max(4, Math.round((v / max) * 100))}%` }} />
                              </span>
                            ) : null}
                          </td>
                        ) : null}
                        {hasPeak ? (
                          <td className={`px-2 py-2 text-right tabular-nums ${sortBy === "peak" ? "font-semibold text-slate-900" : ""}`}>
                            {x.peakAvg?.pl == null ? "—" : `${x.peakAvg.pl}%`}
                            {x.peakAvg?.dist != null ? <span className="block text-[10.5px] font-normal text-slate-500">{x.peakAvg.dist}% {T("dist.", "vegal.")}</span> : null}
                            {sortBy === "peak" && v != null && max > 0 ? (
                              <span className="mt-1 block h-1 rounded-full bg-slate-100" aria-hidden>
                                <span className="block h-1 rounded-full bg-[#2740e6]" style={{ width: `${Math.max(4, Math.round((v / max) * 100))}%` }} />
                              </span>
                            ) : null}
                          </td>
                        ) : null}
                        {cols.map((k) => (
                          <td key={k} className={`px-2 py-2 text-right tabular-nums ${sortBy === k ? "font-semibold text-slate-900" : ""}`}>
                            {val(x, k)}
                            {k === "pl" && x.plRange ? <span className="block text-[10.5px] font-normal text-slate-500">{dec(x.plRange.lo, 1, is)}–{dec(x.plRange.hi, 1, is)}</span> : null}
                            {sortBy === k && v != null && max > 0 ? (
                              <span className="mt-1 block h-1 rounded-full bg-slate-100" aria-hidden>
                                <span className="block h-1 rounded-full bg-[#2740e6]" style={{ width: `${Math.max(4, Math.round((v / max) * 100))}%` }} />
                              </span>
                            ) : null}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="mt-3 text-[13px] text-slate-500">{T("No drills here.", "Engin drill hér.")}</p>}
          <p className="mt-2 text-[12px] text-slate-500">
            {T(`Grey rows have fewer than ${STEADY_RUNS} runs. The small range under load is the lowest and the highest run.`, `Gráar línur eru með færri en ${STEADY_RUNS} keyrslur. Bilið undir álagi er lægsta og hæsta keyrslan.`)}
            {hasIma ? T(" Hard IMA: accelerations, braking and changes of direction of medium and high intensity per minute (Catapult's inertial sensor), with the % of the players' own matches under it.", " Kröftugt IMA: hraðaaukningar, hemlanir og stefnubreytingar af miðlungs og mikilli ákefð á mínútu (hreyfinemi Catapult), með % af leikjum leikmannanna sjálfra undir.") : null}
            {hasPeak ? T(" Match peak: load (and distance) per minute as a % of each player's own hardest minutes of the same length in his matches of 45+ min — 100% = as hard as his match peak.", " Toppur í leik: álag (og vegalengd) á mínútu sem % af erfiðustu mínútum hvers leikmanns, jafnlöngum, í leikjum hans með 45+ mín. — 100% = jafn erfitt og toppurinn hans í leik.") : null}
            {hasType ? T(` Type: hard movements (IMA) and high-speed running (HSR) per minute as a % of the players' own match level, weighed the same — locomotive from ${LOCO_HSR_PCT}% HSR with IMA under ${IMA_HIGH_PCT}%, mixed when both are high or HSR is ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%, mechanical with ${IMA_HIGH_PCT}%+ IMA and HSR under ${MIXED_HSR_PCT}%.`, ` Gerð: kröftugar hreyfingar (IMA) og háhraðahlaup á mínútu sem % af leikstigi leikmannanna sjálfra, vega jafnt — hlaupaálag frá ${LOCO_HSR_PCT}% háhraðahlaupi með IMA undir ${IMA_HIGH_PCT}%, blandað þegar hvort tveggja er mikið eða háhraðahlaup ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%, vélrænt með ${IMA_HIGH_PCT}%+ IMA og háhraðahlaup undir ${MIXED_HSR_PCT}%.`) : null}
          </p>
        </section>
      ) : null}

      <ShowDetails label={{ EN: "How this is counted", IS: "Hvernig þetta er talið" }}>
        <p className="text-[13px] leading-relaxed text-slate-600">{L(d.method)}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{L(STIMULUS_METHOD)}</p>
        {imaGps ? <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{L(IMA_GPS_METHOD)}</p> : null}
      </ShowDetails>
    </>
  );
}

function FormatCard({ f, is, T, onOpen }: { f: SsgFormatSummary; is: boolean; T: (en: string, isText: string) => string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen}
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-[#2740e6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2740e6]">
      {f.diagramUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- static SVG diagrams from /public or the drill library
        <img src={f.diagramUrl} alt="" loading="lazy" className="aspect-[105/68] w-full bg-slate-50 object-contain" />
      ) : (
        <div className="flex aspect-[105/68] w-full items-center justify-center bg-slate-50 text-[12px] text-slate-400">{T("No picture", "Engin mynd")}</div>
      )}
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[13.5px] font-semibold leading-snug text-slate-900">
          {f.code ? <span className="mr-1.5 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white">{f.code}</span> : null}
          {f.name}
        </p>
        <p className="text-[12px] text-slate-500">{pitchLine(f, is)}</p>
        <p className={`mt-auto pt-1 text-[12px] font-medium ${f.runs ? "text-slate-800" : "text-slate-400"}`}>
          {f.runs
            ? T(`Run ${f.runs}× · last ${ssgDay(f.lastDate as string, "en")}`, `Keyrt ${f.runs}× · síðast ${ssgDay(f.lastDate as string, "is")}`)
            : T("Not run with GPS yet", "Ekki keyrt með GPS enn")}
        </p>
      </div>
    </button>
  );
}

/** SSG periods of the last days that are not tied to a game: pick the game, and the load is kept as a run. */
function Candidates({ cands, formats, is, T, onTie }: {
  cands: SsgCandidate[]; formats: SsgFormatSummary[]; is: boolean; T: (en: string, isText: string) => string;
  onTie: (c: SsgCandidate, drillId: string) => Promise<boolean>;
}) {
  const [pick, setPick] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const list = all ? cands : cands.slice(0, 6);
  const optLabel = (f: SsgFormat) => `${f.code ? `${f.code} · ` : ""}${f.name}${f.lengthM != null && f.widthM != null ? ` · ${Math.round(f.lengthM)}×${Math.round(f.widthM)} m` : ""}`;
  return (
    <section className={`${CARD} p-4 md:p-5`}>
      <h2 className="text-[16px] font-semibold text-slate-900">{T("Waiting for a game", "Bíða eftir spili")} <span className="font-normal text-slate-500">· {cands.length}</span></h2>
      <p className="mt-1 text-[13px] text-slate-600">
        {T("These periods say SSG but are not tied to a game in the library. Pick the game that was run (the pitch size decides which) and the load is kept as a run.",
          "Þessir kaflar segja SSG en eru ekki tengdir spili í safninu. Veldu spilið sem var keyrt (vallarstærðin ræður hvaða) og álagið geymist sem keyrsla.")}
      </p>
      <ul className="mt-3 divide-y divide-slate-100">
        {list.map((c) => {
          const { same, near, rest } = rankFormatsFor(c.side, formats);
          const value = pick[c.key] ?? c.suggestedId ?? "";
          return (
            <li key={c.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <div className="min-w-[190px] flex-1">
                <p className="text-[13.5px] font-semibold text-slate-900">{ssgDay(c.date, is ? "is" : "en")} · {c.base}</p>
                <p className="text-[12px] text-slate-500">
                  {c.periods.length} {T(c.periods.length === 1 ? "set" : "sets", "sett")}
                  {c.minutes != null ? ` · ${dec(c.minutes, 1, is)} ${T("min", "mín")}` : ""} · {c.players} {T("players", "leikmenn")}
                  {c.suggestedId && c.suggestedFrom && value === c.suggestedId ? ` · ${T(`same game as ${ssgDay(c.suggestedFrom, "en")}`, `sama spil og ${ssgDay(c.suggestedFrom, "is")}`)}` : ""}
                </p>
              </div>
              <label className="min-w-[220px] flex-[2]">
                <span className="sr-only">{T("Game", "Spil")}</span>
                <select value={value} onChange={(e) => setPick((p) => ({ ...p, [c.key]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] text-slate-800">
                  <option value="">{T("Pick the game…", "Veldu spilið…")}</option>
                  {same.length ? <optgroup label={T(`Same format (${c.side})`, `Sama snið (${c.side})`)}>{same.map((f) => <option key={f.id} value={f.id}>{optLabel(f)}</option>)}</optgroup> : null}
                  {near.length ? <optgroup label={T("Same sides", "Sömu lið")}>{near.map((f) => <option key={f.id} value={f.id}>{optLabel(f)}</option>)}</optgroup> : null}
                  {rest.length ? <optgroup label={T("Other games", "Önnur spil")}>{rest.map((f) => <option key={f.id} value={f.id}>{optLabel(f)}</option>)}</optgroup> : null}
                </select>
              </label>
              <button type="button" disabled={!value || busy != null}
                onClick={async () => { setBusy(c.key); await onTie(c, value); setBusy(null); }}
                className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1f33c0] disabled:opacity-50">
                {busy === c.key ? T("Saving…", "Vista…") : T("Tie to game", "Tengja við spil")}
              </button>
            </li>
          );
        })}
      </ul>
      {cands.length > 6 ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[12.5px] font-medium text-[#2740e6] hover:underline">
          {all ? T("Show fewer", "Sýna færri") : T(`Show all ${cands.length}`, `Sýna öll ${cands.length}`)}
        </button>
      ) : null}
    </section>
  );
}

function Detail({ d, is, L, T, perMin, setPerMin, onUntie }: {
  d: SsgDetail; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string;
  perMin: boolean; setPerMin: (v: boolean) => void; onUntie: (run: SsgRun) => Promise<boolean>;
}) {
  const f = d.format;
  const lang = is ? "is" : "en";
  const [confirm, setConfirm] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const showHr = d.runs.some((r) => r.hr?.avg != null);
  const cols = COLS.filter((k) => d.runs.some((r) => r.m[k] != null));

  const cell = (m: Metrics, pm: Record<PerMinMetric, number | null>, k: MetricKey) => {
    if (perMin && isPm(k)) { const v = pm[k]; return v == null ? "—" : dec(v, PER_MIN_DIGITS[k], is); }
    const v = m[k];
    return v == null ? "—" : Math.round(v).toLocaleString("en-US");
  };
  const head = (k: MetricKey) => (perMin && isPm(k) ? `${(is ? METRIC_LABEL[k].is : METRIC_LABEL[k].en).replace(/ \(m\)$/, "")} ${T("/ min", "/ mín")}` : is ? METRIC_LABEL[k].is : METRIC_LABEL[k].en);
  const delta = (p: number | null | undefined) => (p == null ? null : `${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(Math.round(p))}%`);
  const chips = [f.format, pitchLine(f, is), f.players != null ? `${f.players} ${T("outfield players", "útileikmenn")}` : null, f.reps].filter((x): x is string => !!x);

  const showPeak = d.runs.some((r) => r.peak?.pl != null);
  const showType = d.runs.some((r) => r.stimulus != null);
  const showIma = d.runs.some((r) => r.stimulus?.imaPerMin != null);
  // In the run table the hard movements stand for the explosive efforts per minute (the same count).
  const runCols = cols.filter((k) => !(showIma && perMin && k === "expl"));
  const setTypes = d.runs.some((r) => r.setStimulus && Object.keys(r.setStimulus).length);
  const [openSet, setOpenSet] = React.useState<string | null>(null);
  return (
    <>
      <section className={`${CARD} grid gap-4 p-4 md:grid-cols-[minmax(0,340px)_1fr] md:p-5`}>
        {f.diagramUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- static SVG diagrams from /public or the drill library
          <img src={f.diagramUrl} alt={T(`Pitch for ${f.name}`, `Völlur fyrir ${f.name}`)} className="w-full self-start rounded-lg bg-slate-50 object-contain" />
        ) : null}
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-display)] text-[20px] font-semibold leading-snug text-slate-900">
            {f.code ? <span className="mr-2 rounded bg-slate-900 px-1.5 py-0.5 align-middle font-mono text-[12px] text-white">{f.code}</span> : null}
            {f.name}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((c) => <span key={c} className="rounded-full bg-slate-100 px-2.5 py-1 text-[12px] text-slate-700">{c}</span>)}
          </div>
          {d.description ? (
            <>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{f.guide ? T("From the library — what the study measured", "Úr safninu — það sem rannsóknin mældi") : T("From the library", "Úr safninu")}</p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{d.description}</p>
            </>
          ) : null}
        </div>
      </section>

      {/* (0) + (1) */}
      <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Rules compute — not AI · shown, not judged", "Reglur reikna — ekki AI · sýnt, ekki dæmt")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
        {d.stimulusRead ? (
          <div className="mt-3 rounded-xl bg-[#f4f6ff] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2740e6]">
              {T("Did it give what was planned?", "Gaf það það sem var áætlað?")}
              {d.measured?.runs ? <span className="ml-1.5 font-normal normal-case tracking-normal text-slate-500">· {d.measured.runs === 1 ? T("1 run", "1 keyrsla") : T(`mean of ${d.measured.runs} runs`, `meðaltal ${d.measured.runs} keyrslna`)}</span> : null}
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-800">{L(d.stimulusRead.text)}</p>
            {d.hitRate && d.measured && d.measured.runs > 1 ? (
              <p className="mt-1 text-[14px] leading-relaxed text-slate-800">
                <span className="font-semibold">{T("Run by run", "Keyrsla fyrir keyrslu")}:</span> {L(d.hitRate.text)}
              </p>
            ) : null}
            {d.pitchFix ? (
              <p className="mt-1 text-[14px] leading-relaxed text-slate-800">
                <span className="font-semibold">{T("Pitch", "Völlur")}:</span> {L(d.pitchFix)}
              </p>
            ) : null}
            {d.measured && (d.measured.squadRef || d.measured.missing) ? (
              <p className="mt-1 text-[12px] text-slate-500">
                {T(`${d.measured.players} players read`, `${d.measured.players} leikmenn lesnir`)}
                {d.measured.squadRef ? T(`; ${d.measured.squadRef} with fewer than 3 matches of 45+ min against the squad's match level`, `; ${d.measured.squadRef} með færri en 3 leiki með 45+ mín. miðað við leikstig hópsins`) : ""}
                {d.measured.missing ? T(`; ${d.measured.missing} with no match level left out`, `; ${d.measured.missing} án leikstigs ekki með`) : ""}.
              </p>
            ) : null}
          </div>
        ) : null}
        <Facts facts={d.facts} L={L} />
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
      </section>

      <DrillWhyCard runs={d.runs} is={is} names={d.playerNames ?? {}} renderPlayers={(rows) => <PlayerTable rows={rows} names={d.playerNames ?? {}} L={L} T={T} is={is} />} />

      {d.runs.length ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-slate-900">{T("Every run", "Hver keyrsla")} <span className="font-normal text-slate-500">· {d.runs.length}</span></h2>
            <div role="group" aria-label={T("Totals or per minute", "Samtals eða á mínútu")} className="inline-flex overflow-hidden rounded-md border border-slate-200 text-[12px]">
              {[{ pm: true, label: T("Per minute", "Á mínútu") }, { pm: false, label: T("Totals", "Samtals") }].map((o) => (
                <button key={String(o.pm)} type="button" aria-pressed={perMin === o.pm} onClick={() => setPerMin(o.pm)}
                  className={`px-2.5 py-1 font-semibold ${perMin === o.pm ? "bg-[#2740e6] text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}>{o.label}</button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-[12px] text-slate-500">
            {perMin
              ? T("Per player, per minute — fair across runs of different length. The small number is the change against the run before.", "Á leikmann, á mínútu — sanngjarnt milli mislangra keyrslna. Litla talan er breytingin frá keyrslunni á undan.")
              : T("Per player, the sets added up.", "Á leikmann, settin lögð saman.")}
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th scope="col" className="px-2 py-2 text-left font-medium">{T("Date", "Dagur")}</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">{T("Sets", "Sett")}</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">{T("Min", "Mín")}</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">{T("Players", "Leikm.")}</th>
                  {showType ? <th scope="col" className="px-2 py-2 text-left font-medium">{T("Type", "Gerð")}</th> : null}
                  {showIma ? <th scope="col" className="px-2 py-2 text-right font-medium" title={L(IMA_FULL)}>{T("Hard IMA / min", "Kröftugt IMA / mín")}</th> : null}
                  {showPeak ? <th scope="col" className="px-2 py-2 text-right font-medium" title={T("Load per minute as a % of each player's own hardest minutes of the same length in a match (distance per minute under it), median of his 45+ min matches in the year before. 100% = as hard as his match peak.", "Álag á mínútu sem % af erfiðustu mínútum hvers leikmanns í leik, jafnlöngum (vegalengd á mínútu undir), miðgildi leikja hans með 45+ mín. árið á undan. 100% = jafn erfitt og toppurinn hans í leik.")}>{T("Match peak", "Toppur í leik")}</th> : null}
                  {runCols.map((k) => <th key={k} scope="col" className="px-2 py-2 text-right font-medium">{head(k)}</th>)}
                  <th scope="col" className="px-2 py-2 text-right font-medium">{T("Top speed (km/h)", "Hámarkshraði (km/klst)")}</th>
                  {showHr ? <th scope="col" className="px-2 py-2 text-right font-medium" title={T("Average heart rate of the players with a belt, beats per minute", "Meðalpúls þeirra sem voru með belti, slög á mínútu")}>{T("Avg HR", "Meðalpúls")}</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.runs.map((r, i) => (
                  <tr key={r.date} className={i === 0 ? "font-semibold text-slate-900" : "text-slate-700"}>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {ssgDay(r.date, lang)} {r.date.slice(0, 4)}
                      {i === 0 ? <span className="ml-1.5 rounded-full bg-[#2740e6]/10 px-1.5 py-0.5 text-[10.5px] font-medium text-[#2740e6]">{T("latest", "síðast")}</span> : null}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{r.sets}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{r.m.min == null ? "—" : dec(r.m.min, 1, is)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{r.players}</td>
                    {showType ? <td className="px-2 py-2 text-left font-normal"><TypeCell s={r.stimulus} L={L} T={T} planned={d.planned?.type ?? null} /></td> : null}
                    {showIma ? <td className="px-2 py-2 text-right tabular-nums"><ImaCell s={r.stimulus} is={is} T={T} /></td> : null}
                    {showPeak ? (
                      <td className="px-2 py-2 text-right tabular-nums" title={r.peak ? L(peakText(r.peak)) : undefined}>
                        {r.peak?.pl == null ? "—" : `${r.peak.pl}%`}
                        {r.peak?.dist != null ? <span className="block text-[10.5px] font-normal text-slate-500">{r.peak.dist}% {T("dist.", "vegal.")}</span> : null}
                      </td>
                    ) : null}
                    {runCols.map((k) => {
                      const dl = perMin && isPm(k) ? delta(r.vsPrev[k]) : null;
                      return (
                        <td key={k} className="px-2 py-2 text-right tabular-nums">
                          {cell(r.m, r.pm, k)}
                          {dl ? <span className="block text-[10.5px] font-normal text-slate-500">{dl}</span> : null}
                        </td>
                      );
                    })}
                    <td className="px-2 py-2 text-right tabular-nums">{r.m.maxV == null ? "—" : dec(r.m.maxV, 1, is)}</td>
                    {showHr ? <td className="px-2 py-2 text-right tabular-nums">{r.hr?.avg ?? "—"}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {d.runs.length ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <h2 className="text-[16px] font-semibold text-slate-900">{T("Every set", "Hvert sett")} <span className="font-normal text-slate-500">· {d.runs.reduce((n, r) => n + r.setRows.length, 0)} {T("sets in", "sett í")} {d.runs.length} {d.runs.length === 1 ? T("run", "keyrslu") : T("runs", "keyrslum")}</span></h2>
          <p className="mt-1 text-[12px] text-slate-500">
            {T("Each set is the mean of the players who played it. Players far below the group in a set (the other half of a rotation, a sub waiting) rest in it and are counted apart.", "Hvert sett er meðaltal leikmannanna sem spiluðu það. Leikmenn langt undir hópnum í setti (hinn helmingur skiptingar, varamaður sem bíður) hvíla í því og eru taldir sér.")}
            {setTypes ? T(" Click a set to see why it is mechanical, mixed or locomotive, player by player. A short set is marked: a few metres of high-speed running move it a lot.", " Smelltu á sett til að sjá hvers vegna það er vélrænt, blandað eða hlaupaálag, leikmann fyrir leikmann. Stutt sett er merkt: nokkrir metrar af háhraðahlaupi hreyfa það mikið.") : null}
          </p>
          <div className="mt-2 space-y-2">
            {d.runs.map((r, ri) => (
              <details key={r.date} open={ri === 0} className="rounded-xl border border-slate-200 px-3 py-2">
                <summary className="cursor-pointer text-[13.5px] font-semibold text-slate-900">
                  {ssgDay(r.date, lang)} {r.date.slice(0, 4)} · {r.setRows.length} {r.setRows.length === 1 ? T("set", "sett") : T("sets", "sett")}
                  {r.stimulus?.type ? <span className="ml-2 font-normal text-slate-600">· {L(STIMULUS_LABEL[r.stimulus.type])}</span> : null}
                  {r.setChangePct != null && Math.abs(r.setChangePct) >= RUN_CHANGE_PCT
                    ? <span className="ml-2 font-normal text-slate-500">· {T(`last set ${delta(r.setChangePct)} against the first (load per minute)`, `síðasta sett ${delta(r.setChangePct)} miðað við það fyrsta (álag á mínútu)`)}</span> : null}
                </summary>
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-[12px]">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Set", "Sett")}</th>
                        <th scope="col" className="py-1 pr-2 text-right font-medium" title={T("Played the set · rested in it", "Spiluðu settið · hvíldu í því")}>{T("Played · rested", "Spiluðu · hvíldu")}</th>
                        <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Min", "Mín")}</th>
                        {setTypes ? <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Type", "Gerð")}</th> : null}
                        {cols.map((k) => <th key={k} scope="col" className="py-1 pr-2 text-right font-medium">{head(k)}</th>)}
                        <th scope="col" className="py-1 text-right font-medium">{T("Top speed", "Hámarkshr.")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.setRows.map((st, i) => {
                        const ss = r.setStimulus?.[st.norm];
                        const key = `${r.date}|${st.norm}`;
                        const open = openSet === key;
                        const span = 4 + cols.length + (setTypes ? 1 : 0);
                        return (
                        <React.Fragment key={st.norm ?? i}>
                        <tr onClick={ss ? () => setOpenSet(open ? null : key) : undefined}
                          className={`border-b border-slate-50 text-slate-700 ${ss ? "cursor-pointer hover:bg-slate-50" : ""} ${open ? "bg-[#f4f6ff]" : ""}`}>
                          <td className="py-1 pr-2">
                            {ss ? (
                              <button type="button" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpenSet(open ? null : key); }} className="font-medium text-[#2740e6] hover:underline">
                                {open ? "▾" : "▸"} {st.boutNo ?? i + 1}
                              </button>
                            ) : (st.boutNo ?? i + 1)}
                          </td>
                          <td className="py-1 pr-2 text-right tabular-nums">{st.players}{st.resting ? <span className="text-slate-400"> · {st.resting}</span> : null}</td>
                          <td className="py-1 pr-2 text-right tabular-nums">{st.m.min == null ? "—" : dec(st.m.min, 1, is)}</td>
                          {setTypes ? <td className="py-1 pr-2 text-left"><TypeCell s={r.setStimulus?.[st.norm]} L={L} T={T} /></td> : null}
                          {cols.map((k) => <td key={k} className="py-1 pr-2 text-right tabular-nums">{cell(st.m, st.pm, k)}</td>)}
                          <td className="py-1 text-right tabular-nums">{st.m.maxV == null ? "—" : dec(st.m.maxV, 1, is)}</td>
                        </tr>
                        {open && ss ? (
                          <tr className="bg-[#f4f6ff]">
                            <td colSpan={span} className="px-2 pb-3 pt-1">
                              <SetDeep s={ss} names={d.playerNames ?? {}} L={L} T={T} is={is} />
                            </td>
                          </tr>
                        ) : null}
                        </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      <ShowDetails>
        <div className="space-y-5">
          {d.compare && d.compare.players.length ? (
            <div>
              <h3 className="text-[13.5px] font-semibold text-slate-900">
                {T("Players in both runs", "Leikmenn í báðum keyrslum")} · {ssgDay(d.compare.last, lang)} {T("against", "á móti")} {ssgDay(d.compare.prev, lang)}
              </h3>
              <p className="text-[12px] text-slate-500">{T("Outfield players only. Load and distance per minute; biggest change first. Shown, not judged.", "Aðeins útileikmenn. Álag og vegalengd á mínútu; mesta breyting fyrst. Sýnt, ekki dæmt.")}</p>
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[620px] text-[12px]">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Player", "Leikmaður")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Min", "Mín")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Load / min", "Álag / mín")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("before", "áður")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("change", "breyting")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Distance / min", "Vegalengd / mín")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("before", "áður")}</th>
                      <th scope="col" className="py-1 text-right font-medium">{T("change", "breyting")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.compare.players.map((p) => (
                      <tr key={p.playerId} className="border-b border-slate-50 text-slate-700">
                        <td className="py-1 pr-2 font-medium text-slate-900">{p.name}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{p.last.min == null ? "—" : dec(p.last.min, 1, is)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{p.last.plPerMin == null ? "—" : dec(p.last.plPerMin, 1, is)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums text-slate-500">{p.prev.plPerMin == null ? "—" : dec(p.prev.plPerMin, 1, is)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{delta(p.plPct) ?? "—"}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{p.last.distPerMin ?? "—"}</td>
                        <td className="py-1 pr-2 text-right tabular-nums text-slate-500">{p.prev.distPerMin ?? "—"}</td>
                        <td className="py-1 text-right tabular-nums">{delta(p.distPct) ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {d.runs.length ? (
            <div>
              <h3 className="text-[13.5px] font-semibold text-slate-900">{T("Where each run came from", "Hvaðan hver keyrsla kom")}</h3>
              <ul className="mt-1 space-y-1 text-[12.5px] text-slate-600">
                {d.runs.map((r) => (
                  <li key={r.date} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-slate-800">{ssgDay(r.date, lang)} {r.date.slice(0, 4)}</span>
                    <span>· {r.periods.map((p) => p.name).join(", ")}</span>
                    <span className="text-slate-400">· {r.how === "manual" ? T("tied by hand", "tengt handvirkt") : r.how === "code" ? T("tied by code", "tengt með kóða") : r.how === "name" ? T("tied by name", "tengt með heiti") : r.how === "order" ? T("tied by order (a guess)", "tengt eftir röð (ágiskun)") : ""}</span>
                    {confirm === r.date ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-slate-700">{T("Remove this run from the game?", "Taka þessa keyrslu af spilinu?")}</span>
                        <button type="button" disabled={busy} onClick={async () => { setBusy(true); await onUntie(r); setBusy(false); setConfirm(null); }}
                          className="rounded border border-[#a83e28] px-2 py-0.5 text-[12px] font-medium text-[#a83e28] hover:bg-[#a83e28]/5 disabled:opacity-50">{T("Yes, remove", "Já, taka af")}</button>
                        <button type="button" onClick={() => setConfirm(null)} className="text-[12px] text-slate-500 hover:underline">{T("Cancel", "Hætta við")}</button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setConfirm(r.date)} className="text-[12px] text-slate-500 underline hover:text-slate-800">{T("Not this game", "Ekki þetta spil")}</button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[12px] text-slate-500">{T("Removing a run only unties its periods; the measured load stays and can be tied to another game.", "Þegar keyrsla er tekin af losna aðeins kaflarnir; mælda álagið helst og má tengja við annað spil.")}</p>
            </div>
          ) : null}

          <div>
            <h3 className="text-[13.5px] font-semibold text-slate-900">{T("How this is counted", "Hvernig þetta er talið")}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{L(d.method)}</p>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{L(STIMULUS_METHOD)}</p>
          </div>
        </div>
      </ShowDetails>
    </>
  );
}
