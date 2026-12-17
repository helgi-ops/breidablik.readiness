"use client";

/**
 * One player's "why" on the Jump vs strength (DSI) page: the jump's force against the pull's force on one scale, then
 * the rule's own words (dsiText.dsiPlayerWhy) — where they sit, what the heavy lift does, what would change it, and the
 * two tests behind it. Rule-written, not AI.
 */

import type { DsiOverview, DsiOverviewPlayer } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import { dsiFmt, dsiPlayerWhy, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";
import { TIP_LABEL, dsiPowerTipFor, tipLine } from "@/lib/micropulse/strengthProgramming/dsiPowerTip";
import { RETEST_TITLE, retestPlayerLines, shareRetestLine } from "@/lib/micropulse/strengthProgramming/powerRetestText";
import { shortChange, shortLine } from "@/lib/micropulse/strengthProgramming/imtpShortText";
import { DSI_TIER_STYLE } from "@/components/coach/dsiTierStyle";

export default function DsiPlayerWhy({ p, o, lang }: { p: DsiOverviewPlayer; o: DsiOverview; lang: DsiLang }) {
  const w = dsiPlayerWhy(p, o, lang);
  if (!w || !p.tier) return null;
  const { T, L, nN } = dsiFmt(lang);
  const tip = dsiPowerTipFor(p, o);
  const row = o.power.rows.find((r) => r.playerId === p.playerId);
  const retests = row ? [...retestPlayerLines(row, lang), shareRetestLine(row, lang)].filter(Boolean) : [];
  const bar = (label: string, value: number | null, pct: number, cls: string) => (
    <div className="grid items-center gap-2 text-[12px]" style={{ gridTemplateColumns: "minmax(84px,110px) minmax(0,1fr) auto" }}>
      <span className="text-slate-600">{label}</span>
      <span className="h-3 rounded bg-slate-100"><span className={`block h-3 rounded ${cls}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} /></span>
      <span className="tabular-nums text-slate-700">{nN(value)} N</span>
    </div>
  );
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-[13px]">
      <div className="space-y-1.5">
        {bar(T("Pull (IMTP)", "Tog (IMTP)"), p.imtpPeakForceN, 100, "bg-slate-400")}
        {bar(T("Jump (CMJ)", "Stökk (CMJ)"), p.cmjPeakForceN, w.sharePct, DSI_TIER_STYLE[p.tier].dot)}
      </div>
      <p className="font-semibold text-slate-900">{w.headline}</p>
      <ul className="space-y-1 text-slate-700">
        {w.lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      {p.short && o.shortTeam && <p className="text-slate-700"><span className="font-semibold text-slate-900">{T("In a short time: ", "Á stuttum tíma: ")}</span>{shortLine(p.short, o.shortTeam, lang)} {shortChange(p.short, lang)}</p>}
      {retests.length > 0 && (
        <div className="text-slate-700">
          <p className="font-semibold text-slate-900">{L(RETEST_TITLE)}</p>
          <ul className="space-y-0.5">{retests.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      )}
      {tip && <p className="text-slate-700"><span className="font-semibold text-slate-900">{L(TIP_LABEL)}</span>{tipLine(tip, o, lang)}</p>}
      <div className="space-y-0.5 border-t border-slate-200 pt-2 text-[12px] text-slate-500">
        {w.tests.map((l, i) => <div key={i}>{l}</div>)}
        <div><span className="font-semibold text-slate-700">{T("Confidence", "Vissa")}:</span> {w.confidence.text}</div>
      </div>
    </div>
  );
}
