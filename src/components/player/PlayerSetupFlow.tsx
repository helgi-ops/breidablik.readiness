"use client";

/**
 * "Set up your training" as ONE guided flow (2026-12-05, the coach's call): the player is led step by step instead of
 * opening two sheets from a list.
 *   1. Choose your 8-week goal (the "My goal" content; moves on by itself once the plan is started).
 *   2. Choose your leg exercises (two-leg and one-leg; one pick in each offered group to go on).
 *   3. Upper body and power (optional; "Skip" keeps the coach's order).
 *   4. A short summary: verdict → 2–3 plain facts → Close.
 * Steps that don't apply are left out (no goal choice, no exercise list, a group the team's list doesn't offer or the
 * coach locked). Every pick saves at once, as in the sheets, so the player can close any time and carry on later.
 * Reads the same two player endpoints the Today card uses; nothing new is written here. The player chooses; the coach
 * and the app set sets, reps, load and rest and adjust each day to the check-in.
 */

import * as React from "react";
import type { Bi, GoalQuality } from "@/lib/micropulse/goalPlan/types";
import {
  EXTRA_SLOTS, LEG_SLOTS, canGoNext, firstOpenStep, setupStatus, setupSteps, withGoalSkipped, type SetupStepKey,
} from "@/lib/micropulse/strengthProgramming/playerSetupFlow";
import { GoalSheetBody, goalLabel } from "./PlayerGoalSheet";
import { ExercisePicksBody } from "./PlayerExercisePicksSheet";
import { GOAL_URL, PICKS_URL, getSetupJson } from "./setupReplyCache";
import { goalSkipped, saveGoalSkip, serverGoalSkipped, setGoalSkipped } from "./setupGoalSkip";

type Reply = Record<string, unknown> | null;

/** Shared with the Today card (setupReplyCache): the card has usually read both already, so the flow opens at once. */
const getJson = (url: string): Promise<Reply> => getSetupJson(url);

const fmtDate = (iso: string, is: boolean) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short" });

const TITLE: Record<SetupStepKey, Bi> = {
  goal: { en: "Choose your 8-week goal", is: "Veldu 8 vikna markmiðið þitt" },
  legs: { en: "Choose your leg exercises", is: "Veldu fótaæfingarnar þínar" },
  extra: { en: "Upper body and power (optional)", is: "Efri hluti og sprengikraftur (valfrjálst)" },
  done: { en: "All set", is: "Allt klárt" },
};

export default function PlayerSetupFlow({ lang, startAt, onClose }: { lang?: "IS" | "EN"; startAt?: SetupStepKey | null; onClose: () => void }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);

  const [picks, setPicks] = React.useState<Reply>(null);
  const [goal, setGoal] = React.useState<Reply>(null);
  const [loaded, setLoaded] = React.useState<"loading" | "ready" | "error">("loading");
  const [step, setStep] = React.useState<SetupStepKey | null>(null);
  // "Skip the goal" (setupGoalSkip.ts): the goal step is left out until the player starts one.
  const [skip, setSkip] = React.useState(goalSkipped);

  const readGoal = React.useCallback(async () => setGoal(await getJson(GOAL_URL).catch(() => null)), []);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const [p, g] = await Promise.all([
        getJson(PICKS_URL).catch(() => null),
        getJson(GOAL_URL).catch(() => null),
      ]);
      if (!alive) return;
      if (!p && !g) { setLoaded("error"); return; }
      setPicks(p); setGoal(g);
      // A skip made on another device counts too (the server has it).
      const skipped = goalSkipped() || serverGoalSkipped(g);
      setSkip(skipped);
      const s = withGoalSkipped(setupStatus(p, g), skipped);
      const steps = setupSteps(s);
      setStep(startAt && steps.includes(startAt) ? startAt : firstOpenStep(s));
      setLoaded("ready");
    })();
    return () => { alive = false; };
  }, [startAt]);

  const status = withGoalSkipped(setupStatus(picks, goal), skip);
  const steps = setupSteps(status);
  const work = steps.filter((k) => k !== "done");
  const at = step ? steps.indexOf(step) : -1;
  const next = at >= 0 && at < steps.length - 1 ? steps[at + 1] : null;
  const prev = at > 0 ? steps[at - 1] : null;

  // "Skip the goal": remembered on the device; on to the exercises, or close when there is nothing else to set up.
  const skipGoal = () => {
    setGoalSkipped(true);
    setSkip(true);
    void saveGoalSkip(true);
    const after = setupSteps(withGoalSkipped(status, true)).find((k) => k !== "done");
    if (after) setStep(after);
    else onClose();
  };

  // The plan was started: go straight on to the exercises; the goal (status, start date) is read again meanwhile.
  const onStarted = () => {
    if (next) setStep(next);
    void readGoal();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="setup-flow-title">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()} data-testid="player-setup-flow" data-step={step ?? ""}>
        <div className="border-b border-slate-100 px-5 pb-3 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {T("Set up your training", "Settu upp æfingakerfið þitt")}
                {step && step !== "done" && work.length ? <span className="ml-1 text-[#2740e6]">· {T(`Step ${work.indexOf(step) + 1} of ${work.length}`, `Skref ${work.indexOf(step) + 1} af ${work.length}`)}</span> : null}
              </div>
              <h2 id="setup-flow-title" className="mt-0.5 text-lg font-semibold text-slate-900">{step ? L(TITLE[step]) : T("Set up your training", "Settu upp æfingakerfið þitt")}</h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100" aria-label={T("Close", "Loka")}>✕</button>
          </div>
          {work.length ? (
            <div className="mt-3 flex gap-1" aria-hidden="true">
              {work.map((k) => {
                const reached = step === "done" || (step != null && work.indexOf(k) <= work.indexOf(step));
                return <span key={k} className={`h-1 flex-1 rounded-full ${reached ? "bg-[#2740e6]" : "bg-slate-200"}`} />;
              })}
            </div>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loaded === "loading" ? <p className="text-sm text-slate-400">{T("Loading…", "Sæki…")}</p> : null}
          {loaded === "error" ? <p className="text-sm text-[#a83e28]">{T("Couldn't load. Close and try again.", "Tókst ekki að sækja. Lokaðu og reyndu aftur.")}</p> : null}
          {loaded === "ready" && !steps.length ? (
            <p className="text-sm text-slate-600">{T("Nothing to set up right now. Your coach turns these choices on.", "Ekkert að setja upp núna. Þjálfarinn opnar þessa valkosti.")}</p>
          ) : null}

          {loaded === "ready" && step === "goal" ? <GoalSheetBody lang={lang} inFlow onStarted={() => void onStarted()} /> : null}
          {loaded === "ready" && step === "legs" ? (
            <ExercisePicksBody key="legs" lang={lang} slots={LEG_SLOTS} compact onChange={setPicks} />
          ) : null}
          {loaded === "ready" && step === "extra" ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">{T("Optional. If you skip it, your coach's order is used.", "Valfrjálst. Ef þú sleppir þessu gildir röð þjálfarans.")}</p>
              <ExercisePicksBody key="extra" lang={lang} slots={EXTRA_SLOTS} compact onChange={setPicks} />
            </div>
          ) : null}
          {loaded === "ready" && step === "done" ? <Summary lang={lang} picks={picks} goal={goal} goalSkipped={skip} /> : null}
        </div>

        {loaded === "ready" && step ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
            {prev ? (
              <button type="button" onClick={() => setStep(prev)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">{T("Back", "Til baka")}</button>
            ) : <span />}
            {step === "done" ? (
              <button type="button" onClick={onClose} className="rounded-xl bg-[#2740e6] px-5 py-2.5 text-sm font-semibold text-white">{T("Close", "Loka")}</button>
            ) : step === "goal" && !canGoNext("goal", status) ? (
              <button type="button" onClick={skipGoal} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50" data-testid="setup-flow-skip-goal">
                {T("Skip the goal", "Sleppa markmiði")}
              </button>
            ) : step === "legs" && !canGoNext("legs", status) ? (
              <span className="text-right text-xs text-slate-500">{status.legSlots.length > 1 ? T("Pick one in each group to go on.", "Veldu eina í hvorum flokki til að halda áfram.") : T("Pick one to go on.", "Veldu eina til að halda áfram.")}</span>
            ) : (
              <button type="button" onClick={() => next && setStep(next)} className="rounded-xl bg-[#2740e6] px-5 py-2.5 text-sm font-semibold text-white" data-testid="setup-flow-next">
                {step === "extra" && !status.extraDone ? T("Skip", "Sleppa") : T("Next", "Áfram")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The summary: verdict → 2–3 plain facts. Built from the two replies already read; no new request. */
function Summary({ lang, picks, goal, goalSkipped: skipped = false }: { lang?: "IS" | "EN"; picks: Reply; goal: Reply; goalSkipped?: boolean }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: Bi) => (is ? b.is : b.en);
  const current = (goal?.current ?? null) as { quality?: GoalQuality; status?: string; startDate?: string | null; pausedReason?: string | null } | null;
  const open = !!current && ["requested", "approved", "paused"].includes(String(current.status));

  let goalLine: string | null = null;
  if (open && current?.quality) {
    const name = L(goalLabel(current.quality));
    const today = new Date().toISOString().slice(0, 10);
    if (current.status === "paused" && current.pausedReason === "in_season") goalLine = T(`${name}: it starts when pre-season starts.`, `${name}: byrjar þegar undirbúningstímabilið hefst.`);
    else if (current.status === "paused") goalLine = T(`${name}: on hold. Your coach restarts it.`, `${name}: í bið. Þjálfarinn setur það aftur af stað.`);
    else if (current.status === "requested") goalLine = T(`${name}: waiting for your coach.`, `${name}: bíður eftir þjálfaranum.`);
    else if (current.startDate && current.startDate > today) goalLine = T(`${name}: your 8 weeks start ${fmtDate(current.startDate, false)}.`, `${name}: 8 vikurnar byrja ${fmtDate(current.startDate, true)}.`);
    else goalLine = T(`${name}: your plan is running. Each day's part shows on Today.`, `${name}: áætlunin er í gangi. Hluti dagsins birtist á Í dag.`);
  }

  // The 1st pick of each group, by name.
  const groups = (Array.isArray(picks?.groups) ? picks!.groups : []) as { slot: string; options: { id: string; nameEN: string; nameIS: string }[] }[];
  const chosen = ((picks?.picks ?? {}) as Record<string, string[] | undefined>);
  const firsts = picks?.enabled === true
    ? groups.map((g) => g.options.find((o) => o.id === chosen[g.slot]?.[0])).filter((o): o is { id: string; nameEN: string; nameIS: string } => !!o).map((o) => o.nameEN) // exercise names stay in English (the coach's call, 2026-12-05)
    : [];

  return (
    <div className="space-y-3" data-testid="setup-flow-summary">
      <p className="text-base font-semibold text-slate-900">{goalLine ?? T("Your choices are saved.", "Valið þitt er vistað.")}</p>
      <ul className="space-y-1.5 text-sm text-slate-700">
        {picks?.enabled === true ? (
          <li>{firsts.length
            ? T(`Your exercises: ${firsts.join(", ")}. Your 2nd and 3rd picks are your swaps on Today.`, `Æfingarnar þínar: ${firsts.join(", ")}. Annað og þriðja val eru þín skipti á Í dag.`)
            : T("No exercise picks: your coach's order is used.", "Ekkert æfingaval: röð þjálfarans er notuð.")}</li>
        ) : null}
        {skipped && !open ? (
          <li>{T("No goal for now. You can choose one any time under See more → My goal.", "Ekkert markmið núna. Þú getur valið það hvenær sem er undir Skoða meira → Markmiðið mitt.")}</li>
        ) : null}
        <li>{T("It counts from the next session you get. Your coach sees your choices.", "Það gildir frá næstu æfingu sem þú færð. Þjálfarinn sér valið þitt.")}</li>
        <li>{T("Your coach and the app set the sets, reps and load, and your morning check-in decides how hard each day is.", "Þjálfarinn og appið ákveða sett, endurtekningar og þyngd, og morgun-innskráningin ræður hversu erfið hver æfing er.")}</li>
      </ul>
      <p className="text-xs text-slate-500">{T("You can change your exercises any time in My exercises.", "Þú getur breytt æfingunum hvenær sem er í Mínar æfingar.")}</p>
    </div>
  );
}
