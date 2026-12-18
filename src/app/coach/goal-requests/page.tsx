"use client";

export const dynamic = "force-dynamic";

/**
 * /coach/goal-requests — players' goal requests (lota 2): "I want to improve my top speed / acceleration / braking /
 * vertical jump". The coach reviews the plan the rules built from the player's own data, can choose another start
 * the safety rules allow (with a logged reason), sets the start date, and approves or declines. Approved plans can be
 * stopped with a reason. Every step is in the plan's history (audit trail).
 *
 * The plan is an add-on on its own card: it never changes the readiness colour or Today's session. From its start
 * date the player sees each day's session on Today (lota 3). It pauses itself when the player is marked injured /
 * in rehab / returning to training, and the coach restarts it here (at the paused week, or week 1 after a long
 * break). Nothing is sent (no push).
 *
 * Player choices on (lota 3, 2026-11-17; team switch or one-player test in the panel at the bottom): a player's goal
 * starts the next Monday without approval, tagged "Player's choice"; the coach sees it here and can stop it.
 *
 * Lota 4: progress and outcome for a running, paused, finished or stopped plan — sessions the player ticked, the
 * test results (the coach enters them; jump height also comes from VALD), the change against the plan's "clear
 * change" mark, GPS as context only, and a PDF of the whole plan.
 *
 * Lota 7: if MicroPulse suggested another quality when the player asked (a clear weakness in their position while
 * the pick was not), the review shows that suggestion and whether the player switched or kept their pick, as stored
 * when the request was sent.
 *
 * System suggestions (2026-12-07, tab ?tab=suggestions): the 8-week goal the jump and pull tests suggest for every
 * player, explained in full (GoalSuggestionsPanel), with the plan preview and the coach's start.
 *
 * Test vs pitch (roadmap 2027 item 7, ?tab=pitch): each player's jump and pull tests beside his GPS peaks, as a place
 * in the squad (TestVsPitchPanel). Shown only.
 */

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useLang } from "@/lib/lang";
import { getSupabaseClient } from "@/lib/supabaseClient";
import PagePurpose from "@/components/coach/PagePurpose";
import PlayerExercisePicksPanel from "@/components/coach/PlayerExercisePicksPanel";
import { GoalOutcomesPanel } from "@/components/coach/TestProfileViews";
import ClubEvidencePanel from "@/components/coach/ClubEvidencePanel";
import GoalSuggestionsPanel from "@/components/coach/GoalSuggestionsPanel";
import TestVsPitchPanel from "@/components/coach/TestVsPitchPanel";
import { GoalPlanView } from "@/components/coach/GoalPlanPreviewCard";
import type { Bi, GoalPlan, GoalQuality } from "@/lib/micropulse/goalPlan/types";
import {
  AUTO_STARTED_TAG,
  GOAL_LIST_GROUPS,
  goalListGroup,
  eventLabel,
  REASON_MIN,
  STATUS_LABEL,
  nextMonday,
  type GoalPlanEventRow,
  type GoalPlanRow,
  type GoalPlanStatus,
} from "@/lib/micropulse/goalPlan/requests";
import { MEASURE_DEF, PHASE_LABEL, QUALITY_MEASURES, type GoalMeasure, type GoalProgress, type ResultPhase } from "@/lib/micropulse/goalPlan/outcome";
import { TEST_NEED_LABEL, retestWhen, type GoalTestNeed } from "@/lib/micropulse/goalPlan/testsDue";
import { coachPriorityText, isPrioritySnapshot } from "@/lib/micropulse/goalPlan/priority";
import type { GoalSeasonRead } from "@/lib/micropulse/goalPlan/seasonPause";
import { DEFAULT_LEVEL, LEVEL_BASIS, LEVEL_LABEL, LEVEL_WHO, LEVEL_YOUTH_NOTE, type TrainingLevel } from "@/lib/micropulse/goalPlan/levels";

const QUALITY: Record<GoalQuality, Bi> = {
  top_speed: { en: "Top speed", is: "Hámarkshraði" },
  acceleration: { en: "Acceleration", is: "Hröðun" },
  braking: { en: "Braking", is: "Bremsun" },
  jump: { en: "Vertical jump", is: "Lóðrétt stökk" },
  max_strength: { en: "Maximal strength", is: "Hámarksstyrkur" },
  explosive: { en: "Explosive power", is: "Sprengikraftur" },
  strength_power: { en: "Strength + power", is: "Styrkur + sprengikraftur" },
};

const STATUS_STYLE: Record<GoalPlanStatus, string> = {
  requested: "bg-[#de9328]/15 text-[#8a5a12]",
  approved: "bg-[#1c7a4a]/10 text-[#1c7a4a]",
  paused: "bg-slate-200 text-slate-700",
  declined: "bg-slate-100 text-slate-500",
  cancelled: "bg-slate-100 text-slate-500",
  completed: "bg-slate-100 text-slate-500",
};

type ListItem = Omit<GoalPlanRow, "proposal" | "plan" | "engine_version" | "content_version"> & {
  player_name: string | null;
  /** Lota 6: the start test or retest still to enter (server rule, testsDue.ts). */
  testDue?: { need: GoalTestNeed; daysToEnd: number } | null;
};
type Review = {
  row: GoalPlanRow;
  playerName: string | null;
  plan: GoalPlan;
  ruleStart: string | null;
  starts: { key: string; label: Bi; rule: boolean }[];
  /** Lota 5: levels offered for the chosen start (empty under 18), and the team's saved level and swaps. */
  levels?: TrainingLevel[];
  teamPref?: { level: TrainingLevel; swaps: Record<string, string> };
  events: GoalPlanEventRow[];
  weekView: { week: number; sessions: { slot: string; focus: Bi; date: string | null; md: string | null }[]; weekKnown: boolean } | null;
  resumeDefault: number | null;
  progress: GoalProgress | null;
};

async function authed(path: string, init?: RequestInit) {
  const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
  const res = await fetch(path, { ...init, cache: "no-store", headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${tok}`, "Content-Type": "application/json" } });
  const j = await res.json().catch(() => ({}));
  return { res, j: j as Record<string, unknown> };
}

// The look from the Claude Design draft (2026-12-06): mono section labels, 44 px controls, design-token colours.
const EYEBROW = "font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500";
const BTN_PRIMARY = "min-h-11 rounded-[10px] bg-[#2740e6] px-5 text-[14px] font-semibold text-white hover:bg-[#1f34c4] disabled:opacity-50";
const BTN_SECONDARY = "min-h-11 rounded-[10px] border border-slate-300 bg-white px-4 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const BTN_DANGER = "min-h-11 rounded-[10px] border border-[#a83e28]/35 bg-white px-4 text-[14px] font-medium text-[#a83e28] hover:bg-[#a83e28]/5 disabled:opacity-50";
const BTN_GHOST = "min-h-11 rounded-[10px] px-4 text-[14px] text-slate-600 hover:bg-slate-100";
const FIELD = "mt-1 block min-h-11 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]";
const TEXTAREA = "mt-1 block w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-[14px]";
const SUMMARY = "cursor-pointer text-[13px] font-medium text-[#2740e6]";
const CARD = "rounded-2xl bg-white shadow-card";
const STATUS_DOT: Record<GoalPlanStatus, string> = {
  requested: "bg-[#de9328]", approved: "bg-[#2740e6]", paused: "bg-slate-400",
  declined: "bg-slate-300", cancelled: "bg-slate-300", completed: "bg-[#1c7a4a]",
};
const initials = (name: string | null) =>
  (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

const fmtDate = (iso: string | null, isEN: boolean) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString(isEN ? "en-GB" : "is-IS", { day: "numeric", month: "short" }) : "";

type Tab = "requests" | "choices" | "suggestions" | "outcomes" | "pitch" | "evidence";

export default function GoalRequestsPage() {
  // useSearchParams (the ?tab= deep link) needs a Suspense boundary, as on the Strength hub.
  return (
    <React.Suspense fallback={null}>
      <GoalRequestsBody />
    </React.Suspense>
  );
}

function GoalRequestsBody() {
  const [lang] = useLang();
  const isEN = lang !== "IS";
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);

  const [items, setItems] = React.useState<ListItem[] | null>(null);
  const [season, setSeason] = React.useState<GoalSeasonRead | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [sel, setSel] = React.useState<string | null>(null);
  const [reload, setReload] = React.useState(0);
  // Tabs (2026-12-06): the requests and plans, and the players' choices table; System suggestions added 2026-12-07.
  // Kept in the URL (?tab=choices / ?tab=suggestions).
  const params = useSearchParams();
  const [picked, setPicked] = React.useState<Tab | null>(null);
  const fromUrl = params.get("tab");
  const tab: Tab = picked ?? (fromUrl === "choices" || fromUrl === "suggestions" || fromUrl === "outcomes" || fromUrl === "pitch" || fromUrl === "evidence" ? fromUrl : "requests");
  // One column (2026-12-06, the coach's call): the list, or one player's review with a way back. Kept in the URL (?id=).
  const openRequest = (id: string | null) => {
    setSel(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("id", id); else url.searchParams.delete("id");
    window.history.replaceState(null, "", url.toString());
    window.scrollTo({ top: 0 });
  };
  const pickTab = (t: Tab) => {
    setPicked(t);
    const url = new URL(window.location.href);
    if (t !== "requests") url.searchParams.set("tab", t); else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url.toString());
  };

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const { res, j } = await authed("/api/coach/goal-plans/requests");
      if (!alive) return;
      if (res.status === 402) { setErr(T("Goal plans are part of the Pro plan.", "Markmiðsáætlanir eru hluti af Pro.")); return; }
      if (!res.ok) { setErr(String(j.error ?? res.status)); return; }
      const list = (j.items ?? []) as ListItem[];
      setItems(list);
      setSeason((j.season ?? null) as GoalSeasonRead | null);
      const fromUrl = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null;
      setSel((cur) => cur ?? (fromUrl && list.some((i) => i.id === fromUrl) ? fromUrl : null));
    })();
    return () => { alive = false; };
    // T only switches the wording of an error; reloading on a language change is not needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  const waiting = items?.filter((i) => i.status === "requested").length ?? 0;
  const testsDue = items?.filter((i) => i.testDue).length ?? 0;
  // Player choices on: goals that started without approval and are still open (the coach can stop them).
  const autoOpen = items?.filter((i) => i.auto_started && (i.status === "approved" || i.status === "paused")).length ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        <p className={EYEBROW}>{T("Strength · 8-week goals", "Styrkur · 8 vikna markmið")}</p>
        <h1 className="font-display text-[28px] font-extrabold tracking-tight text-slate-900 md:text-[32px]">{T("Player goal requests", "Markmiðsbeiðnir leikmanna")}</h1>
        <p className="text-[15px] font-medium text-slate-900 md:text-[16px]">
          {err ? null : items == null ? T("Loading…", "Sæki…") : waiting
            ? T(`${waiting} waiting for your answer.`, `${waiting} bíða svars.`)
            : T("Nothing waiting for an answer.", "Ekkert bíður svars.")}
          {!err && testsDue ? (
            <span className="ml-1 text-[#8a5a12]">
              {T(` ${testsDue} test${testsDue === 1 ? "" : "s"} to enter.`, ` ${testsDue} próf að skrá.`)}
            </span>
          ) : null}
        </p>
        {!err && autoOpen ? (
          <p className="text-[13px] text-slate-600">
            <span>
              {T(`${autoOpen} started by the player's choice (no approval needed; you can stop it).`, `${autoOpen} fóru af stað að vali leikmanns (án samþykkis; þú getur stöðvað).`)}
            </span>
          </p>
        ) : null}
      </div>
      {!err && season ? <SeasonNote season={season} isEN={isEN} /> : null}
      </div>
      <PagePurpose
        en="answer players who asked to improve one quality: the rules build an 8-week add-on plan from the player's own data, and you approve it, choose another start (with a reason) or decline it. When player choices are on (below), the plan starts the next Monday without approval and you see it here and can stop it. It never changes the readiness colour or Today's session."
        is="svara leikmönnum sem báðu um að bæta einn þátt: reglurnar búa til 8 vikna viðbót út frá gögnum leikmannsins og þú samþykkir, velur annað upphaf (með ástæðu) eða hafnar. Þegar val leikmanna er á (hér fyrir neðan) byrjar áætlunin næsta mánudag án samþykkis; þú sérð hana hér og getur stöðvað hana. Breytir aldrei readiness-litnum eða æfingu dagsins."
      />
      {err ? <p className="text-[13px] text-[#a83e28]">{err}</p> : null}

      <div className="flex flex-wrap gap-1 border-b border-slate-200" role="tablist" aria-label={T("Goal requests tabs", "Flipar markmiðsbeiðna")}>
        {([
          ["requests", T("Requests and plans", "Beiðnir og áætlanir")],
          ["choices", T("Players' choices", "Val leikmanna")],
          ["suggestions", T("System suggestions", "Tillögur kerfisins")],
          ["outcomes", T("Goal outcomes", "Niðurstöður markmiða")],
          ["pitch", T("Test vs pitch", "Próf á móti velli")],
          ["evidence", T("Our evidence", "Okkar sönnunargögn")],
        ] as const).map(([key, label]) => {
          const on = tab === key;
          return (
            <button key={key} type="button" role="tab" aria-selected={on} onClick={() => pickTab(key)}
              className={`-mb-px min-h-11 border-b-2 px-3.5 text-[14px] font-semibold transition-colors ${on ? "border-[#2740e6] text-[#2740e6]" : "border-transparent text-slate-500 hover:text-slate-900"}`}>
              {label}
              {key === "requests" && waiting ? <span className="ml-1.5 rounded-full bg-[#de9328] px-2 py-0.5 text-[12px] font-semibold text-white">{waiting}</span> : null}
            </button>
          );
        })}
      </div>

      {tab === "requests" ? (
        <>
          {items && items.length === 0 ? (
            <p className={`${CARD} p-5 text-[14px] text-slate-600`}>
              {T("No requests yet. Players ask from Today → See more → My goal.", "Engar beiðnir enn. Leikmenn biðja um í Today → Skoða meira → Markmiðið mitt.")}
            </p>
          ) : null}

          {items && items.length > 0 ? (
            sel ? (
              <div className="space-y-3">
                <button type="button" onClick={() => openRequest(null)} className="min-h-11 rounded-[10px] px-2 text-[14px] font-medium text-[#2740e6] hover:bg-[#2740e6]/5">
                  ← {T("All requests and plans", "Allar beiðnir og áætlanir")}
                </button>
                <ReviewPanel key={`${sel}-${reload}`} id={sel} isEN={isEN} season={season}
                  testDue={items.find((i) => i.id === sel)?.testDue ?? null}
                  onChanged={() => setReload((n) => n + 1)} />
              </div>
            ) : (
              // Grouped by status (2026-12-06): waiting → running → on hold → closed (folded).
              <div className="space-y-5">
                {GOAL_LIST_GROUPS.map((g) => {
                  const list = items.filter((i) => goalListGroup(i.status) === g.key);
                  if (!list.length) return null;
                  const rows = (
                    <ul className={`mt-1.5 divide-y divide-slate-100 overflow-hidden ${CARD}`}>
                      {list.map((i) => (
                        <li key={i.id}>
                          <button type="button" onClick={() => openRequest(i.id)}
                            className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50">
                            <span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-full ${STATUS_DOT[i.status]}`} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] font-semibold text-slate-900">{i.player_name ?? T("Player", "Leikmaður")}</span>
                              <span className="mt-0.5 block text-[12.5px] text-slate-500">
                                {L(QUALITY[i.quality])} · {fmtDate(i.requested_at, isEN)}
                                {g.key === "closed" ? <> · {L(STATUS_LABEL[i.status])}</> : null}
                              </span>
                            </span>
                            <span className="flex flex-none flex-col items-end gap-1">
                              {i.testDue ? (
                                <span className="whitespace-nowrap rounded-full bg-[#de9328]/15 px-2 py-0.5 text-[11px] font-semibold text-[#8a5a12]">
                                  {L(TEST_NEED_LABEL[i.testDue.need])}{i.testDue.need === "retest" ? ` · ${L(retestWhen(i.testDue.daysToEnd))}` : ""}
                                </span>
                              ) : null}
                              {i.auto_started ? <span className="whitespace-nowrap rounded-full bg-[#2740e6]/10 px-2 py-0.5 text-[11px] font-semibold text-[#2740e6]">{L(AUTO_STARTED_TAG)}</span> : null}
                            </span>
                            <span aria-hidden="true" className="flex-none text-[18px] text-slate-400">›</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  );
                  const head = (
                    <span className="flex items-center justify-between px-1">
                      <span className={EYEBROW}>{L(g.label)}</span>
                      <span className="font-display text-[13px] font-bold text-slate-500">{list.length}</span>
                    </span>
                  );
                  return g.key === "closed" ? (
                    <details key={g.key}>
                      <summary className="cursor-pointer">{head}</summary>
                      {rows}
                    </details>
                  ) : (
                    <div key={g.key}>{head}{rows}</div>
                  );
                })}
              </div>
            )
          ) : null}
        </>
      ) : tab === "suggestions" ? (
        <GoalSuggestionsPanel isEN={isEN} />
      ) : tab === "outcomes" ? (
        <GoalOutcomesPanel isEN={isEN} />
      ) : tab === "pitch" ? (
        <TestVsPitchPanel isEN={isEN} />
      ) : tab === "evidence" ? (
        <ClubEvidencePanel isEN={isEN} />
      ) : (
        <PlayerExercisePicksPanel isEN={isEN} />
      )}
    </div>
  );
}

/** GOAL_PLAN_PAUSED_IN_SEASON (2026-11-22): what the season means for goal plans, or a prompt to set it. */
function SeasonNote({ season, isEN }: { season: GoalSeasonRead; isEN: boolean }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  if (season.season === "build") return null;
  if (season.season === "unknown") {
    return (
      <p className="max-w-md rounded-2xl border border-[#de9328]/40 bg-[#de9328]/10 px-4 py-2.5 text-[13px] text-slate-800">
        {T("The season isn't set, so goal plans can't tell pre-season from the competitive season and run as before. ",
          "Tímabilið er ekki sett, svo markmiðsplön greina ekki undirbúningstímabil frá keppnistímabili og ganga eins og áður. ")}
        <a href="/coach/periodization-hub" className="font-semibold text-primary underline">{T("Set the season plan", "Settu tímabilsáætlunina")}</a>
        {T(" so they pause in season and build in pre-season.", " svo þau fari í bið á keppnistímabili og byggi upp á undirbúningstímabili.")}
      </p>
    );
  }
  // One sentence visible (2026-12-06: less text on the page); the rest behind "Show details", unchanged.
  return (
    <div className="max-w-md rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] text-slate-700">
      <p className="flex items-start gap-2">
        <span aria-hidden="true" className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[#de9328]" />
        <span>
        {T("In season: goal plans are paused (maintenance period) and resume on their own at the next pre-season",
          "Keppnistímabil: markmiðsplön eru í bið (viðhaldstímabil) og halda sjálf áfram næsta undirbúningstímabil")}
        {season.nextPreseason ? ` (${fmtDate(season.nextPreseason, isEN)})` : ""}.
        </span>
      </p>
      <details className="mt-0.5">
        <summary className={`${SUMMARY} pl-4 text-[12px]`}>{T("Show details", "Sýna nánar")}</summary>
        <p className="mt-1">
          {T("A plan you approve now starts on the Monday of the week it opens.", "Plan sem þú samþykkir núna hefst mánudag þeirrar viku sem það hefst í.")}
          {season.nextPreseason ? "" : T(" No saved season plan has the next pre-season yet: a new plan waits until one does.", " Engin vistuð tímabilsáætlun er með næsta undirbúningstímabil enn: nýtt plan bíður þar til hún er komin.")}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {T(`Season from ${season.source === "season_plan_block" ? "the season plan's block" : "the week setup"}. Rule: goal plans build in pre-season and off-season only.`,
            `Tímabil úr ${season.source === "season_plan_block" ? "lotu tímabilsáætlunarinnar" : "vikuuppsetningu"}. Regla: markmiðsplön byggja aðeins upp á undirbúnings- og hvíldartímabili.`)}
        </p>
      </details>
    </div>
  );
}

function ReviewPanel({ id, isEN, season, testDue = null, onChanged }: { id: string; isEN: boolean; season: GoalSeasonRead | null; testDue?: { need: GoalTestNeed; daysToEnd: number } | null; onChanged: () => void }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const [start, setStart] = React.useState<string | null>(null);
  // Lota 5: null = the team's saved level (Programme Library).
  const [level, setLevel] = React.useState<TrainingLevel | null>(null);
  const [data, setData] = React.useState<Review | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [note, setNote] = React.useState("");
  const [startDate, setStartDate] = React.useState(() => nextMonday(new Date().toISOString().slice(0, 10)));
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [fromWeek, setFromWeek] = React.useState<number | null>(null);
  // Clearer review (2026-12-06): the reason box opens when the coach declines or stops; the note is optional, folded.
  const [declining, setDeclining] = React.useState(false);
  const [stopping, setStopping] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const qs = new URLSearchParams();
      if (start) qs.set("start", start);
      if (level) qs.set("level", level);
      const q = qs.toString() ? `?${qs}` : "";
      const { res, j } = await authed(`/api/coach/goal-plans/requests/${encodeURIComponent(id)}${q}`);
      if (!alive) return;
      if (!res.ok) { setErr(String(j.error ?? res.status)); return; }
      setErr(null);
      setData(j as unknown as Review);
    })();
    return () => { alive = false; };
  }, [id, start, level]);

  if (err) return <p className="text-[13px] text-[#a83e28]">{T("Couldn't load this request.", "Tókst ekki að sækja beiðnina.")} ({err})</p>;
  if (!data) return <p className="text-[13px] text-slate-400">{T("Reading the player's data…", "Les gögn leikmannsins…")}</p>;

  const { row, plan } = data;
  const chosen = start ?? data.ruleStart;
  const changed = !!chosen && !!data.ruleStart && chosen !== data.ruleStart;
  const reasonOk = reason.trim().length >= REASON_MIN;

  const pausedWeek = Math.max(1, row.paused_week ?? 1);
  const resumeWeek = fromWeek ?? data.resumeDefault ?? 1;
  const inSeason = season?.season === "maintain";
  const pausedForSeason = row.status === "paused" && row.paused_reason === "in_season";
  // Restarting in season is the coach's override: it needs a reason (logged).
  const resumeNeedsReason = resumeWeek > (data.resumeDefault ?? 1) || inSeason;

  const decide = async (action: "approve" | "decline" | "stop" | "resume") => {
    setBusy(true); setMsg(null);
    const body = action === "approve"
      ? { action, startDate, start: chosen, reason: changed ? reason : undefined, noteToPlayer: note || undefined, level: plan.level ?? null }
      : action === "resume" ? { action, startDate, fromWeek: resumeWeek, reason: reason || undefined, noteToPlayer: note || undefined }
      : action === "decline" ? { action, reason, noteToPlayer: note || undefined } : { action, reason };
    const { res, j } = await authed(`/api/coach/goal-plans/requests/${encodeURIComponent(id)}/decision`, { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    if (!res.ok) { setMsg(String(j.error ?? res.status)); return; }
    onChanged();
  };

  return (
    <section className="space-y-5 rounded-[18px] bg-white p-5 shadow-card md:p-7">
      <div className="flex items-start gap-3.5">
        <span aria-hidden="true" className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-[#2740e6]/10 font-display text-[16px] font-bold text-[#2740e6]">{initials(data.playerName)}</span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[20px] font-bold leading-tight text-slate-900 md:text-[22px]">{data.playerName ?? T("Player", "Leikmaður")} · {L(QUALITY[row.quality])}</h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[row.status]}`}>{L(STATUS_LABEL[row.status])}</span>
          </div>
          <p className="text-[13px] text-slate-500">
        {data.events.some((e) => e.kind === "requested" && e.actor_role === "coach")
          ? T(`Started by the coach ${fmtDate(row.requested_at, true)}`, `Þjálfari setti af stað ${fmtDate(row.requested_at, false)}`)
          : T(`Asked ${fmtDate(row.requested_at, true)}`, `Beðið um ${fmtDate(row.requested_at, false)}`)}
        {row.start_date ? ` · ${T(`Weeks ${fmtDate(row.start_date, true)} – ${fmtDate(row.end_date, true)}`, `Vikur ${fmtDate(row.start_date, false)} – ${fmtDate(row.end_date, false)}`)}` : ""}
          </p>
        </div>
      </div>
      {row.player_note ? <blockquote className="rounded-xl bg-[#f7f5f0] px-4 py-3 text-[14px] text-slate-700"><span className={`${EYEBROW} mb-1 block`}>{T("Player's note:", "Athugasemd leikmanns:")}</span>“{row.player_note}”</blockquote> : null}
      {row.auto_started && (row.status === "approved" || row.status === "paused") ? (
        <p className="rounded-xl bg-[#2740e6]/[0.06] px-4 py-3 text-[13px] text-slate-700">
          {T("Started by the player's choice, without approval: the same rules and safety checks as an approval with no changes (the rule's start, the team's level and swaps). You can stop it below with a reason.", "Fór af stað að vali leikmanns, án samþykkis: sömu reglur og öryggisathuganir og samþykki án breytinga (upphaf reglunnar, stig og skipti liðsins). Þú getur stöðvað hana hér fyrir neðan með ástæðu.")}
        </p>
      ) : null}
      {row.status === "requested" ? (
        <p className="text-[11px] text-slate-500">{T("Built from today's data. The plan is frozen when you approve it.", "Byggt á gögnum dagsins. Áætlunin er fryst þegar þú samþykkir.")}</p>
      ) : row.plan ? (
        <p className="text-[11px] text-slate-500">{T(`The plan as approved (content ${plan.contentVersion}).`, `Áætlunin eins og hún var samþykkt (efni ${plan.contentVersion}).`)}</p>
      ) : null}

      <PriorityNote events={data.events} isEN={isEN} />

      <div className="space-y-2">
        <p className={EYEBROW}>{T("The plan", "Áætlunin")}</p>
        <GoalPlanView key={`${plan.quality}-${plan.branch?.key ?? ""}`} plan={plan} isEN={isEN} />
      </div>

      {row.status === "requested" && plan.status === "ok" ? (
        <div className="space-y-3 border-t border-slate-200/70 pt-5" data-testid="goal-answer">
          <p className={EYEBROW}>{T("Your answer", "Svar þitt")}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-[12.5px] text-slate-700">
              <span className="font-semibold">{T("First week starts (Monday)", "Fyrsta vika hefst (mánudagur)")}</span>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FIELD} />
            </label>
            <button type="button" disabled={busy || (changed && !reasonOk)} onClick={() => decide("approve")}
              className={BTN_PRIMARY}>{T("Approve", "Samþykkja")}</button>
            {declining ? null : (
              <button type="button" disabled={busy} onClick={() => setDeclining(true)}
                className={BTN_SECONDARY}>{T("Decline…", "Hafna…")}</button>
            )}
          </div>
          {inSeason ? (
            <p className="text-[11px] font-medium text-slate-700">
              {season?.nextPreseason
                ? T(`In season: the 8 weeks start on the Monday of the week the next pre-season opens (${fmtDate(season.nextPreseason, true)}), not the date above if it is earlier.`,
                  `Keppnistímabil: vikurnar 8 hefjast mánudag vikunnar sem næsta undirbúningstímabil hefst (${fmtDate(season.nextPreseason, false)}), ekki dagsetningunni að ofan ef hún er fyrr.`)
                : T("In season, and no saved season plan has the next pre-season yet: the plan is approved and waits, then starts on its own when pre-season starts.",
                  "Keppnistímabil, og engin vistuð tímabilsáætlun er með næsta undirbúningstímabil enn: planið er samþykkt og bíður, og fer sjálft af stað þegar undirbúningstímabilið hefst.")}
            </p>
          ) : null}
          {changed || declining ? (
            <label className="block text-[12.5px] text-slate-700">
              <span className="font-semibold">{changed ? T("Why another start? (required, kept in the history)", "Af hverju annað upphaf? (skylda, vistað í sögunni)") : T("Reason (required to decline, kept in the history)", "Ástæða (skylda til að hafna, vistuð í sögunni)")}</span>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={TEXTAREA} />
            </label>
          ) : null}
          {declining ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || !reasonOk} onClick={() => decide("decline")}
                className={BTN_DANGER}>{T("Confirm decline", "Staðfesta höfnun")}</button>
              <button type="button" disabled={busy} onClick={() => setDeclining(false)} className={BTN_GHOST}>{T("Cancel", "Hætta við")}</button>
            </div>
          ) : null}
          {data.starts.length > 1 || (data.levels && data.levels.length > 0) || plan.youthLevel ? (
            <details open={changed} className="rounded-xl border border-slate-200 px-4 py-3">
              <summary className={SUMMARY}>{T("Change the start or level", "Breyta upphafi eða stigi")}</summary>
              <div className="mt-2 space-y-3">
                {data.starts.length > 1 ? (
                  <label className="block text-[12.5px] text-slate-700">
                    <span className="font-semibold">{T("Start", "Upphaf")}</span>
                    <select value={chosen ?? ""} onChange={(e) => setStart(e.target.value)} className={`${FIELD} w-full`}>
                      {data.starts.map((st) => <option key={st.key} value={st.key}>{L(st.label)}{st.rule ? T(" (rule's suggestion)", " (tillaga reglunnar)") : ""}</option>)}
                    </select>
                    <span className="mt-0.5 block text-[11px] text-slate-500">{T("Only starts the safety rules allow for this player are listed.", "Aðeins upphöf sem öryggisreglurnar leyfa fyrir þennan leikmann eru í boði.")}</span>
                  </label>
                ) : null}
                {data.levels && data.levels.length > 0 ? (
                  <label className="block text-[12.5px] text-slate-700">
                    <span className="font-semibold">{T("Level", "Stig")}</span>
                    <select value={plan.level ?? DEFAULT_LEVEL} onChange={(e) => setLevel(e.target.value as TrainingLevel)} className={`${FIELD} w-full`}>
                      {data.levels.map((lv) => (
                        <option key={lv} value={lv}>
                          {L(LEVEL_LABEL[lv])}{data.teamPref?.level === lv ? T(" (team's level)", " (stig liðsins)") : ""}
                        </option>
                      ))}
                    </select>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {L(LEVEL_WHO[plan.level ?? DEFAULT_LEVEL])} {L(LEVEL_BASIS)}
                    </span>
                  </label>
                ) : plan.youthLevel ? (
                  <p className="text-[11px] text-slate-500">{L(LEVEL_YOUTH_NOTE)}</p>
                ) : null}
                {data.teamPref && Object.keys(data.teamPref.swaps).length > 0 ? (
                  <p className="text-[11px] text-slate-500">
                    {T("The team's exercise swaps from the Programme Library are used (marked in the plan). Change them there.",
                      "Æfingaskipti liðsins úr æfingasafninu eru notuð (merkt í áætluninni). Breyttu þeim þar.")}
                  </p>
                ) : null}
              </div>
            </details>
          ) : null}
          <details>
            <summary className={SUMMARY}>{T("Note to the player (optional)", "Skilaboð til leikmanns (valfrjálst)")}</summary>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={TEXTAREA} />
          </details>
          <p className="text-[11px] text-slate-500">{T("The player sees the answer on their request screen, and from the start date each day's session on Today. Nothing is sent (no push).", "Leikmaðurinn sér svarið á beiðnaskjánum og frá upphafsdegi æfingu hvers dags á Today. Ekkert er sent (engin tilkynning).")}</p>
        </div>
      ) : null}

      {row.status === "requested" && plan.status !== "ok" ? (
        <div className="space-y-2 border-t border-slate-200/70 pt-5">
          <p className="text-[12px] text-slate-700">{T("No plan can be approved now. You can decline with a reason.", "Ekki er hægt að samþykkja áætlun núna. Þú getur hafnað með ástæðu.")}</p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} placeholder={T("Reason", "Ástæða")} className={TEXTAREA} />
          <button type="button" disabled={busy || !reasonOk} onClick={() => decide("decline")} className={BTN_SECONDARY}>{T("Decline", "Hafna")}</button>
        </div>
      ) : null}

      {row.status === "approved" && data.weekView ? (
        <div className="space-y-2.5 border-t border-slate-200/70 pt-5">
          {data.weekView.week >= 1 ? (
            <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-200/70">
              <div className="h-full rounded-full bg-[#2740e6]" style={{ width: `${Math.min(100, Math.round((Math.min(data.weekView.week, 8) / 8) * 100))}%` }} />
            </div>
          ) : null}
          <p className="font-display text-[17px] font-bold text-slate-900">
            {data.weekView.week < 1
              ? T(`Starts ${fmtDate(row.start_date, true)}.`, `Hefst ${fmtDate(row.start_date, false)}.`)
              : T(`Week ${data.weekView.week} of 8 — where this week's sessions land`, `Vika ${data.weekView.week} af 8 — hvar æfingar vikunnar lenda`)}
          </p>
          {data.weekView.sessions.length ? (
            <ul className="space-y-1 text-[13.5px] text-slate-700">
              {data.weekView.sessions.map((s) => (
                <li key={s.slot}>
                  <span className="font-semibold">{s.slot}</span> · {L(s.focus)} · {s.date
                    ? `${new Date(`${s.date}T12:00:00Z`).toLocaleDateString(isEN ? "en-GB" : "is-IS", { weekday: "short", day: "numeric", month: "short" })}${s.md ? ` (${s.md})` : ""}`
                    : T("no free day this week (left out)", "enginn laus dagur þessa viku (sleppt)")}
                </li>
              ))}
            </ul>
          ) : null}
          <details className="text-[11px] text-slate-500">
            <summary className={SUMMARY}>{T("Show details", "Sýna nánar")}</summary>
            <p className="mt-1">
            {T("Rules place the sessions: never on a match day, the day before or after, a rest or recovery day; at least 2 days apart. In pre-season and off-season the gym sessions go on the heavy days (MD-4, MD-3) inside the team strength session, never on MD-2. The player sees the lighter version on a yellow day and skips it on red.", "Reglur raða æfingunum: aldrei á leikdegi, deginum fyrir eða eftir, hvíldar- eða endurheimtardegi; minnst 2 dagar á milli. Á undirbúnings- og hvíldartímabili fara salaræfingar á þungu dagana (MD-4, MD-3) inn í styrktaræfingu liðsins, aldrei á MD-2. Leikmaðurinn sér léttari útgáfu á gulum degi og sleppir henni á rauðum.")}
            {data.weekView.weekKnown ? "" : T(" This week's training days are not set, so any day away from a match counts.", " Æfingadagar vikunnar eru ekki settir, svo allir dagar fjarri leik teljast með.")}
            </p>
          </details>
        </div>
      ) : null}

      {row.status === "paused" ? (
        <div className="space-y-3 border-t border-slate-200/70 pt-5">
          <p className={EYEBROW}>{T("On hold", "Í bið")}</p>
          <p className="text-[12.5px] text-slate-800">
            {pausedForSeason
              ? T(`Paused in week ${pausedWeek}${row.paused_at ? ` on ${fmtDate(row.paused_at, true)}` : ""}: the competitive season started (maintenance period). It resumes on its own at the next pre-season${season?.nextPreseason ? ` (${fmtDate(season.nextPreseason, true)})` : ""}.${inSeason ? " To restart it now anyway, write a reason." : ""}`,
                `Sett í bið í viku ${pausedWeek}${row.paused_at ? ` ${fmtDate(row.paused_at, false)}` : ""}: keppnistímabilið hófst (viðhaldstímabil). Planið heldur sjálft áfram næsta undirbúningstímabil${season?.nextPreseason ? ` (${fmtDate(season.nextPreseason, false)})` : ""}.${inSeason ? " Til að setja það samt af stað núna, skrifaðu ástæðu." : ""}`)
              : T(`Paused in week ${pausedWeek}${row.paused_at ? ` on ${fmtDate(row.paused_at, true)}` : ""}: the player was marked injured, in rehab or returning to training. Only you restart it.${inSeason ? " In season a restart needs a reason." : ""}`,
                `Sett í bið í viku ${pausedWeek}${row.paused_at ? ` ${fmtDate(row.paused_at, false)}` : ""}: leikmaðurinn var skráður meiddur, í endurhæfingu eða í endurkomu. Aðeins þú setur hana aftur af stað.${inSeason ? " Á keppnistímabili þarf ástæðu til að setja hana af stað." : ""}`)}
          </p>
          <div className="flex flex-wrap gap-3">
            <label className="block text-[12.5px] text-slate-700">
              <span className="font-semibold">{T("Pick up at week", "Halda áfram í viku")}</span>
              <select value={resumeWeek} onChange={(e) => setFromWeek(Number(e.target.value))} className={FIELD}>
                {Array.from({ length: pausedWeek }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>{w}{w === data.resumeDefault ? T(" (rule's suggestion)", " (tillaga reglunnar)") : ""}</option>
                ))}
              </select>
            </label>
            <label className="block text-[12.5px] text-slate-700">
              <span className="font-semibold">{T("From Monday", "Frá mánudegi")}</span>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FIELD} />
            </label>
          </div>
          <details className="text-[11px] text-slate-500">
            <summary className={SUMMARY}>{T("Show details", "Sýna nánar")}</summary>
            <p className="mt-1">{T("After a break of more than 21 days the rule restarts from week 1. Picking up later than the suggestion needs a reason.", "Eftir hlé lengra en 21 dagur byrjar reglan aftur í viku 1. Að halda áfram seinna en tillagan segir þarf ástæðu.")}</p>
          </details>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500}
            placeholder={inSeason ? T("Why restart in season? (required, kept in the history)", "Af hverju af stað á keppnistímabili? (skylda, vistað í sögunni)") : resumeNeedsReason ? T("Why pick up later than the suggestion? (required)", "Af hverju seinna en tillagan? (skylda)") : T("Reason (optional to restart, required to stop)", "Ástæða (valfrjáls til að halda áfram, skylda til að stöðva)")}
            className="block min-h-11 w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]" />
          <details>
            <summary className={SUMMARY}>{T("Note to the player (optional)", "Skilaboð til leikmanns (valfrjálst)")}</summary>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={TEXTAREA} />
          </details>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || (resumeNeedsReason && !reasonOk)} onClick={() => decide("resume")} className={BTN_PRIMARY}>{T("Restart the plan", "Halda áætluninni áfram")}</button>
            <button type="button" disabled={busy || !reasonOk} onClick={() => decide("stop")} className={BTN_DANGER}>{T("Stop the plan", "Stöðva áætlunina")}</button>
          </div>
        </div>
      ) : null}

      {row.status === "approved" ? (
        <div className="space-y-2 border-t border-slate-200/70 pt-5">
          {row.coach_note ? <p className="text-[12px] text-slate-600"><span className="font-semibold">{T("Your note to the player:", "Skilaboð þín til leikmanns:")}</span> {row.coach_note}</p> : null}
          {stopping ? (
            <>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} placeholder={T("Reason to stop the plan (required, kept in the history)", "Ástæða til að stöðva áætlunina (skylda, vistuð í sögunni)")} className={TEXTAREA} />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || !reasonOk} onClick={() => decide("stop")} className={BTN_DANGER}>{T("Confirm stop", "Staðfesta stöðvun")}</button>
                <button type="button" disabled={busy} onClick={() => setStopping(false)} className={BTN_GHOST}>{T("Cancel", "Hætta við")}</button>
              </div>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setStopping(true)} className={BTN_SECONDARY}>{T("Stop the plan…", "Stöðva áætlunina…")}</button>
          )}
        </div>
      ) : null}

      {msg ? <p className="text-[12px] text-[#a83e28]">{msg}</p> : null}

      {data.progress ? <ProgressPanel id={id} data={data} progress={data.progress} isEN={isEN} testDue={!!testDue} onChanged={onChanged} /> : null}

      {data.events.length ? (
        <details className="border-t border-slate-200/70 pt-4">
          <summary className="cursor-pointer text-[13px] font-medium text-slate-500">{T("History", "Saga")} ({data.events.length})</summary>
          <ul className="mt-1.5 space-y-1">
            {data.events.map((e) => (
              <li key={e.id} className="text-[11.5px] text-slate-600">
                <span className="text-slate-400">{fmtDate(e.created_at, isEN)}</span> · {L(eventLabel(e))}
                {e.reason ? <span className="text-slate-500"> · {e.reason}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** Lota 7: the "most to gain" suggestion the player saw, from the "requested" event. Nothing when there was none. */
function PriorityNote({ events, isEN }: { events: GoalPlanEventRow[]; isEN: boolean }) {
  const [open, setOpen] = React.useState(false);
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const raw = events.find((e) => e.kind === "requested")?.detail as Record<string, unknown> | null | undefined;
  const snap = raw?.priority;
  if (!isPrioritySnapshot(snap)) return null;
  const t = coachPriorityText(snap);
  return (
    <div className="rounded-xl bg-[#f7f5f0] px-4 py-3" data-testid="goal-priority-note">
      <p className="text-[13.5px] text-slate-800">{L(t.line)}</p>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 text-[12.5px] font-medium text-[#2740e6]">
        {open ? (isEN ? "Hide details" : "Fela nánar") : (isEN ? "Show details" : "Sýna nánar")}
      </button>
      {open ? (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11.5px] text-slate-600">
          {t.details.map((d, i) => <li key={i}>{L(d)}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

const OUTCOME_STYLE = {
  improved: "bg-[#2740e6]/10 text-[#2740e6]",
  no_clear_change: "bg-slate-100 text-slate-600",
  worse: "bg-[#de9328]/15 text-[#8a5a12]",
  waiting: "bg-slate-100 text-slate-500",
} as const;

/** Lota 4: what the 8 weeks did — ticks, tests, outcome — plus result entry and the PDF. */
function ProgressPanel({ id, data, progress, isEN, testDue = false, onChanged }: { id: string; data: Review; progress: GoalProgress; isEN: boolean; testDue?: boolean; onChanged: () => void }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const { row, plan } = data;
  const measures = QUALITY_MEASURES[row.quality];
  const [measure, setMeasure] = React.useState<GoalMeasure>(measures[0]);
  const [phase, setPhase] = React.useState<ResultPhase>(() => (row.status === "completed" || (data.weekView?.week ?? 0) >= 7 ? "retest" : "baseline"));
  const [value, setValue] = React.useState("");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const o = progress.outcome;
  const def = MEASURE_DEF[measure];
  const canEnter = row.status === "approved" || row.status === "paused" || row.status === "completed";
  const outcomeLabel = o.noise ? L(o.noise.label) : o.state === "improved" ? T("Clear change", "Skýr breyting")
    : o.state === "no_clear_change" ? T("No clear change", "Engin skýr breyting")
      : o.state === "worse" ? T("Changed the wrong way", "Breyting í ranga átt") : T("Waiting for tests", "Bíður prófa");
  const main = o.measures.find((m) => m.measure === o.main) ?? null;

  const add = async () => {
    setBusy(true); setMsg(null);
    const { res, j } = await authed(`/api/coach/goal-plans/requests/${encodeURIComponent(id)}/results`, {
      method: "POST", body: JSON.stringify({ measure, phase, value: Number(value.replace(",", ".")), testDate: date, note: note || undefined }),
    });
    setBusy(false);
    if (!res.ok) { setMsg(String(j.error ?? res.status)); return; }
    onChanged();
  };
  const remove = async (resultId: string) => {
    setBusy(true); setMsg(null);
    const { res, j } = await authed(`/api/coach/goal-plans/requests/${encodeURIComponent(id)}/results?resultId=${encodeURIComponent(resultId)}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMsg(String(j.error ?? res.status)); return; }
    onChanged();
  };
  const pdf = async () => {
    setBusy(true); setMsg(null);
    try {
      const { downloadGoalPlanPdf } = await import("@/components/coach/GoalPlanPdf");
      await downloadGoalPlanPdf({
        playerName: data.playerName, status: row.status, startDate: row.start_date, endDate: row.end_date, coachNote: row.coach_note,
        plan, progress, events: data.events,
      }, isEN ? "EN" : "IS");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-slate-200/70 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={EYEBROW}>{T("Progress and outcome", "Framvinda og niðurstaða")}</p>
        <button type="button" disabled={busy} onClick={pdf} className={BTN_SECONDARY}>{T("PDF", "PDF")}</button>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${OUTCOME_STYLE[o.state]}`}>{outcomeLabel}</span>
        <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-slate-900">{L(o.verdict)}</p>
      </div>
      <ul className="space-y-1 text-[13.5px] text-slate-700">
        <li>{L(progress.adherence.line)}</li>
        {o.noise ? <>
          {o.noise.facts.slice(0, 2).map((f, i) => <li key={i}>{L(f)}</li>)}
          <li className="font-medium text-slate-800">{L(o.noise.nextStep)}</li>
        </> : main ? <li>{T(`Clear change from ${MEASURE_DEF[main.measure].clearPct}%`, `Skýr breyting frá ${MEASURE_DEF[main.measure].clearPct}%`)} · {L(MEASURE_DEF[main.measure].clearBasis)}.</li> : <li>{L(plan.tests.what)}</li>}
      </ul>

      {progress.results.length ? (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">
          {progress.results.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-2 py-2 text-[13px] text-slate-700">
              <span className="font-semibold">{L(MEASURE_DEF[r.measure].label)}</span>
              <span className="text-slate-500">{L(PHASE_LABEL[r.phase])} · {fmtDate(r.test_date, isEN)}</span>
              <span className="font-display font-semibold">{r.value.toFixed(MEASURE_DEF[r.measure].decimals)} {MEASURE_DEF[r.measure].unit}</span>
              <span className="text-[11px] text-slate-400">{r.source === "vald" ? r.note ?? "VALD" : r.note ?? ""}</span>
              {r.source === "coach" && canEnter ? (
                <button type="button" disabled={busy} onClick={() => remove(r.id)} className="ml-auto text-[11px] text-[#a83e28] disabled:opacity-50">{T("Remove", "Fjarlægja")}</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {canEnter ? (
        // Folded unless a start test or retest is due (2026-12-06: less on screen).
        <details open={testDue} className={`space-y-2 rounded-xl p-4 ${testDue ? "bg-[#de9328]/10" : "bg-[#f7f5f0]"}`}>
          <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
            {T("Enter a test result", "Skrá prófniðurstöðu")}
            {testDue ? <span className="ml-1.5 rounded-full bg-[#de9328]/20 px-2 py-0.5 text-[11px] font-semibold text-[#8a5a12]">{T("due", "á dagskrá")}</span> : null}
          </summary>
          <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-2">
            {measures.length > 1 ? (
              <select value={measure} onChange={(e) => setMeasure(e.target.value as GoalMeasure)} className="min-h-11 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]">
                {measures.map((m) => <option key={m} value={m}>{L(MEASURE_DEF[m].label)}</option>)}
              </select>
            ) : <span className="self-center text-[12.5px] font-medium text-slate-700">{L(def.label)}</span>}
            <select value={phase} onChange={(e) => setPhase(e.target.value as ResultPhase)} className="min-h-11 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]">
              <option value="baseline">{L(PHASE_LABEL.baseline)}</option>
              <option value="retest">{L(PHASE_LABEL.retest)}</option>
            </select>
            <label className="flex items-center gap-1 text-[12px] text-slate-600">
              <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={def.better === "lower" ? "1.85" : def.unit === "cm" ? "38.5" : "31.2"} className="min-h-11 w-24 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]" />
              {def.unit}
            </label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]" />
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} placeholder={T("Note (optional): gates, video app, best of 3…", "Athugasemd (valfrjáls): tímahlið, myndbandsforrit, besti af 3…")} className="block min-h-11 w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[14px]" />
          <button type="button" disabled={busy || !value.trim()} onClick={add} className={BTN_PRIMARY}>{T("Save result", "Vista niðurstöðu")}</button>
          <p className="text-[11px] text-slate-500">
            {T(`${def.better === "lower" ? "Lower is better" : "Higher is better"}. ${row.quality === "jump" ? "Jump height from VALD shows on its own; enter it here only when tested another way. " : ""}A later entry for the same test replaces the earlier one in the outcome; every entry is kept in the history.`,
              `${def.better === "lower" ? "Lægra er betra" : "Hærra er betra"}. ${row.quality === "jump" ? "Stökkhæð úr VALD birtist sjálfkrafa; skráðu hér aðeins ef prófað var öðruvísi. " : ""}Seinni skráning á sama próf kemur í stað þeirrar fyrri í niðurstöðunni; allar skráningar eru vistaðar í sögunni.`)}
          </p>
          </div>
        </details>
      ) : null}

      <details className="text-[11.5px] text-slate-600">
        <summary className={SUMMARY}>{T("Show details", "Sýna nánar")}</summary>
        <ul className="mt-1.5 list-inside list-disc space-y-1">
          {o.noise ? o.noise.facts.slice(2).map((f, i) => <li key={`f${i}`}>{L(f)}</li>) : o.measures.map((m) => <li key={m.measure}>{L(m.line)}</li>)}
          {progress.gps ? <li>{L(progress.gps.line)}</li> : null}
          <li>{L(o.noise ? o.noise.rule : plan.tests.change)}</li>
          <li>{T(`Counted up to ${fmtDate(progress.until, true)}. A session counts as due once its day has passed; the player ticks done or not done on Today.`, `Talið til ${fmtDate(progress.until, false)}. Æfing telst á dagskrá þegar dagurinn er liðinn; leikmaðurinn merkir búið eða ekki gert á Í dag.`)}</li>
          <li>{T("Rules compare the tests; there is no AI here.", "Reglur bera prófin saman; hér er engin gervigreind.")}</li>
        </ul>
      </details>
      {msg ? <p className="text-[12px] text-[#a83e28]">{msg}</p> : null}
    </div>
  );
}
