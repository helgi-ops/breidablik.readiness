"use client";

/**
 * "My exercises & goal" (2026-11-17): the player picks ONE strength goal (lota 2) and which of the team's exercises
 * they want in their own strength session (lota 1). Opened from Today → See more, and only shown when the coach has
 * turned it on for the team, or for this one player (test).
 *
 * Layered read: one sentence (what this does) → plain facts → the goal buttons (with what each one does) → the
 * groups with the team's exercises as buttons (1st / 2nd choice). What the coach locked shows "Your coach chose
 * this" and can't be changed. Plain words only; no sport-science terms.
 *
 * Season (2026-11-17): the goal's extra set comes only in pre-season and off-season; in season the session is
 * maintenance and the goal is kept.
 *
 * Goals step 3 (2026-11-18): "Stronger legs" and "More explosive" are retired (the 8-week gym goals on My goal replace
 * them, and the force-plate suggestion moved there).
 *
 * One goal on screen (2026-12-03): the player's goal is the 8-week goal on "My goal". This sheet is exercises only:
 * the old on/off strength goal is no longer shown (the API still serves it for a coach and for a goal already stored).
 * Leg groups come first, up to 3 each: the 1st goes in the session, the 2nd and 3rd are the player's own swaps on Today.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { PICKS_URL, getSetupReply, primeSetupReply } from "./setupReplyCache";

type Group = { slot: string; label: { en: string; is: string }; max: number; options: { id: string; nameEN: string; nameIS: string }[] };
type Goal = { id: string; en: string; is: string; whatEN: string; whatIS: string };
type State =
  | { ok: true; enabled: false }
  | {
      ok: true;
      enabled: true;
      groups: Group[];
      picks: Record<string, string[]>;
      locked: string[];
      goals: Goal[];
      goal: string | null;
      goalLocked: boolean;
      /** A retired goal still stored (2026-11-18): one line saying it no longer adds a set. */
      retiredGoal?: { en: string; is: string } | null;
      updatedAt: string | null;
      updatedByRole: "player" | "coach" | null;
    };

const API = "/api/player/strength-picks";
/** Legs first (the coach's brief, 2026-12-03), then power, then upper body. */
const GROUP_ORDER = ["bilateral_strength", "unilateral_strength", "power_explosive", "upper_pull", "upper_press"];

async function call(method: "GET" | "PUT", body?: unknown) {
  const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
  const res = await fetch(API, {
    method,
    cache: "no-store",
    headers: { Authorization: `Bearer ${tok}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, j };
}

/** Which Today rows the player sees: "My exercises & goal" (picks on) and "My goal" (the player takes part under the
 *  team's send mode, or has a goal plan to look at; three send modes, 2026-11-17). Read lazily (after Today has
 *  loaded) and remembered (12 h when something is on, 2 h when not, so a coach turning it on shows up the same day),
 *  so Today's morning load gets no extra request on most opens. v3: a fresh read for everyone after the modes shipped. */
const CACHE_KEY = "mp_strength_picks_on_v3";
type Rows = { picks: boolean; goal: boolean };
const cacheMs = (r: Rows) => (r.picks || r.goal ? 12 : 2) * 60 * 60 * 1000;
function readCache(): Rows | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    const hit = raw ? (JSON.parse(raw) as { v: Rows; at: number }) : null;
    return hit && hit.v && Date.now() - hit.at < cacheMs(hit.v) ? { picks: !!hit.v.picks, goal: !!hit.v.goal } : null;
  } catch {
    return null; // no storage: read from the server below
  }
}

export function useStrengthPicksEnabled(): Rows {
  // The Today "See more" rows render only on the client (portal after mount), so reading storage here is safe.
  const [cached] = React.useState<Rows | null>(readCache);
  const [rows, setRows] = React.useState<Rows>(cached ?? { picks: false, goal: false });
  React.useEffect(() => {
    if (cached != null) return;
    let alive = true;
    const t = window.setTimeout(async () => {
      try {
        const { ok, j } = await getSetupReply(PICKS_URL);
        if (!ok || !alive) return;
        const v: Rows = { picks: j.enabled === true, goal: j.goalRow === true };
        setRows(v);
        try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ v, at: Date.now() })); } catch { /* ignore */ }
      } catch { /* stay hidden */ }
    }, 1500); // was 6 s: the rows showed up long after Today (2026-12-04); the read is one light request
    return () => { alive = false; window.clearTimeout(t); };
  }, [cached]);
  return rows;
}

/**
 * The exercise picks without the modal shell (2026-12-05): the "My exercises" sheet below shows every group; the guided
 * "Set up your training" flow (PlayerSetupFlow) shows the leg groups in step 2 and upper body / power in step 3
 * (`slots`), with a short intro (`compact`). `onChange` gets each server reply (load and save) so the flow can tell
 * when "Next" may go on.
 */
export function ExercisePicksBody({ lang, slots, compact = false, onChange }: { lang?: "IS" | "EN"; slots?: readonly string[]; compact?: boolean; onChange?: (reply: Record<string, unknown>) => void }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const [state, setState] = React.useState<State | "loading" | "error" | "locked">("loading");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      // Shared with the Today card and the flow (setupReplyCache): usually already read.
      const r = await getSetupReply(PICKS_URL).catch(() => ({ ok: false, status: 0, j: {} as Record<string, unknown> }));
      const j = r.j;
      if (!alive) return;
      if (r.status === 402) { setState("locked"); return; }
      if (!r.ok) { setState("error"); return; }
      setState(j as unknown as State);
      onChange?.(j);
    })();
    return () => { alive = false; };
    // Read once when shown; `onChange` is a callback from the parent, not a reason to read again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (slot: string, ids: string[]) => put(slot, { slot, ids });
  const put = async (key: string, body: unknown) => {
    setBusy(key); setMsg(null); setSaved(false);
    try {
      const { res, j } = await call("PUT", body);
      if (!res.ok) { setMsg(String((is ? j.error_is : null) ?? j.error ?? T("Could not save.", "Tókst ekki að vista."))); return; }
      primeSetupReply(PICKS_URL, j);
      setState(j as unknown as State);
      onChange?.(j);
      setSaved(true);
    } finally {
      setBusy(null);
    }
  };

  // Tap: not picked → becomes the next choice (if room); picked → removed.
  const toggle = (g: Group, id: string, current: string[]) => {
    if (current.includes(id)) return save(g.slot, current.filter((x) => x !== id));
    if (current.length >= g.max) return save(g.slot, g.max === 1 ? [id] : [...current.slice(0, g.max - 1), id]);
    return save(g.slot, [...current, id]);
  };

  return (
      <div data-testid="exercise-picks-body">
        {state === "loading" ? <p className="text-sm text-slate-400">{T("Loading…", "Sæki…")}</p> : null}
        {state === "locked" ? <p className="text-sm text-slate-600">{T("This is not on your team's plan.", "Þetta er ekki í áskrift liðsins.")}</p> : null}
        {state === "error" ? <p className="text-sm text-[#a83e28]">{T("Couldn't load. Close and try again.", "Tókst ekki að sækja. Lokaðu og reyndu aftur.")}</p> : null}
        {typeof state === "object" && !state.enabled ? (
          <p className="text-sm text-slate-600">{T("Your coach has not turned this on for the team.", "Þjálfarinn þinn hefur ekki kveikt á þessu fyrir liðið.")}</p>
        ) : null}

        {typeof state === "object" && state.enabled ? (
          <div className="space-y-4">
            <p className="text-sm font-medium text-slate-800">
              {T("Pick the exercises you like. Your 1st choice goes in your session; your 2nd and 3rd are your swaps on Today.", "Veldu æfingarnar sem þér líkar. Fyrsta val fer í æfinguna þína; annað og þriðja eru þín skipti á Í dag.")}
            </p>
            {compact ? null : <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-600">
              <li>{T("Your coach and the app still set the sets, reps, load and rest, and keep you safe first: an exercise that isn't safe today is skipped.", "Þjálfarinn og appið ákveða áfram sett, endurtekningar, þyngd og hvíld og gæta öryggis fyrst: æfing sem er ekki örugg í dag er sleppt.")}</li>
              <li>{T("If your legs are uneven (10% or more), you get your one-leg pick instead of a two-leg lift.", "Ef munur er á fótunum (10% eða meira) færðu einfótar-valið þitt í stað tvífótar lyftu.")}</li>
              <li>{T("It counts from the next session you get (not one already sent today).", "Það gildir frá næstu æfingu sem þú færð (ekki þeirri sem er þegar komin í dag).")}</li>
              <li>{T("Your 8-week goal (speed, jump, strength …) is chosen in My goal.", "8 vikna markmiðið þitt (hraði, stökk, styrkur …) velur þú í Markmiðið mitt.")}</li>
            </ul>}

            {[...state.groups].filter((g) => !slots || slots.includes(g.slot)).sort((a, b) => GROUP_ORDER.indexOf(a.slot) - GROUP_ORDER.indexOf(b.slot)).map((g) => {
              const current = state.picks[g.slot] ?? [];
              const locked = state.locked.includes(g.slot);
              return (
                <section key={g.slot} className="rounded-xl border border-slate-200 p-3" data-testid="picks-group" data-slot={g.slot}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{is ? g.label.is : g.label.en}</h3>
                    <span className="text-[11px] text-slate-400">
                      {locked ? T("Your coach chose this", "Þjálfarinn þinn valdi þetta") : g.max === 1 ? T("Pick 1", "Veldu 1") : g.max >= 3 ? T(`Pick up to ${g.max}: 1st in the session, the rest are your swaps`, `Veldu allt að ${g.max}: 1. í æfinguna, hin eru þín skipti`) : T(`Pick up to ${g.max}`, `Veldu allt að ${g.max}`)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.options.map((o) => {
                      const rank = current.indexOf(o.id);
                      const on = rank >= 0;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          disabled={locked || busy === g.slot}
                          onClick={() => toggle(g, o.id, current)}
                          aria-pressed={on}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${on ? "border-[#2740e6] bg-[#2740e6] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                        >
                          {on && g.max > 1 ? <span className="mr-1 font-semibold">{rank + 1}.</span> : null}
                          {/* Exercise names stay in English in both languages (the coach's call, 2026-12-05). */}
                          {o.nameEN}
                        </button>
                      );
                    })}
                  </div>
                  {current.length === 0 && !locked ? (
                    <p className="mt-1.5 text-[11px] text-slate-400">{T("No pick: your coach's order is used.", "Ekkert val: röð þjálfarans er notuð.")}</p>
                  ) : null}
                </section>
              );
            })}

            {saved ? <p className="text-xs text-[#1c7a4a]">{T("Saved. Your coach can see your picks.", "Vistað. Þjálfarinn þinn sér valið þitt.")}</p> : null}
            {msg ? <p className="text-xs text-[#a83e28]">{msg}</p> : null}
            {state.updatedByRole === "coach" ? (
              <p className="text-[11px] text-slate-500">{T("Your coach changed your picks last.", "Þjálfarinn þinn breytti valinu þínu síðast.")}</p>
            ) : null}
          </div>
        ) : null}
      </div>
  );
}

/** "My exercises" (Today → See more): every group in one sheet, to change the picks any time. */
export default function PlayerExercisePicksSheet({ lang, onClose }: { lang?: "IS" | "EN"; onClose: () => void }) {
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{T("My exercises", "Mínar æfingar")}</div>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{T("Choose the exercises you want in your strength session", "Veldu æfingarnar sem þú vilt í styrktaræfingunni þinni")}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100" aria-label={T("Close", "Loka")}>✕</button>
        </div>
        <ExercisePicksBody lang={lang} />
      </div>
    </div>
  );
}
