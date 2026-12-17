"use client";

/** "Strength and power: in total and per kg" on the DSI page: the answer, plain facts, the table the coach asked for
 *  (2026-12-17), and the method behind "Show details". All words from relPowerText; rules, not AI; shown only. */

import ShowDetails from "@/components/common/ShowDetails";
import RelPowerTable from "@/components/coach/RelPowerTable";
import type { PowerTable } from "@/lib/micropulse/strengthProgramming/relPower";
import { POWER_TITLE, powerConfidence, powerFacts, powerHeadline, powerMethod } from "@/lib/micropulse/strengthProgramming/relPowerText";
import { RETEST_TITLE, retestMethod, retestTeamLines } from "@/lib/micropulse/strengthProgramming/powerRetestText";
import { dsiFmt, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";

export default function RelPowerSection({ t, lang }: { t: PowerTable; lang: DsiLang }) {
  if (!t.rows.length) return null;
  const { T, L } = dsiFmt(lang);
  const retests = retestTeamLines(t, lang);
  return (
    <section aria-labelledby="dsi-power" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="space-y-1">
        <h3 id="dsi-power" className="font-display text-xl font-bold text-slate-900">{L(POWER_TITLE)}</h3>
        <p className="text-[15px] font-semibold text-slate-900">{powerHeadline(lang)}</p>
        <p className="text-[13px] text-slate-500">{powerConfidence(t, lang)} {T("Shown only: it changes no session.", "Aðeins sýnt: breytir engri æfingu.")}</p>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-[13px] text-slate-700">{powerFacts(t, lang).map((f) => <li key={f}>{f}</li>)}</ul>
      {retests.length > 0 && (
        <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <h4 className="text-[14px] font-semibold text-slate-900">{L(RETEST_TITLE)}</h4>
          <ul className="space-y-1 text-[13px] text-slate-700">{retests.map((x) => <li key={x.key}><span className="font-semibold text-slate-900">{x.head}</span> {x.body}</li>)}</ul>
        </div>
      )}
      <RelPowerTable t={t} lang={lang} />
      <ShowDetails label={{ EN: "How it is worked out", IS: "Hvernig þetta er reiknað" }}>
        <p className="text-[12px] text-slate-500">{powerMethod(lang)}</p>
        {retests.length > 0 && <p className="mt-1 text-[12px] text-slate-500">{retestMethod(t, lang)}</p>}
        <p className="mt-1 text-[12px] text-slate-500">{T("Evidence: ", "Heimildir: ")}{t.evidence}</p>
      </ShowDetails>
    </section>
  );
}
