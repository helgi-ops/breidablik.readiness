"use client";

/**
 * "Set up your training" (2026-12-03): the first steps for a player who takes part in their own strength programme
 * (team on "Individualised + goals", or let in by the coach). Three steps, in the order the coach asked for:
 *   1. Choose your 8-week goal (My goal).
 *   2. Choose your leg exercises — up to 3 two-leg and 3 one-leg; the 1st goes in the session, the others are swaps.
 *   3. Upper body and power (optional).
 * Everything else (sets, reps, load, readiness, screen, safety) is the coach's / the app's. Shown on Today until steps
 * 1 and 2 are done, then never again (remembered on the device). "Later" hides it for 3 days. Reads two existing player
 * endpoints, only when shown; nothing is written here — the sheets do the saving.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

const DONE_KEY = "mp_setup_steps_done_v1";
const SNOOZE_KEY = "mp_setup_steps_snooze_v1";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

type Status = { goalOn: boolean; goalDone: boolean; legsDone: boolean; extraDone: boolean };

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
  lang, enabled, refreshKey, onOpenGoal, onOpenPicks,
}: { lang?: "IS" | "EN"; enabled: boolean; refreshKey: number; onOpenGoal: () => void; onOpenPicks: () => void }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const [hidden] = React.useState(() => {
    if (typeof window === "undefined") return true;
    if (storageGet(DONE_KEY) === "1") return true;
    const snooze = Number(storageGet(SNOOZE_KEY) ?? 0);
    return Number.isFinite(snooze) && Date.now() < snooze;
  });
  const [snoozed, setSnoozed] = React.useState(false);
  const [status, setStatus] = React.useState<Status | null>(null);

  React.useEffect(() => {
    if (!enabled || hidden) return;
    let alive = true;
    (async () => {
      const [picks, goal] = await Promise.all([
        getJson("/api/player/strength-picks").catch(() => null),
        getJson("/api/player/goal-plan").catch(() => null),
      ]);
      if (!alive || !picks || picks.enabled !== true) return;
      const p = (picks.picks ?? {}) as Record<string, string[] | undefined>;
      const has = (slot: string) => (p[slot]?.length ?? 0) > 0;
      const current = (goal?.current ?? null) as { status?: string } | null;
      const goalOn = goal?.autoStart === true || !!current;
      const goalDone = !!current && ["requested", "approved", "paused"].includes(String(current.status));
      const next: Status = {
        goalOn,
        goalDone,
        legsDone: has("bilateral_strength") && has("unilateral_strength"),
        extraDone: has("upper_body") || has("power_explosive"),
      };
      setStatus(next);
      if ((next.goalDone || !next.goalOn) && next.legsDone) storageSet(DONE_KEY, "1");
    })();
    return () => { alive = false; };
  }, [enabled, hidden, refreshKey]);

  if (!enabled || hidden || snoozed || !status) return null;
  if ((status.goalDone || !status.goalOn) && status.legsDone) return null;

  const steps: { key: string; done: boolean; title: string; sub: string; onClick: () => void; optional?: boolean }[] = [
    ...(status.goalOn ? [{
      key: "goal", done: status.goalDone, onClick: onOpenGoal,
      title: T("Choose your 8-week goal", "Veldu 8 vikna markmiðið þitt"),
      sub: T("Speed, acceleration, braking, jump or strength. Your test results suggest one; you decide.", "Hraði, hröðun, bremsun, stökk eða styrkur. Prófin þín stinga upp á einu; þú ræður."),
    }] : []),
    {
      key: "legs", done: status.legsDone, onClick: onOpenPicks,
      title: T("Choose your leg exercises", "Veldu fótaæfingarnar þínar"),
      sub: T("Up to 3 two-leg and 3 one-leg. The 1st goes in your session, the others are your swaps.", "Allt að 3 tvífótar og 3 einfótar. Það fyrsta fer í æfinguna, hin eru þín skipti."),
    },
    {
      key: "extra", done: status.extraDone, onClick: onOpenPicks, optional: true,
      title: T("Upper body and power (optional)", "Efri hluti og sprengikraftur (valfrjálst)"),
      sub: T("No pick: your coach's order is used.", "Ekkert val: röð þjálfarans er notuð."),
    },
  ];
  const doneCount = steps.filter((s) => s.done && !s.optional).length;
  const needed = steps.filter((s) => !s.optional).length;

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
              onClick={s.onClick}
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
      <button
        type="button"
        onClick={() => { storageSet(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)); setSnoozed(true); }}
        className="mt-2 text-[11px] font-medium text-zinc-400 hover:text-zinc-600"
      >
        {T("Later", "Seinna")}
      </button>
    </section>
  );
}
