"use client";

/**
 * Measured intensity of a drill (2026-12-11) — what the drill has really given, per player per minute, over every
 * time the team ran it with GPS (drillIntensity engine, the same numbers as the "Drill intensity" page). Shown beside
 * the library's planned numbers, never in place of them, and never judged: no colour, no target.
 *
 * One read per page open (module cache), shared by every card and row that shows it.
 */

import * as React from "react";
import Link from "next/link";
import { authFetch } from "@/lib/client/authFetch";
import { INTENSITY_DIGITS, STEADY_RUNS, type DrillIntensity, type IntensityDrill } from "@/lib/micropulse/drillIntensity";
import { ssgDay } from "@/lib/micropulse/ssgHistory";

let cache: Promise<Map<string, IntensityDrill>> | null = null;
let cachedAt = 0;
/** A new read after this long, so a session tied a minute ago shows up when the coach comes back. */
const CACHE_MS = 5 * 60 * 1000;

function load(): Promise<Map<string, IntensityDrill>> {
  if (cache && Date.now() - cachedAt < CACHE_MS) return cache;
  cachedAt = Date.now();
  cache = (async () => {
    try {
      const res = await authFetch("/api/coach/ssg-history?view=intensity", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) return new Map();
      return new Map(((json.intensity as DrillIntensity).drills ?? []).map((d) => [d.id, d]));
    } catch {
      return new Map();
    }
  })();
  // A failed read is tried again next time instead of being kept.
  cache.then((m) => { if (!m.size) cachedAt = 0; });
  return cache;
}

/** Every drill the team has run with GPS, by drill id (empty while reading, or when there is none). */
export function useMeasuredIntensity(enabled = true): Map<string, IntensityDrill> {
  const [map, setMap] = React.useState<Map<string, IntensityDrill>>(() => new Map());
  React.useEffect(() => {
    if (!enabled) return;
    let off = false;
    load().then((m) => { if (!off) setMap(m); });
    return () => { off = true; };
  }, [enabled]);
  return map;
}

const dec = (n: number, digits: number, is: boolean) => { const s = n.toFixed(digits); return is ? s.replace(".", ",") : s; };

/**
 * "Measured · 3 runs: load 12.7/min · 133 m/min · high-speed 7.9 m/min" — plus, with planned minutes, the load
 * those minutes would give at the measured rate. Null when the drill has no GPS run.
 */
export function MeasuredIntensityLine({ d, is, minutes, compact = false, link = true }: {
  d: IntensityDrill | undefined;
  is: boolean;
  /** Planned minutes per player (sets × minutes), for "≈ load at this rate". */
  minutes?: number | null;
  compact?: boolean;
  link?: boolean;
}) {
  if (!d) return null;
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (x: { en: string; is: string }) => (is ? x.is : x.en);
  // How often it gave its planned type, run by run (shown, never judged).
  const hit = d.hitRate ?? null;
  const a = d.avg;
  const n = d.runs.length;
  const thin = n < STEADY_RUNS;
  const parts: string[] = [];
  if (a.pl != null) parts.push(`${T("load", "álag")} ${dec(a.pl, INTENSITY_DIGITS.pl, is)}${T("/min", "/mín")}`);
  if (a.dist != null) parts.push(`${dec(a.dist, 0, is)} ${T("m/min", "m/mín")}`);
  if (!compact && a.hsr != null && a.hsr >= 0.5) parts.push(`${T("high-speed", "háhraði")} ${dec(a.hsr, 1, is)} ${T("m/min", "m/mín")}`);
  if (!compact && d.measured?.imaPerMin != null) parts.unshift(`${T("hard movements (IMA)", "kröftugar hreyfingar (IMA)")} ${dec(d.measured.imaPerMin, 1, is)}${T("/min", "/mín")}${d.measured.imaPct != null ? ` (${d.measured.imaPct}% ${T("of match", "af leik")})` : ""}`);
  else if (!compact && (a.accel != null || a.decel != null)) parts.push(`${T("accel. + braking", "hraðaaukn. + hemlanir")} ${dec((a.accel ?? 0) + (a.decel ?? 0), 2, is)}${T("/min", "/mín")}`);
  if (d.peakAvg?.pl != null) parts.push(T(`${d.peakAvg.pl}% of match peak`, `${d.peakAvg.pl}% af toppi í leik`));
  if (!parts.length) return null;
  const est = minutes != null && minutes > 0 && a.pl != null ? Math.round(a.pl * minutes) : null;
  const title = T(
    `Measured with GPS: the mean of ${n} ${n === 1 ? "run" : "runs"} (last ${ssgDay(d.lastDate, "en")}), per player per minute of the sets — rest between sets not counted. ${thin ? "Fewer than 3 runs: it shows those days, not what the drill usually gives (Clubb 2022). " : ""}Shown, not judged.`,
    `Mælt með GPS: meðaltal ${n} ${n === 1 ? "keyrslu" : "keyrslna"} (síðast ${ssgDay(d.lastDate, "is")}), á leikmann á mínútu settanna — hvíld milli setta ekki talin. ${thin ? "Færri en 3 keyrslur: sýnir þá daga, ekki hvað drillið gefur að jafnaði (Clubb 2022). " : ""}Sýnt, ekki dæmt.`,
  );
  return (
    <p className={`${compact ? "text-[11px]" : "text-[12px]"} leading-snug text-slate-600`} title={title}>
      <span className="font-semibold text-[#2740e6]">{T("Measured", "Mælt")}</span>
      <span className="text-slate-500"> · {n} {T(n === 1 ? "run" : "runs", n === 1 ? "keyrsla" : "keyrslur")}{thin ? ` (${T("few", "fáar")})` : ""}: </span>
      {parts.join(" · ")}
      {est != null ? <span className="text-slate-500"> · {T(`≈ ${est} load for ${dec(minutes as number, 0, is)} min at this rate`, `≈ ${est} álag á ${dec(minutes as number, 0, is)} mín á þessum hraða`)}</span> : null}
      {hit && compact && hit.hits != null ? (
        <span className={hit.enough ? "font-medium text-[#2740e6]" : "text-slate-500"} title={L(hit.text)}>
          {" "}· {T("planned type", "áætluð gerð")} {L(hit.short)}{hit.enough ? "" : ` (${T("few", "fáar")})`}
        </span>
      ) : null}
      {hit && !compact ? <span className="block text-slate-700">{L(hit.text)}</span> : null}
      {link ? (
        <>
          {" "}
          <Link href={`/coach/ssg?format=${d.id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap font-medium text-[#2740e6] hover:underline">
            {T("run by run →", "keyrsla fyrir keyrslu →")}
          </Link>
        </>
      ) : null}
    </p>
  );
}
