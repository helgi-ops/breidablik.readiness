"use client";

/**
 * "System suggestions" tab on /coach/goal-requests (2026-12-07): the 8-week goal the jump and pull tests suggest for
 * each player, explained in full, with the plan preview and "start" for the coach.
 *
 * Layered read: (0) the team in one sentence → (1) the players grouped by suggested goal, each row with its key number
 * → a row opens the player's why (what decided it, what the player sees, the numbers against the team) → (2) behind
 * toggles: what the goal trains with citations, the tests and confidence, and the plan itself (GoalPlanSendPanel, the
 * same send as Speed & power). The suggestion is the rule's (suggestGoalFromDsi); all words come from suggestionText.
 * Rules, not AI. Nothing is sent until the coach presses send. Training emphasis, never the readiness colour.
 */

import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { authFetch } from "@/lib/client/authFetch";
import GoalPlanSendPanel from "@/components/trainer/GoalPlanSendPanel";
import { JumpStrategyBlock, useTestProfile, type TestProfileData } from "@/components/coach/TestProfileViews";
import type { DsiOverview } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import { dsiFmt } from "@/lib/micropulse/strengthProgramming/dsiText";
import {
  suggestionDetail, suggestionGroups, suggestionMethod, suggestionRows, suggestionVerdict, testDate,
  type OpenGoalWire, type SuggestionRow, type SuggestionWire,
} from "@/lib/micropulse/goalPlan/suggestionText";
import { QUALITY_LABEL } from "@/lib/micropulse/goalPlan/common";
import { DEFAULT_LEVEL, type TrainingLevel } from "@/lib/micropulse/goalPlan/levels";
import type { GoalPlanStatus } from "@/lib/micropulse/goalPlan/requests";
import { OPEN_GOAL_QUALITIES, type GoalQuality } from "@/lib/micropulse/goalPlan/types";

type Data = {
  today: string;
  overview: DsiOverview;
  suggestions: Record<string, SuggestionWire>;
  openGoals: Record<string, OpenGoalWire>;
  levels: Partial<Record<GoalQuality, TrainingLevel>>;
};

const API = "/api/coach/goal-plans/suggestions";
const CARD = "rounded-2xl bg-white shadow-card";
const EYEBROW = "font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500";
const TOGGLE = "cursor-pointer text-[13px] font-medium text-[#2740e6]";

export default function GoalSuggestionsPanel({ isEN }: { isEN: boolean }) {
  const lang = isEN ? "EN" : "IS";
  const T = (en: string, is: string) => (isEN ? en : is);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await authFetch(API, { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!alive) return;
        if (res.status === 402) { setErr(T("Goal plans are part of the Pro plan.", "Markmiðsáætlanir eru hluti af Pro.")); return; }
        if (!res.ok) { setErr(String(j.error ?? res.status)); return; }
        setErr(null);
        setData(j as unknown as Data);
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Failed");
      }
    })();
    return () => { alive = false; };
    // T only switches the wording of an error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  // How each player jumps (test profile, 2026-12-18): one read for the whole tab, shown inside the player's why.
  const { data: profile } = useTestProfile(null);
  const rows = useMemo(() => (data ? suggestionRows(data.overview, data.suggestions, data.openGoals) : []), [data]);
  const groups = useMemo(() => suggestionGroups(rows, lang), [rows, lang]);

  if (err) return <p className="text-[13px] text-[#a83e28]">{err}</p>;
  if (!data) return <p className="text-[13px] text-slate-500">{T("Reading the tests…", "Les prófin…")}</p>;

  const o = data.overview;
  const verdict = suggestionVerdict(rows, lang);
  const { dm } = dsiFmt(lang, data.today);

  return (
    <div className="space-y-4">
      {/* (0) The team in one sentence, with where it comes from. */}
      <div className={`${CARD} space-y-2 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={EYEBROW}>{T("Rules suggest — not AI", "Reglur stinga upp á — ekki AI")}</p>
          <p className="text-[12px] text-slate-500">
            {T(`From the jump and strength tests · ${o.squadN} of ${o.players.length} tested`, `Úr stökk- og styrkprófum · ${o.squadN} af ${o.players.length} prófaðir`)}
            {o.latestImtpDate ? T(` · latest strength test ${dm(o.latestImtpDate)}`, ` · nýjasta styrkpróf ${dm(o.latestImtpDate)}`) : ""}
          </p>
        </div>
        <p className="font-display text-[18px] font-bold leading-snug text-slate-900">{verdict.headline}</p>
        <p className="text-[13.5px] text-slate-600">{verdict.scope}</p>
        <a href="/coach/dsi" className="inline-block text-[13px] font-medium text-[#2740e6] underline">
          {T("The same tests on the Jump vs strength page", "Sömu próf á síðunni Stökk vs styrkur")}
        </a>
      </div>

      {/* (1) Players by suggested goal; a row opens the why. */}
      {groups.map((g) => (
        <section key={g.key} className={`${CARD} p-4 md:p-5`}>
          <div className="mb-2 space-y-0.5">
            <h2 className="font-display text-[17px] font-bold text-slate-900">{g.title} <span className="text-slate-400">({g.rows.length})</span></h2>
            <p className="text-[13px] text-slate-600">{g.what}</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {g.rows.map((r) => {
              const on = open === r.player.playerId;
              return (
                <li key={r.player.playerId}>
                  <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : r.player.playerId)}
                    className="flex min-h-12 w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                    <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${on ? "rotate-180" : ""}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-slate-900">{r.player.name}</span>
                      {r.player.position ? <span className="block text-[12px] text-slate-500">{r.player.position}</span> : null}
                      {r.suggestion?.borderline || r.openGoal ? (
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          {r.suggestion?.borderline ? <span className="rounded-full border border-slate-300 px-2 py-0.5 text-[11.5px] text-slate-600">{T("borderline", "tæpt")}</span> : null}
                          {r.openGoal ? <span className="rounded-full bg-[#2740e6]/10 px-2 py-0.5 text-[11.5px] font-medium text-[#2740e6]">{T("open goal", "opið markmið")}: {isEN ? QUALITY_LABEL[r.openGoal.quality].en : QUALITY_LABEL[r.openGoal.quality].is}</span> : null}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0"><KeyNumber r={r} lang={lang} today={data.today} /></span>
                  </button>
                  {on ? <PlayerWhy r={r} data={data} profile={profile} isEN={isEN} onSent={() => setReload((n) => n + 1)} /> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {/* (2) The method behind every row. */}
      <details className={`${CARD} p-4 md:p-5`}>
        <summary className={TOGGLE}>{T("How the system picks a goal", "Hvernig kerfið velur markmið")}</summary>
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed text-slate-700">
          {suggestionMethod(o, lang).map((line, i) => <p key={i}>{line}</p>)}
          <p className="text-[12px] text-slate-500">{T("Evidence", "Heimildir")}: {o.evidence}</p>
        </div>
      </details>
    </div>
  );
}

/** The number that decided the row: DSI, or pull per kg when the pull alone decided, or the missing test's date. */
function KeyNumber({ r, lang, today }: { r: SuggestionRow; lang: "EN" | "IS"; today: string }) {
  const { n2, n1 } = dsiFmt(lang);
  const p = r.player;
  const txt = r.suggestion?.basis === "imtp" && p.imtpRelNkg != null ? `${n1(p.imtpRelNkg)} N/kg`
    : p.ratio != null && r.group !== "missing" ? `DSI ${n2(p.ratio)}`
    : p.imtpTestDate || p.cmjTestDate ? testDate([p.cmjTestDate, p.imtpTestDate].filter(Boolean).sort()[0] ?? null, today, lang)
    : "–";
  return <span className="inline-block min-w-[72px] whitespace-nowrap text-right text-[13px] font-semibold tabular-nums text-slate-700">{txt}</span>;
}

function PlayerWhy({ r, data, profile, isEN, onSent }: { r: SuggestionRow; data: Data; profile: TestProfileData | null; isEN: boolean; onSent: () => void }) {
  const lang = isEN ? "EN" : "IS";
  const T = (en: string, is: string) => (isEN ? en : is);
  const d = suggestionDetail(r, data.overview, lang);
  const [quality, setQuality] = useState<GoalQuality>(r.openGoal?.quality ?? r.suggestion?.goal ?? "explosive");
  const [showPlan, setShowPlan] = useState(false);
  const level = data.levels[quality] ?? DEFAULT_LEVEL;
  const notSuggested = !!r.suggestion && quality !== r.suggestion.goal;

  return (
    <div className="mb-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-[13.5px] text-slate-700">
      <p className="text-[15px] font-semibold text-slate-900">{d.headline}</p>
      {d.decidedBy ? <p>{d.decidedBy}</p> : null}
      {d.playerSees ? (
        <blockquote className="border-l-2 border-[#2740e6]/40 pl-3 text-slate-800">
          <span className="block text-[11.5px] font-medium uppercase tracking-wide text-slate-500">{T("What the player sees on My goal", "Það sem leikmaðurinn sér undir Markmiðið mitt")}</span>
          “{d.playerSees}”
        </blockquote>
      ) : null}
      {d.facts.length ? (
        <ul className="list-disc space-y-1 pl-5">
          {d.facts.map((f, i) => <li key={i}>{f}</li>)}
        </ul>
      ) : null}
      {d.borderline ? <p className="rounded-lg bg-white px-3 py-2 text-slate-700 ring-1 ring-slate-200">{d.borderline}</p> : null}
      {d.nextStep ? <p className="font-medium text-slate-800">{T("Next step", "Næsta skref")}: {d.nextStep}</p> : null}
      {(() => {
        // How he jumps, with a soft note when it and the goal picked here point different ways. The coach decides.
        const tp = profile?.rows.find((x) => x.playerId === r.player.playerId);
        return tp?.strategy ? <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200"><JumpStrategyBlock row={tp} quality={quality} isEN={isEN} compact /></div> : null;
      })()}
      {d.teamSession ? <p className="text-[13px] text-slate-600">{d.teamSession}</p> : null}

      {d.why ? (
        <details>
          <summary className={TOGGLE}>{T("What this goal trains — and the research", "Hvað markmiðið þjálfar — og rannsóknirnar")}</summary>
          <div className="mt-2 space-y-2">
            <p><span className="font-semibold text-slate-900">{d.why.title}.</span> {d.why.matters.text} <span className="text-slate-500">{d.why.matters.refs}</span></p>
            <p className="font-semibold text-slate-900">{d.why.improvesTitle}:</p>
            <ul className="list-disc space-y-1 pl-5">
              {d.why.improves.map((w, i) => <li key={i}>{w.text} <span className="text-slate-500">{w.refs}</span></li>)}
            </ul>
            {d.why.limit ? <p className="text-slate-600"><span className="font-semibold">{T("What the research does not show", "Það sem rannsóknir sýna ekki")}:</span> {d.why.limit.text} <span className="text-slate-500">{d.why.limit.refs}</span></p> : null}
            <p className="text-[12px] text-slate-500">{T("From the studies behind MicroPulse's plans. Fixed text, not AI.", "Úr rannsóknunum sem áætlanir MicroPulse byggja á. Fastur texti, ekki gervigreind.")}</p>
          </div>
        </details>
      ) : null}

      {d.tests.length ? (
        <details>
          <summary className={TOGGLE}>{T("The tests and how sure this is", "Prófin og hversu viss þetta er")}</summary>
          <div className="mt-2 space-y-1 text-[13px]">
            {d.tests.map((t, i) => <p key={i}>{t}</p>)}
            {d.confidence ? <p className="font-medium text-slate-800">{d.confidence}</p> : null}
            {d.source ? <p className="text-[12px] text-slate-500">{T("Source", "Heimild")}: {d.source}</p> : null}
          </div>
        </details>
      ) : null}

      {d.openGoal ? <p className="text-[13px] text-slate-600">{d.openGoal}</p> : null}

      <div className="border-t border-slate-200 pt-3">
        {!showPlan ? (
          <button type="button" onClick={() => setShowPlan(true)}
            className="min-h-11 rounded-[10px] border border-slate-300 bg-white px-4 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
            {r.openGoal ? T("Open the goal", "Opna markmiðið") : T("See the plan and start it", "Sjá planið og byrja það")}
          </button>
        ) : (
          <div className="space-y-3">
            {!r.openGoal ? (
              <label className="block text-[13px] text-slate-700">
                <span className="font-semibold">{T("Goal", "Markmið")}</span>
                <select value={quality} onChange={(e) => setQuality(e.target.value as GoalQuality)}
                  className="mt-1 block min-h-11 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]">
                  {OPEN_GOAL_QUALITIES.map((q) => (
                    <option key={q} value={q}>{isEN ? QUALITY_LABEL[q].en : QUALITY_LABEL[q].is}{r.suggestion?.goal === q ? T(" (system's suggestion)", " (tillaga kerfisins)") : ""}</option>
                  ))}
                </select>
                {notSuggested ? <span className="mt-1 block text-[12px] text-slate-500">{T("Not the system's suggestion — your call; the plan is still built from the player's own data.", "Ekki tillaga kerfisins — þín ákvörðun; planið er samt byggt á gögnum leikmannsins.")}</span> : null}
              </label>
            ) : null}
            <GoalPlanSendPanel
              key={`${r.player.playerId}-${quality}`}
              player={{ id: r.player.playerId, name: r.player.name, openGoal: r.openGoal ? { id: r.openGoal.id, quality: r.openGoal.quality, status: r.openGoal.status as GoalPlanStatus } : null }}
              quality={quality}
              level={level}
              lang={lang}
              onSent={onSent}
            />
          </div>
        )}
      </div>
    </div>
  );
}
