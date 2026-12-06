"use client";

/**
 * "Set up your training" (2026-12-03): the first steps for a player who takes part in their own strength programme
 * (team on "Individualised + goals", or let in by the coach). Three steps, in the order the coach asked for:
 *   1. Choose your 8-week goal (My goal).
 *   2. Choose your leg exercises — up to 3 two-leg and 3 one-leg; the 1st goes in the session, the others are swaps.
 *   3. Upper body and power (optional).
 * Everything else (sets, reps, load, readiness, screen, safety) is the coach's / the app's. Shown on Today while a
 * required step is open; when all are done it is checked again once a day (a goal that ends or is cancelled brings it
 * back). "Later" hides it for 3 days. Reads two
 * existing player endpoints, only when shown; nothing is written here.
 *
 * One guided flow (2026-12-05): "Start" / "Continue" opens PlayerSetupFlow at the first open step and leads the player
 * through goal → legs → upper body / power → summary; a row opens the flow at its own step. Which steps apply and when
 * one is done comes from `playerSetupFlow.ts` (a group the team's list doesn't offer or the coach locked counts as
 * done, so the card can always finish; a player with goal choice but no exercise list still gets the goal step).
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  firstOpenStep, setupComplete, setupStatus, setupSteps, stepDone, type SetupStatus, type SetupStepKey,
} from "@/lib/micropulse/strengthProgramming/playerSetupFlow";

// "Done" is a time, not forever (2026-12-06): a player whose goal ended or was cancelled saw no card again, because
// v1 hid it for good on the device. Now "done" only skips the check for a day; then the card reads the status again
// and comes back if a step is open. v1 is no longer read.
const DONE_KEY = "mp_setup_steps_done_v2";
const DONE_RECHECK_MS = 24 * 60 * 60 * 1000;
const SNOOZE_KEY = "mp_setup_steps_snooze_v1";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function storageGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function storageSet(key: string, v: string) {
  try { window.localStorage.setItem(key, v); } catch { /* ignore */ }
}

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
  const res = await fetch(url, { cache: "no-store", headers: { Authorization: `Bearer ${tok}` } });
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as Record<string, unknown> | null;
}

export default function PlayerSetupSteps({
  lang, enabled, refreshKey, onOpenFlow,
}: { lang?: "IS" | "EN"; enabled: boolean; refreshKey: number; onOpenFlow: (step: SetupStepKey) => void }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const [hidden] = React.useState(() => {
    if (typeof window === "undefined") return true;
    const doneAt = Number(storageGet(DONE_KEY) ?? 0);
    if (Number.isFinite(doneAt) && Date.now() - doneAt < DONE_RECHECK_MS) return true;
    const snooze = Number(storageGet(SNOOZE_KEY) ?? 0);
    return Number.isFinite(snooze) && Date.now() < snooze;
  });
  const [snoozed, setSnoozed] = React.useState(false);
  const [status, setStatus] = React.useState<SetupStatus | null>(null);

  React.useEffect(() => {
    if (!enabled || hidden) return;
    let alive = true;
    (async () => {
      const [picks, goal] = await Promise.all([
        getJson("/api/player/strength-picks").catch(() => null),
        getJson("/api/player/goal-plan").catch(() => null),
      ]);
      if (!alive || (!picks && !goal)) return;
      const next = setupStatus(picks, goal);
      setStatus(next);
      if (setupSteps(next).length && setupComplete(next)) storageSet(DONE_KEY, String(Date.now()));
    })();
    return () => { alive = false; };
  }, [enabled, hidden, refreshKey]);

  if (!enabled || hidden || snoozed || !status) return null;
  const keys = setupSteps(status).filter((k) => k !== "done");
  if (!keys.length || setupComplete(status)) return null;

  const ROW: Record<Exclude<SetupStepKey, "done">, { title: string; sub: string; optional?: boolean }> = {
    goal: {
      title: T("Choose your 8-week goal", "Veldu 8 vikna markmiðið þitt"),
      sub: T("Speed, acceleration, braking, jump or strength. Your test results suggest one; you decide.", "Hraði, hröðun, bremsun, stökk eða styrkur. Prófin þín stinga upp á einu; þú ræður."),
    },
    legs: {
      title: T("Choose your leg exercises", "Veldu fótaæfingarnar þínar"),
      sub: T("Up to 3 two-leg and 3 one-leg. The 1st goes in your session, the others are your swaps.", "Allt að 3 tvífótar og 3 einfótar. Það fyrsta fer í æfinguna, hin eru þín skipti."),
    },
    extra: {
      title: T("Upper body and power (optional)", "Efri hluti og sprengikraftur (valfrjálst)"),
      sub: T("No pick: your coach's order is used.", "Ekkert val: röð þjálfarans er notuð."),
      optional: true,
    },
  };
  const steps = keys.map((k) => ({ key: k, done: stepDone(k, status), ...ROW[k as Exclude<SetupStepKey, "done">] }));
  const doneCount = steps.filter((s) => s.done && !s.optional).length;
  const needed = steps.filter((s) => !s.optional).length;
  const start = firstOpenStep(status) ?? keys[0];

  return (
    <section className="mb-3 rounded-2xl border border-[#2740e6]/30 bg-white p-4 shadow-sm" aria-labelledby="setup-steps-title" data-testid="player-setup-steps">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="setup-steps-title" className="text-sm font-semibold text-zinc-900">{T("Set up your training", "Settu upp æfingakerfið þitt")}</h3>
        <span className="text-[11px] font-semibold text-[#2740e6]">{doneCount}/{needed}</span>
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        {T("You choose the goal and the exercises. Your coach and the app set the rest and adjust it to your check-in.", "Þú velur markmiðið og æfingarnar. Þjálfarinn og appið ákveða restina og laga hana að check-in-inu þínu.")}
      </p>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => onOpenFlow(s.key)}
              className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${s.done ? "border-zinc-200 bg-zinc-50" : "border-zinc-300 bg-white hover:bg-zinc-50"}`}
            >
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${s.done ? "bg-[#1c7a4a] text-white" : "bg-[#2740e6] text-white"}`} aria-hidden="true">{s.done ? "✓" : i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold ${s.done ? "text-zinc-500" : "text-zinc-900"}`}>{s.title}{s.done ? <span className="ml-1 text-[11px] font-medium text-[#1c7a4a]">{T("Done", "Komið")}</span> : null}</span>
                <span className="block text-xs text-zinc-500">{s.sub}</span>
              </span>
              <span className="text-lg leading-none text-zinc-300">›</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => { storageSet(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)); setSnoozed(true); }}
          className="text-[11px] font-medium text-zinc-400 hover:text-zinc-600"
        >
          {T("Later", "Seinna")}
        </button>
        <button
          type="button"
          onClick={() => onOpenFlow(start)}
          className="rounded-xl bg-[#2740e6] px-4 py-2 text-sm font-semibold text-white"
          data-testid="setup-steps-start"
        >
          {doneCount === 0 ? T("Start", "Byrja") : T("Continue", "Halda áfram")}
        </button>
      </div>
    </section>
  );
}
