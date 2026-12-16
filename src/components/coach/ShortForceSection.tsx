"use client";

/**
 * "How much of the strength comes in a short time" on the Jump vs strength (DSI) page: the team's headline, four groups by
 * clear gap with names, then one row per player behind "Show details". All words from imtpShortText; rules, not AI; shown only.
 */

import ShowDetails from "@/components/common/ShowDetails";
import type { DsiOverview } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import { dsiFmt, dsiShortNames, type DsiLang } from "@/lib/micropulse/strengthProgramming/dsiText";
import { SHORT_GROUPS } from "@/lib/micropulse/strengthProgramming/imtpShortTime";
import { SHORT_GROUP_TEXT, shortChange, shortConfidence, shortHeadline, shortLine, shortMethod, shortRows } from "@/lib/micropulse/strengthProgramming/imtpShortText";

export default function ShortForceSection({ o, lang }: { o: DsiOverview; lang: DsiLang }) {
  const team = o.shortTeam;
  if (!team) return null;
  const { T, L, nN, dm } = dsiFmt(lang, o.today);
  const names = dsiShortNames(o.players);
  const rows = shortRows(o);
  const at = (x: number) => `${Math.max(0, Math.min(100, x))}%`;
  return (
    <section aria-labelledby="dsi-short" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="space-y-1">
        <h3 id="dsi-short" className="font-display text-xl font-bold text-slate-900">{T("How much of the strength comes in a short time", "Hve mikið af styrknum næst á stuttum tíma")}</h3>
        <p className="text-[15px] font-semibold text-slate-900">{shortHeadline(o, lang)}</p>
        <p className="text-[13px] text-slate-500">{shortConfidence(o, lang)} {T("Shown only: it changes no session.", "Aðeins sýnt: breytir engri æfingu.")}</p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
        {SHORT_GROUPS.map((g) => {
          const ps = rows.filter((p) => p.short.group === g);
          return (
            <div key={g} className="flex flex-col gap-1 rounded-xl border border-slate-200 p-4">
              <div className="font-display text-[28px] font-extrabold leading-none text-slate-900">{ps.length}</div>
              <div className="font-semibold text-slate-900">{L(SHORT_GROUP_TEXT[g].title)}</div>
              <div className="text-[13px] text-slate-500">{L(SHORT_GROUP_TEXT[g].body)}</div>
              {ps.length > 0 && <div className="text-[13px] text-slate-700">{ps.map((p) => names.get(p.playerId) ?? p.name).join(" · ")}</div>}
            </div>
          );
        })}
      </div>
      <ShowDetails label={{ EN: "Show each player", IS: "Sýna hvern leikmann" }}>
        <p className="mb-3 text-[12px] text-slate-500">{T(
          "Bar = share of the strength at 0.2 s; the dark part = already there at 0.1 s; thin line = slowest to fastest pull; dashed line = the team's middle.",
          "Súla = hlutfall styrks við 0,2 sek.; dökki hlutinn = náðist strax við 0,1 sek.; mjó lína = hægasta til hraðasta tog; brotin lína = miðja liðsins.",
        )}</p>
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.playerId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_48px_minmax(220px,340px)]">
              <span className="truncate font-semibold text-slate-900" title={p.name}>{p.name}</span>
              <span className="relative order-3 col-span-2 h-4 rounded bg-slate-50 sm:order-none sm:col-span-1">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded bg-[#8c9bf3]" style={{ width: at(p.short.pct200) }} />
                <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded bg-[#2740e6]" style={{ width: at(p.short.pct100) }} />
                <span aria-hidden="true" className="absolute top-1/2 h-px bg-slate-900" style={{ left: at(p.short.lo200), width: at(p.short.hi200 - p.short.lo200) }} />
                <span aria-hidden="true" className="absolute inset-y-[-3px] border-l border-dashed border-slate-900" style={{ left: at(team.pct200) }} />
              </span>
              <span className="text-right font-display font-bold tabular-nums text-slate-900">{Math.round(p.short.pct200)}%</span>
              <span className="order-4 col-span-2 text-slate-600 sm:order-none sm:col-span-1">
                <span className="font-semibold text-slate-900">{L(SHORT_GROUP_TEXT[p.short.group].next)}.</span> {shortLine(p.short, team, lang)} {shortChange(p.short, lang)}
                <span className="block text-[12px] text-slate-400">
                  {T(`0.1 s: ${Math.round(p.short.pct100)}% · above body weight: ${nN(p.short.net200N)} N at 0.2 s, peak ${nN(p.short.netPeakN)} N`, `0,1 sek.: ${Math.round(p.short.pct100)}% · umfram líkamsþyngd: ${nN(p.short.net200N)} N við 0,2 sek., mest ${nN(p.short.netPeakN)} N`)}
                  {" · "}{p.short.pulls === 1 ? T("one pull only, low confidence", "aðeins eitt tog, lág vissa") : T(`${p.short.pulls} pulls (${Math.round(p.short.lo200)}–${Math.round(p.short.hi200)}%)`, `${p.short.pulls} tog (${Math.round(p.short.lo200)}–${Math.round(p.short.hi200)}%)`)}
                  {" · "}{dm(p.imtpTestDate)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] text-slate-500">{shortMethod(o, lang)}</p>
        <p className="mt-1 text-[12px] text-slate-500">{T("Evidence: ", "Heimildir: ")}{o.shortEvidence}</p>
      </ShowDetails>
    </section>
  );
}
