"use client";

/**
 * Strength and power, in total and per kg: one row per player with the team's middle on top, sortable by any column. Used
 * by the DSI page and by Total Player Analysis (there with the open player marked). Words from relPowerText; shown only.
 */

import * as React from "react";
import { sortPower, type PowerRow, type PowerTable, type PowerValueKey } from "@/lib/micropulse/strengthProgramming/relPower";
import { POWER_COLS, powerRead, powerValue } from "@/lib/micropulse/strengthProgramming/relPowerText";
import { RETEST_TESTS, retestCell, rowRetest } from "@/lib/micropulse/strengthProgramming/powerRetestText";
import { RETEST_TEXT_TONE } from "@/lib/micropulse/playerProfile/retestLabel";
import { dsiFmt, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";

const PER_KG: PowerValueKey[] = ["pullNkg", "jumpWkg"];

/** Under a number: better, the same or worse than the player's own last test. */
function RetestWord({ r, k, lang }: { r: PowerRow; k: PowerValueKey; lang: DsiLang }) {
  const test = RETEST_TESTS.find((x) => x.key === k);
  const x = test ? rowRetest(r, test.key) : null;
  return x ? <span className={`block whitespace-nowrap text-[11px] font-semibold ${RETEST_TEXT_TONE[x.status]}`}>{retestCell(x, lang)}</span> : null;
}

export default function RelPowerTable({ t, lang, playerId }: { t: PowerTable; lang: DsiLang; playerId?: string }) {
  const { T, L } = dsiFmt(lang);
  const [sort, setSort] = React.useState<PowerValueKey>("jumpWkg");
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-[13px]">
        <caption className="sr-only">{T("Strength and power per player, in total and per kg", "Styrkur og afl hvers leikmanns, alls og á kg")}</caption>
        <thead>
          <tr className="border-b border-slate-200 text-left text-[12px] text-slate-500">
            <th scope="col" className="sticky left-0 bg-white py-2 pr-3 font-semibold">{T("Player", "Leikmaður")}</th>
            {POWER_COLS.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort === c.key ? "descending" : "none"} className="px-2 py-2 text-right font-semibold">
                <button type="button" onClick={() => setSort(c.key)} className={`text-right hover:text-slate-900 ${sort === c.key ? "text-[#2740e6]" : ""}`} title={T("Sort highest first", "Raða, hæsta fyrst")}>
                  {L(c.label)}{sort === c.key ? " ↓" : ""}<span className="block text-[11px] font-normal text-slate-400">{c.unit}</span>
                </button>
              </th>
            ))}
            <th scope="col" className="py-2 pl-3 font-semibold">{T("Per kg, against the team", "Á kg, miðað við liðið")}</th>
          </tr>
        </thead>
        <tbody>
          {t.team && (
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th scope="row" className="sticky left-0 bg-slate-50 py-2 pr-3 text-left font-semibold">{T("The team's middle", "Miðja liðsins")}</th>
              {POWER_COLS.map((c) => <td key={c.key} className="px-2 py-2 text-right tabular-nums">{powerValue(t.team![c.key], c.key, lang)}</td>)}
              <td className="py-2 pl-3" />
            </tr>
          )}
          {sortPower(t.rows, sort).map((r) => {
            const me = r.playerId === playerId;
            return (
              <tr key={r.playerId} className={`border-b border-slate-100 ${me ? "bg-[#eef0fe]" : ""}`}>
                <th scope="row" className={`sticky left-0 whitespace-nowrap py-2 pr-3 text-left font-semibold text-slate-900 ${me ? "bg-[#eef0fe]" : "bg-white"}`}>{r.name}</th>
                {POWER_COLS.map((c) => (
                  <td key={c.key} className={`px-2 py-2 text-right tabular-nums ${PER_KG.includes(c.key) ? "font-bold text-slate-900" : "text-slate-700"}`}>{powerValue(r[c.key], c.key, lang)}<RetestWord r={r} k={c.key} lang={lang} /></td>
                ))}
                <td className="whitespace-nowrap py-2 pl-3 text-slate-600">{powerRead(r, lang)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
