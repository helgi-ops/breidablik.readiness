"use client";

/**
 * "The player in the drill" view on /coach/ssg (?view=players, roadmap 2027 item 8): who keeps coming out short in
 * the same kind of drill, and about how much a top-up would give him. Verdict → 2–3 facts → one card per player with
 * the plain line and the top-up → each run and the method behind a toggle. Rules, not AI. Shown only.
 */

import ShowDetails from "@/components/common/ShowDetails";
import { CLASS_LABEL, METRIC_LABEL, type Bi, type PidFinding, type PidRead } from "@/lib/micropulse/drillIntensity/playerInDrill";

const CARD = "rounded-2xl bg-white shadow-card";

export default function PlayerInDrillView({ d, is, L, T }: { d: PidRead; is: boolean; L: (b: Bi) => string; T: (en: string, isText: string) => string }) {
  const dateOf = (x: string) => new Date(`${x}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  // One card per player, his kinds inside (a player can be short in two kinds, or in both measures of one).
  const byPlayer = new Map<string, PidFinding[]>();
  for (const f of d.findings) (byPlayer.get(f.playerId) ?? byPlayer.set(f.playerId, []).get(f.playerId)!).push(f);
  return (
    <>
      <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("The player in the drill · rules compute — not AI · shown, not judged", "Leikmaðurinn í drillunni · reglur reikna — ekki AI · sýnt, ekki metið")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
        {d.facts.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-slate-700">{d.facts.map((f, i) => <li key={i}>{L(f)}</li>)}</ul> : null}
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
      </section>

      {byPlayer.size ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[...byPlayer.values()].map((fs) => (
            <section key={fs[0].playerId} className={`${CARD} p-4`}>
              <p className="text-[15px] font-semibold text-slate-900">{fs[0].name}{fs[0].positionLabel ? <span className="ml-2 text-[12px] font-normal text-slate-500">{L(fs[0].positionLabel)}</span> : null}</p>
              <ul className="mt-2 space-y-2.5">
                {fs.map((f) => (
                  <li key={`${f.cls}-${f.metric}`} className="text-[13px]">
                    <span className="inline-block rounded bg-[#2740e6]/10 px-1.5 py-0.5 text-[11.5px] font-semibold text-[#2740e6]">{L(CLASS_LABEL[f.cls])} · {L(METRIC_LABEL[f.metric]).split(" (")[0]}</span>
                    {f.confidence === "few_runs" ? <span className="ml-2 text-[11px] text-slate-500">{T(`${f.runs} runs — few`, `${f.runs} keyrslur — fáar`)}</span> : null}
                    <span className="mt-1 block text-slate-800">{L(f.line)}</span>
                    {f.topUpText ? <span className="mt-0.5 block font-medium text-slate-900">{L(f.topUpText)}</span> : null}
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[12px] text-[#2740e6]">{T("Each run", "Hver keyrsla")}</summary>
                      <table className="mt-1 w-full text-left text-[12px]">
                        <thead>
                          <tr className="text-[10.5px] uppercase tracking-wide text-slate-500">
                            <th className="py-1 pr-2 font-medium" scope="col">{T("Day", "Dagur")}</th>
                            <th className="py-1 pr-2 font-medium" scope="col">{T("Drill", "Drilla")}</th>
                            <th className="py-1 pr-2 font-medium" scope="col">{T("He", "Hann")}</th>
                            <th className="py-1 pr-2 font-medium" scope="col">{T("Teammates", "Liðsfélagar")}</th>
                            <th className="py-1 pr-2 font-medium" scope="col">{T("Min", "Mín")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {f.detail.map((r) => (
                            <tr key={`${r.date}-${r.drillId}`} className={r.ratio <= 0.75 ? "text-slate-900" : "text-slate-500"}>
                              <td className="py-1 pr-2 whitespace-nowrap">{dateOf(r.date)}</td>
                              <td className="py-1 pr-2">{r.drillName}</td>
                              <td className="py-1 pr-2 tabular-nums">{Math.round(r.pct)}%</td>
                              <td className="py-1 pr-2 tabular-nums">{r.teamPct}%</td>
                              <td className="py-1 pr-2 tabular-nums">{is ? r.min.toFixed(1).replace(".", ",") : r.min.toFixed(1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-1 text-[11px] text-slate-500">{T("% = of his own (or each teammate's own) match level per minute.", "% = af eigin leikjastigi hans (eða hvers liðsfélaga) á mínútu.")}</p>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <ShowDetails label={{ EN: "How it is read", IS: "Hvernig lesið er" }}>
        <div className="space-y-2 text-[13px] leading-relaxed text-slate-700">
          {d.coverage.length ? (
            <p>{T("Players with 3+ runs of a kind", "Leikmenn með 3+ keyrslur af tegund")}: {d.coverage.map((c) => `${L(CLASS_LABEL[c.cls])} ${c.readable} ${T("of", "af")} ${c.players} (${c.runs} ${T("runs", "keyrslur")})`).join(" · ")}</p>
          ) : null}
          <p>{L(d.method)}</p>
          <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {d.citations.join(", ")}</p>
        </div>
      </ShowDetails>
    </>
  );
}
