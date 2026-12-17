"use client";

/** "Worth a look" on the DSI page (2026-12-17): the players where DSI and the per-kg numbers point different ways. A tip
 *  for the coach, by rule, not AI; it changes no session. Nothing is drawn when there is no such player. */

import { TIP_TITLE, dsiPowerTips, tipAgainst, tipChange, tipConsider, tipHeadline, tipNote, tipWhy } from "@/lib/micropulse/strengthProgramming/dsiPowerTip";
import type { DsiOverview } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import { dsiFmt, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";

export default function DsiPowerTipCard({ o, lang }: { o: DsiOverview; lang: DsiLang }) {
  const tips = dsiPowerTips(o);
  if (!tips.length) return null;
  const { L } = dsiFmt(lang);
  return (
    <section aria-labelledby="dsi-tip" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="space-y-1">
        <h3 id="dsi-tip" className="font-display text-xl font-bold text-slate-900">{L(TIP_TITLE)}</h3>
        <p className="text-[15px] font-semibold text-slate-900">{tipHeadline(tips, lang)}</p>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-3">
        {tips.map((t) => (
          <li key={t.p.playerId} className="space-y-1 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-[13px]">
            <div className="text-[14px] font-semibold text-slate-900">{t.p.name}</div>
            <p className="text-slate-700">{tipWhy(t, o, lang)}</p>
            <p className="font-semibold text-slate-900">{tipConsider(t, lang)}</p>
            {tipAgainst(t, o, lang) && <p className="text-slate-700">{tipAgainst(t, o, lang)}</p>}
            <p className="text-[12px] text-slate-500">{tipChange(t, o, lang)}</p>
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-slate-500">{tipNote(lang)}</p>
    </section>
  );
}
