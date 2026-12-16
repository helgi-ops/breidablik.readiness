"use client";

/**
 * SessionDrillsCard — the drills of the session on the Post-Training page: which drill carried the load, where the
 * day's judged movement came from, how the sets changed, the plan against what was run, and who stood out.
 * Layered read: (0) one sentence → (1) the plain facts + confidence → (2) per-drill / per-set table, plan and players
 * behind "Show details". Shown, not judged (drillReport engine) — never the readiness colour.
 */

import { Fragment, useState } from "react";
import ShowDetails from "@/components/common/ShowDetails";
import { useLang } from "@/lib/lang";
import type { PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { METRIC_LABEL, PER_MIN_DIGITS, PER_MIN_METRICS, type DrillReport, type MetricKey, type Metrics, type PerMinMetric } from "@/lib/micropulse/drillReport";
import type { HrRead } from "@/lib/micropulse/drillReport/hr";
import { STIMULUS_LABEL, STIMULUS_METHOD, type StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";

type Bi = { en: string; is: string };

const COLS: MetricKey[] = ["min", "pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"];
const STATUS_TINT: Record<PvaStatus, string> = {
  on: "bg-emerald-100 text-emerald-800", over: "bg-amber-100 text-amber-800", well_over: "bg-rose-100 text-rose-800",
  under: "bg-amber-100 text-amber-800", well_under: "bg-rose-100 text-rose-800", na: "bg-slate-100 text-slate-500",
};
const STATUS_WORD: Record<PvaStatus, Bi> = {
  on: { en: "on plan", is: "á plani" }, over: { en: "over", is: "yfir" }, well_over: { en: "well over", is: "vel yfir" },
  under: { en: "under", is: "undir" }, well_under: { en: "well under", is: "vel undir" }, na: { en: "—", is: "—" },
};

const fmt = (n: number | null | undefined, k?: MetricKey, IS = false) => {
  if (n == null) return "—";
  if (k === "min") { const s = (Math.round(n * 10) / 10).toFixed(1); return IS ? s.replace(".", ",") : s; }
  return Math.round(n).toLocaleString("en-US");
};

/** The type a drill or set played as, with its two numbers on hover. A word, never a colour. */
function TypeTag({ s, IS, short = false }: { s: StimulusRead | null | undefined; IS: boolean; short?: boolean }) {
  if (!s?.type) return <span className="text-slate-300">—</span>;
  const w = IS ? STIMULUS_LABEL[s.type].is : STIMULUS_LABEL[s.type].en;
  const nums = [s.imaPct != null ? `${IS ? "kröftugar hreyfingar (IMA)" : "hard movements (IMA)"} ${s.imaPct}%` : null, s.hsrPct != null ? `${IS ? "háhraðahlaup" : "high-speed running"} ${s.hsrPct}%` : null].filter(Boolean).join(" · ");
  return (
    <span title={`${nums} ${IS ? "af leikstigi leikmannanna á mínútu" : "of the players' match level per minute"}`} className="whitespace-nowrap">
      {w}{!short && s.hsrPct != null ? <span className="ml-1 font-normal text-slate-400">{s.imaPct != null ? `${s.imaPct}%` : "—"} · {s.hsrPct}%</span> : null}
    </span>
  );
}

/** The four heart-rate cells of a drill or set row: average, % of max, peak, minutes high (per player). "—" = no belts. */
function HrCells({ hr, cls, IS }: { hr: HrRead | null; cls: string; IS: boolean }) {
  const hi = hr?.tiers ? (Math.round(hr.tiers.high * 10) / 10).toFixed(1) : null;
  return (
    <>
      <td className={`${cls} border-l border-slate-100 pl-2 text-right tabular-nums`}>{hr?.avg ?? "—"}</td>
      <td className={`${cls} text-right tabular-nums`}>{hr?.pctAvg != null ? `${hr.pctAvg}%` : "—"}</td>
      <td className={`${cls} text-right tabular-nums`}>{hr?.peak ?? "—"}</td>
      <td className={`${cls} text-right tabular-nums`}>{hi == null ? "—" : IS ? hi.replace(".", ",") : hi}</td>
    </>
  );
}

/** `bare` = only the per-drill / per-set table, the plan and the players, unboxed (the Post-Training page shows the rest). */
export default function SessionDrillsCard({ drills, bare = false }: { drills: DrillReport | null | undefined; bare?: boolean }) {
  const [lang] = useLang();
  const IS = lang === "IS";
  // Totals or per minute (2026-12-09): per minute = each total ÷ the drill's (or set's) minutes, per player.
  const [perMinView, setPerMinView] = useState(false);
  const L = (b: Bi) => (IS ? b.is : b.en);
  if (!drills) return null;

  const title = L({ en: "The drills", is: "Æfingarnar" });
  const sub = L({ en: "Where the session's load came from — each drill and each set. Shown, not judged.", is: "Hvaðan álag æfingarinnar kom — hver æfing og hvert sett. Sýnt, ekki dæmt." });

  if (drills.state === "no_periods") {
    if (bare) return null;
    return (
      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">{L({ en: "No Catapult periods that day, so the session can't be split into drills. Cut each drill (or each set) into its own period, named with the drill code, e.g. “S04 4v4+2 L1”.", is: "Engir Catapult-kaflar þann dag, svo ekki er hægt að skipta æfingunni í æfingar. Klipptu hverja æfingu (eða hvert sett) í eigin kafla, nefndan með kóða æfingar, t.d. „S04 4v4+2 L1“." })}</p>
      </div>
    );
  }

  const c = drills.confidence;
  const lowTie = c.tiedPct != null && c.tiedPct < c.targetPct;
  const planned = drills.units.filter((u) => u.plan);
  const stood = drills.units.flatMap((u) => u.stoodOut.map((s) => ({ ...s, drill: u.label })));
  const missed = drills.units.flatMap((u) => u.missedSets.map((m) => ({ ...m, drill: u.label })));
  // Heart-rate columns only on days with belts in the periods (recorded from 1 Dec 2026).
  const showHr = drills.units.some((u) => u.hr);
  // Drill type columns only when the type could be read (players with a match level).
  const showType = drills.units.some((u) => u.stimulus);
  const isPm = (k: MetricKey): k is PerMinMetric => (PER_MIN_METRICS as readonly MetricKey[]).includes(k);
  const cellOf = (m: Metrics, pm: Record<PerMinMetric, number | null> | undefined, k: MetricKey) => {
    if (!perMinView || !isPm(k)) return fmt(m[k], k, IS);
    const v = pm?.[k];
    if (v == null) return "—";
    const x = v.toFixed(PER_MIN_DIGITS[k]);
    return IS ? x.replace(".", ",") : x;
  };
  const headOf = (k: MetricKey) => (perMinView && isPm(k) ? `${L(METRIC_LABEL[k]).replace(/ \(m\)$/, "")} ${L({ en: "/ min", is: "/ mín" })}` : L(METRIC_LABEL[k]));

  const details = (
        <div className={`space-y-4 ${bare ? "" : "p-3"}`}>
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="text-slate-500">{L({ en: "Show", is: "Sýna" })}:</span>
            <div role="group" aria-label={L({ en: "Totals or per minute", is: "Samtals eða á mínútu" })} className="inline-flex overflow-hidden rounded-md border border-slate-200">
              {[{ pm: false, label: L({ en: "Totals", is: "Samtals" }) }, { pm: true, label: L({ en: "Per minute", is: "Á mínútu" }) }].map((o) => (
                <button key={String(o.pm)} type="button" aria-pressed={perMinView === o.pm} onClick={() => setPerMinView(o.pm)}
                  className={`px-2.5 py-1 font-semibold ${perMinView === o.pm ? "bg-[#2740e6] text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}>{o.label}</button>
              ))}
            </div>
            {perMinView && <span className="text-slate-400">{L({ en: "Each total ÷ the drill's minutes, per player — fair across short and long drills.", is: "Hver heildartala ÷ mínútur æfingarinnar, á leikmann — sanngjarnt milli stuttra og langra æfinga." })}</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[11.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-1 pr-2 font-medium">{L({ en: "Drill / set", is: "Æfing / sett" })}</th>
                  <th className="py-1 pr-2 text-right font-medium">{L({ en: "Players", is: "Leikm." })}</th>
                  {showType && <th className="py-1 pr-2 font-medium" title={L({ en: "Type · hard movements (IMA: accelerations, braking, changes of direction, medium and high) % · high-speed running % of the players' match level per minute", is: "Gerð · kröftugar hreyfingar (IMA: hraðaaukningar, hemlanir, stefnubreytingar, miðlungs og miklar) % · háhraðahlaup % af leikstigi leikmannanna á mínútu" })}>{L({ en: "Type · IMA · HSR", is: "Gerð · IMA · háhr." })}</th>}
                  {COLS.map((k) => <th key={k} className="py-1 pr-2 text-right font-medium">{headOf(k)}</th>)}
                  {!perMinView && <th className="py-1 pr-2 text-right font-medium" title={L({ en: "Player Load per minute", is: "Player Load á mínútu" })}>{L({ en: "PL/min", is: "PL/mín" })}</th>}
                  <th className="py-1 pr-2 text-right font-medium">{L({ en: "Share of PL", is: "Hlutur PL" })}</th>
                  {showHr && (
                    <>
                      <th className="border-l border-slate-100 py-1 pl-2 pr-2 text-right font-medium" title={L({ en: "Average heart rate, beats per minute", is: "Meðalpúls, slög á mínútu" })}>{L({ en: "Avg HR", is: "Meðalpúls" })}</th>
                      <th className="py-1 pr-2 text-right font-medium">{L({ en: "% of max", is: "% af hám." })}</th>
                      <th className="py-1 pr-2 text-right font-medium">{L({ en: "Peak HR", is: "Hæsti púls" })}</th>
                      <th className="py-1 text-right font-medium" title={L({ en: "Minutes per player in heart-rate bands 6–8", is: "Mínútur á leikmann í púlsböndum 6–8" })}>{L({ en: "High HR min", is: "Hár púls mín" })}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {drills.units.map((u) => (
                  <Fragment key={u.key}>
                    <tr className="border-b border-slate-100 font-semibold text-slate-800">
                      <td className="py-1 pr-2">{u.label}{!u.tied && <span className="ml-1 text-[10px] font-normal text-slate-400">{L({ en: "(not tied to a drill)", is: "(ekki tengt æfingu)" })}</span>}</td>
                      <td className="py-1 pr-2 text-right tabular-nums">{u.players}</td>
                      {showType && <td className="py-1 pr-2"><TypeTag s={u.stimulus} IS={IS} /></td>}
                      {COLS.map((k) => <td key={k} className="py-1 pr-2 text-right tabular-nums">{cellOf(u.m, u.pm, k)}</td>)}
                      {!perMinView && <td className="py-1 pr-2 text-right tabular-nums">{u.plPerMin == null ? "—" : u.plPerMin.toFixed(1)}</td>}
                      <td className="py-1 pr-2 text-right tabular-nums">{u.share.pl == null ? "—" : `${Math.round(u.share.pl)}%`}</td>
                      {showHr && <HrCells hr={u.hr} cls="py-1 pr-2" IS={IS} />}
                    </tr>
                    {u.sets.length > 1 && u.sets.map((s, i) => (
                      <tr key={`${u.key}-${i}`} className="text-slate-500">
                        <td className="py-0.5 pl-4 pr-2">{L({ en: "Set", is: "Sett" })} {s.boutNo ?? i + 1}</td>
                        <td className="py-0.5 pr-2 text-right tabular-nums">{s.players}</td>
                        {showType && <td className="py-0.5 pr-2"><TypeTag s={s.stimulus} IS={IS} /></td>}
                        {COLS.map((k) => <td key={k} className="py-0.5 pr-2 text-right tabular-nums">{cellOf(s.m, s.pm, k)}</td>)}
                        {!perMinView && <td className="py-0.5 pr-2 text-right tabular-nums">{s.plPerMin == null ? "—" : s.plPerMin.toFixed(1)}</td>}
                        <td className="py-0.5 pr-2 text-right" />
                        {showHr && <HrCells hr={s.hr} cls="py-0.5 pr-2" IS={IS} />}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10.5px] text-slate-400">{L({ en: "Per player: a set is the mean of the players in it; a drill adds its sets up.", is: "Á leikmann: sett er meðaltal leikmanna í því; æfing er summa settanna." })}{showHr ? ` ${L({ en: "Heart rate: the mean of the players with a belt; a drill weights each player's sets by minutes; peak = the highest beat; — = no belts.", is: "Púls: meðaltal leikmanna með belti; æfing vegur sett hvers leikmanns eftir mínútum; hæsti púls = hæsta slag; — = engin belti." })}` : ""}</p>
          </div>

          {showType && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-slate-800">{L({ en: "Type of each drill", is: "Gerð hverrar æfingar" })}</div>
              <ul className="space-y-1 text-[11.5px] text-slate-700">
                {drills.units.filter((u) => u.stimulusText).map((u) => (
                  <li key={u.key}>
                    <span className="font-medium">{u.label}</span> — {L(u.stimulusText!)}
                    {u.pitchFix ? <span className="mt-0.5 block text-slate-600"><span className="font-semibold text-[#2740e6]">{L({ en: "Pitch", is: "Völlur" })}</span> · {L(u.pitchFix)}</span> : null}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[10.5px] leading-snug text-slate-400">{L(STIMULUS_METHOD)}</p>
            </div>
          )}

          {(planned.length > 0 || drills.notRun.length > 0) && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-slate-800">{L({ en: "Planned vs run", is: "Planað vs keyrt" })}</div>
              <ul className="space-y-1 text-[11.5px] text-slate-700">
                {planned.map((u) => {
                  const p = u.plan!;
                  return (
                    <li key={u.key} className="flex flex-wrap items-center gap-x-2">
                      <span className="font-medium">{u.label}</span>
                      <span className="tabular-nums text-slate-500">{L({ en: "Player Load", is: "Player Load" })} {fmt(u.m.pl)} / {fmt(p.plannedPl)}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_TINT[p.status]}`}>{p.pctOfPlan != null ? `${p.pctOfPlan}% · ` : ""}{L(STATUS_WORD[p.status])}</span>
                      {p.sets && <span className={p.sets.setsDiffer ? "text-amber-700" : "text-slate-500"}>{L({ en: `${p.sets.sets} of ${p.plannedSets} sets`, is: `${p.sets.sets} af ${p.plannedSets} settum` })}{p.sets.setMinutes != null ? ` × ${fmt(p.sets.setMinutes, "min", IS)} ${L({ en: "min", is: "mín" })}` : ""}</span>}
                      {p.ranDifferently && <span className="rounded bg-[#de9328]/10 px-1.5 py-0.5 text-[10px] text-[#8a5a14]">{L({ en: "Ran differently", is: "Keyrt öðruvísi" })}: {L(p.ranDifferently)}</span>}
                    </li>
                  );
                })}
                {drills.notRun.map((n) => (
                  <li key={n.drillId} className="text-slate-500">{n.label} — {L({ en: `planned ${n.sets} sets, not run`, is: `planað ${n.sets} sett, ekki keyrt` })}</li>
                ))}
              </ul>
              <p className="mt-1 text-[10.5px] text-slate-400">{L({ en: "Planned = the drill's load in the library × planned sets. Same bands as the plan check above.", is: "Planað = álag æfingarinnar í safninu × plönuð sett. Sömu mörk og í samanburðinum við planið." })}</p>
            </div>
          )}

          {(stood.length > 0 || missed.length > 0) && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-slate-800">{L({ en: "Players", is: "Leikmenn" })}</div>
              <ul className="space-y-0.5 text-[11.5px] text-slate-700">
                {stood.map((s) => (
                  <li key={`${s.playerId}-${s.drill}`}>
                    <span className="font-medium">{s.name}</span> — {s.drill}: {L({ en: `${Math.round(Math.abs(s.ratio - 1) * 100)}% ${s.direction === "under" ? "below" : "above"} the squad's intensity`, is: `${Math.round(Math.abs(s.ratio - 1) * 100)}% ${s.direction === "under" ? "undir" : "yfir"} ákefð hópsins` })}
                  </li>
                ))}
                {missed.map((m) => (
                  <li key={`${m.playerId}-${m.drill}-missed`} className="text-slate-500">
                    <span className="font-medium text-slate-700">{m.name}</span> — {m.drill}: {L({ en: `${m.ran} of ${m.of} sets`, is: `${m.ran} af ${m.of} settum` })}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[10.5px] leading-snug text-slate-500"><span className="font-semibold">{L({ en: "How it's calculated", is: "Útreikningur" })}: </span>{L(drills.method)}</p>
        </div>
  );
  if (bare) return details;

  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {drills.units.length} {L({ en: "drills / periods", is: "æfingar / kaflar" })}
        </span>
        <span className="ml-auto text-xs text-slate-400">{drills.sessionDate}</span>
      </div>
      <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>

      {/* (0) One sentence */}
      {drills.verdict && (
        <div className="mt-3 rounded-lg border-l-4 border-[#2740e6] bg-[#2740e6]/5 px-3 py-2 text-[15px] font-semibold leading-snug text-slate-900">
          {L(drills.verdict)}
        </div>
      )}

      {/* (1) The plain facts */}
      {drills.facts.length > 0 && (
        <ul className="mt-2 space-y-1 text-[13px] leading-snug text-slate-700">
          {drills.facts.map((f, i) => <li key={i} className="flex gap-2"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />{L(f)}</li>)}
        </ul>
      )}
      <p className={`mt-2 text-[11.5px] ${lowTie ? "text-amber-700" : "text-slate-500"}`}>{L(c.note)}</p>

      {/* Share bars: each drill's share of the session's Player Load */}
      <div className="mt-3 space-y-1">
        {drills.units.map((u) => (
          <div key={u.key} className="flex items-center gap-2 text-[11.5px]">
            <span className={`w-40 shrink-0 truncate ${u.tied ? "text-slate-800" : "italic text-slate-500"}`} title={u.label}>{u.label}</span>
            <div className="h-2 min-w-0 flex-1 rounded bg-slate-100">
              <div className={`h-full rounded ${u.warmup ? "bg-slate-300" : "bg-[#2740e6]"}`} style={{ width: `${Math.min(100, u.share.pl ?? 0)}%` }} />
            </div>
            <span className="w-24 shrink-0 text-right tabular-nums text-slate-500">{u.share.pl != null ? `${Math.round(u.share.pl)}%` : "—"} · {fmt(u.m.min, "min", IS)} {L({ en: "min", is: "mín" })}</span>
            {showType && <span className="w-20 shrink-0 text-[11px] font-medium text-slate-600">{u.stimulus ? <TypeTag s={u.stimulus} IS={IS} short /> : ""}</span>}
          </div>
        ))}
      </div>

      {/* (2) Behind the numbers */}
      <ShowDetails label={{ EN: "Show details — each drill and set, the plan, players", IS: "Sýna nánar — hver æfing og sett, planið, leikmenn" }}>
        {details}
      </ShowDetails>
    </div>
  );
}
