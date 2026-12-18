"use client";

/**
 * The planned session in matches, before it is trained (2026-12-18, roadmap item 2) — Build Session's card under the
 * drill list. Layered read: (0) one sentence: what the session gives in matches of running and hard movements →
 * (1) where it comes from, the week so far with this session, what is not counted → (2) per drill + method behind
 * "Show details". Numbers from sessionForecast (pure) on the measured drill intensity the builder already reads.
 * Rules, not AI. Shown, never judged: no colour, never the readiness colour or the plan.
 */

import * as React from "react";
import { authFetch } from "@/lib/client/authFetch";
import {
  FORECAST_CITATIONS, FORECAST_METHOD, forecastSession, itemLine, matchesText,
  type ForecastItem, type ItemForecast, type WeekSoFar,
} from "@/lib/micropulse/drillIntensity/sessionForecast";
import { STIMULUS_LABEL } from "@/lib/micropulse/drillIntensity/stimulus";

type Bi = { en: string; is: string };

let weekCache: Promise<WeekSoFar | null> | null = null;
let weekAt = 0;
const WEEK_MS = 5 * 60 * 1000;

function loadWeek(): Promise<WeekSoFar | null> {
  if (weekCache && Date.now() - weekAt < WEEK_MS) return weekCache;
  weekAt = Date.now();
  weekCache = (async () => {
    try {
      const res = await authFetch("/api/coach/ssg-history?view=week-now", { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok || !j.week) return null;
      return { through: j.week.through, nextMatch: j.week.nextMatch ?? null, runs: (j.week.runs ?? []) as number[] };
    } catch {
      return null;
    }
  })();
  return weekCache;
}

/** This week's training so far (only while the week's match is still to come); null otherwise. */
function useWeekSoFar(enabled: boolean): WeekSoFar | null {
  const [w, setW] = React.useState<WeekSoFar | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    let off = false;
    loadWeek().then((x) => { if (!off) setW(x); });
    return () => { off = true; };
  }, [enabled]);
  return enabled ? w : null;
}

/** "≈ 0,2 leikur hlaup · 0,6 hreyfingar · Vélrænt" under a session row. */
export function ForecastRowLine({ item, is }: { item: ItemForecast; is: boolean }) {
  const line = itemLine(item, is);
  if (!line) return null;
  return (
    <p className="text-[11px] leading-snug text-slate-600" title={is ? FORECAST_METHOD.is : FORECAST_METHOD.en}>
      <span className="font-semibold text-[#2740e6]">{is ? "Í leikjum" : "In matches"}</span> {line}
    </p>
  );
}

export default function SessionForecastCard({ items, sessionDate, is }: { items: ForecastItem[]; sessionDate: string | null; is: boolean }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const measuredAny = items.some((i) => i.measured);
  const week = useWeekSoFar(measuredAny && !!sessionDate);
  const f = React.useMemo(() => forecastSession(items, { sessionDate, week }), [items, sessionDate, week]);
  if (!f.verdict) return null;

  return (
    <div className="space-y-2 border-t border-slate-100 bg-[#2740e6]/[0.03] px-3 py-3">
      <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-slate-500">
        {T("Before training · in matches · rules, not AI", "Fyrir æfingu · í leikjum · reglur, ekki gervigreind")}
      </p>
      <p className="text-[14px] font-semibold leading-snug text-slate-900">{L(f.verdict)}</p>
      <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-slate-600">
        {f.facts.map((x, i) => <li key={i}>{L(x)}</li>)}
      </ul>
      {f.confidence ? <p className="text-[11.5px] text-slate-500">{L(f.confidence)}</p> : null}
      <details>
        <summary className="cursor-pointer text-[12.5px] font-medium text-[#2740e6]">{T("Show details", "Sýna nánar")}</summary>
        <div className="mt-2 space-y-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[12px]">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-500">
                  <th className="py-1 pr-2 font-medium" scope="col">{T("Drill", "Drilla")}</th>
                  <th className="py-1 pr-2 text-right font-medium" scope="col">{T("Min", "Mín")}</th>
                  <th className="py-1 pr-2 text-right font-medium" scope="col">{T("Running (matches)", "Hlaup (leikir)")}</th>
                  <th className="py-1 pr-2 text-right font-medium" scope="col">{T("Movement (matches)", "Hreyfingar (leikir)")}</th>
                  <th className="py-1 pr-2 font-medium" scope="col">{T("Played as", "Spilaðist sem")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {f.items.map((i) => (
                  <tr key={i.key}>
                    <td className="py-1 pr-2 text-slate-800">{i.name}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{i.minutes ?? "–"}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{matchesText(i.run, is)}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{matchesText(i.move, is)}</td>
                    <td className="py-1 pr-2 text-slate-600">
                      {i.run == null ? T("no GPS run yet", "engin GPS-keyrsla enn") : i.type ? L(STIMULUS_LABEL[i.type]) : "–"}
                      {i.few ? T(` · ${i.runs} run${i.runs === 1 ? "" : "s"}`, ` · ${i.runs} keyrsl${i.runs === 1 ? "a" : "ur"}`) : ""}
                    </td>
                  </tr>
                ))}
                <tr className="font-semibold text-slate-900">
                  <td className="py-1 pr-2">{T("Session", "Æfingin")}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{Math.round(f.plannedMin)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{matchesText(f.run, is)}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{matchesText(f.move, is)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11.5px] leading-relaxed text-slate-600">{L(FORECAST_METHOD)}</p>
          <p className="text-[11px] text-slate-500">{T("Sources", "Heimildir")}: {FORECAST_CITATIONS.join(", ")}</p>
        </div>
      </details>
    </div>
  );
}
