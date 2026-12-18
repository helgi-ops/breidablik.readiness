"use client";

/**
 * "Other clubs' drills" on /coach/ssg (?view=pool, roadmap 2027 item 10): the form and measured dose of drills from
 * other clubs that share. Verdict → 2 facts → the table → terms and method behind a toggle. Rules, not AI. Shown only.
 */
import ShowDetails from "@/components/common/ShowDetails";
import { KIND_LABEL, TYPE_LABEL, type Bi, type PoolRead } from "@/lib/micropulse/drillPool";

const CARD = "rounded-2xl bg-white shadow-card";

export default function DrillPoolView({ d, L, T }: { d: PoolRead; L: (b: Bi) => string; T: (en: string, isText: string) => string }) {
  const dash = <span className="text-slate-300">—</span>;
  return (
    <>
      <section className={`${CARD} p-4 md:p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Other clubs' drills · form and measured dose only · rules compute — not AI", "Drillur annarra félaga · aðeins form og mældur skammtur · reglur reikna — ekki AI")}</p>
        <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-slate-700">{d.facts.map((f, i) => <li key={i}>{L(f)}</li>)}</ul>
        <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
      </section>

      {d.entries.length ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <h2 className="text-[16px] font-semibold text-slate-900">{T("The drills", "Drillurnar")} <span className="font-normal text-slate-500">· {d.entries.length}</span></h2>
          <p className="mt-0.5 text-[12px] text-slate-500">{T("Running and hard movements = per minute, % of the players' own match.", "Hlaup og harðar hreyfingar = á mínútu, % af eigin leik leikmannanna.")}</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-slate-500">
                  {[T("Kind", "Tegund"), T("Players", "Leikmenn"), T("Pitch", "Völlur"), T("m²/player", "m²/leikm."), T("Min", "Mín"), T("Sets", "Sett"), T("Runs", "Keyrslur"), T("Played as", "Spilaðist sem"), T("Running", "Hlaup"), T("Hard mov.", "Harðar hr.")].map((h) => (
                    <th key={h} className="py-1.5 pr-3 font-medium" scope="col">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.entries.map((e, i) => (
                  <tr key={i} className={e.yours ? "text-slate-500" : "text-slate-800"}>
                    <td className="py-1.5 pr-3">{L(KIND_LABEL[e.kind])}{e.sizeClass ? ` · ${e.sizeClass}` : ""}{e.yours ? <span className="ml-1.5 rounded bg-slate-100 px-1 text-[11px]">{T("yours", "þín")}</span> : null}</td>
                    <td className="py-1.5 pr-3">{e.players ?? dash}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{e.pitch ?? dash}{e.transferAreas && e.transferAreas > 1 ? ` ×${e.transferAreas}` : ""}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.areaPerPlayer ?? dash}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.minPerRun ?? dash}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.sets ?? dash}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.runs}</td>
                    <td className="py-1.5 pr-3">{e.type ? L(TYPE_LABEL[e.type]) : dash}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.hsrPct != null ? `${e.hsrPct}%` : dash}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{e.imaPct != null ? `${e.imaPct}%` : dash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <ShowDetails label={{ EN: "Terms and how it is read", IS: "Skilmálar og hvernig lesið er" }}>
        <div className="space-y-2 text-[13px] leading-relaxed text-slate-700">
          <p><span className="font-semibold">{T("Terms", "Skilmálar")} ({d.termsVersion}):</span> {L(d.terms)}</p>
          <p>{L(d.method)}</p>
          <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {d.citations.join(", ")}</p>
        </div>
      </ShowDetails>
    </>
  );
}
