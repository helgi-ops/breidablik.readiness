"use client";

/**
 * "Why it played …" — one run of a drill taken apart (2026-12-15, drillIntensity/why.ts): what decided its type, how the
 * running came about, the sets and players behind it, the space against the team's other drills, and what would have
 * changed it. The plain sentences show at once; the sums, the drills side by side and every player sit behind
 * "Show the sums". Rules, not AI. Shown, not judged. `DrillWhyPoints` + `DrillWhySums` are the same read without the
 * card, for the Post-Training page (one per drill of the session).
 */
import * as React from "react";
import ShowDetails from "@/components/common/ShowDetails";
import { ssgDay, type SsgRun } from "@/lib/micropulse/ssgHistory";
import { STIMULUS_LABEL, type Bi, type StimulusPlayer } from "@/lib/micropulse/drillIntensity/stimulus";
import { pitchSizeText } from "@/lib/micropulse/pitchSession/ssgPitch";
import { WHY_METHOD, type DrillWhy, type WhyPoint, type WhyRun, type WhySum } from "@/lib/micropulse/drillIntensity/why";
import { IMA_GPS_METHOD } from "@/lib/micropulse/drillIntensity/imaGps";
import { ImaGpsRun } from "@/components/coach/ImaGpsCards";

const SUM_LABEL: Record<WhySum["key"], { en: string; is: string; digits: number; unit: string }> = {
  ima: { en: "Hard movements a minute (IMA)", is: "Kröftugar hreyfingar á mínútu (IMA)", digits: 1, unit: "" },
  dist: { en: "Distance, m a minute (pace)", is: "Vegalengd, m á mínútu (hraði)", digits: 0, unit: "" },
  share: { en: "High-speed share of the distance", is: "Hlutfall háhraða af vegalengd", digits: 1, unit: "%" },
  hsr: { en: "High-speed running, m a minute", is: "Háhraðahlaup, m á mínútu", digits: 1, unit: "" },
  fmpRun: { en: "Fast running in a line, seconds a minute (FMP)", is: "Hratt hlaup í beinni línu, sekúndur á mínútu (FMP)", digits: 1, unit: "" },
  fmpDyn: { en: "Sharp speed changes and turns, seconds a minute (FMP)", is: "Snarpar hraðabreytingar og stefnubreytingar, sekúndur á mínútu (FMP)", digits: 1, unit: "" },
};

export default function DrillWhyCard({ runs, is, names, renderPlayers }: { runs: SsgRun[]; is: boolean; names: Record<string, string>; renderPlayers: (rows: StimulusPlayer[]) => React.ReactNode }) {
  const withWhy = runs.filter((r): r is SsgRun & { why: DrillWhy } => !!r.why);
  const [picked, setPicked] = React.useState<string | null>(null);
  if (!withWhy.length) return null;
  const run = withWhy.find((r) => r.date === picked) ?? withWhy[0];
  const w = run.why;
  const lang = is ? "is" : "en";
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const type = L(STIMULUS_LABEL[w.type]).toLowerCase();

  return (
    <section className="rounded-2xl bg-white p-4 shadow-card md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-slate-900">
          {T(`Why it played ${type}`, `Hvers vegna það spilaðist sem ${type}`)} <span className="font-normal text-slate-500">· {ssgDay(w.date, lang)}</span>
        </h2>
        {withWhy.length > 1 ? (
          <div role="group" aria-label={T("Which run", "Hvaða keyrsla")} className="flex flex-wrap gap-1.5">
            {withWhy.map((r) => (
              <button key={r.date} type="button" aria-pressed={r.date === run.date} onClick={() => setPicked(r.date)}
                className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${r.date === run.date ? "bg-[#2740e6] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                {ssgDay(r.date, lang)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p className="mt-2 text-[15px] font-medium leading-relaxed text-slate-900">{L(w.headline)}</p>
      {w.imaGps ? <ImaGpsRun d={w.imaGps} is={is} names={names} /> : null}
      <DrillWhyPoints why={w} is={is} skip={w.imaGps ? "imaGps" : undefined} />
      <DrillWhySums why={w} is={is} renderPlayers={renderPlayers} />
    </section>
  );
}

/** The plain sentences: hard movements, running, sets and players, the space, the run before, what would change it. */
export function DrillWhyPoints({ why: w, is, skip }: { why: DrillWhy; is: boolean; /** A point already shown above. */ skip?: WhyPoint["key"] }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  return (
    <>
      <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
        {w.points.filter((p) => p.key !== skip).map((p) => (
          <div key={p.key} className="grid gap-x-4 gap-y-0.5 py-2.5 md:grid-cols-[170px_minmax(0,1fr)]">
            <dt className="text-[13px] font-semibold text-slate-900">{L(p.label)}</dt>
            <dd className="max-w-[80ch] text-[13.5px] leading-relaxed text-slate-700">{L(p.text)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[12px] leading-relaxed text-slate-500"><span className="font-semibold">{is ? "Vissa" : "Confidence"}:</span> {L(w.confidence)}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-slate-500"><span className="font-semibold">{is ? "Það sem þetta sýnir ekki" : "What this can't tell"}:</span> {L(w.blind)}</p>
    </>
  );
}

/** Behind "Show the sums": the drill against the matches, the runs side by side, every player (when given). */
export function DrillWhySums({ why: w, is, renderPlayers }: { why: DrillWhy; is: boolean; renderPlayers?: (rows: StimulusPlayer[]) => React.ReactNode }) {
  const lang = is ? "is" : "en";
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const n = (v: number | null, d: number, unit = "") => { if (v == null) return "—"; const s = v.toFixed(d); return `${is ? s.replace(".", ",") : s}${unit}`; };
  return (
      <ShowDetails label={{ EN: "Show the sums", IS: "Sýna útreikninginn" }}>
        <div className="space-y-5">
          <div>
            <h3 className="text-[13.5px] font-semibold text-slate-900">{T("The drill against the players' matches", "Drillið á móti leikjum leikmannanna")}</h3>
            <p className="text-[12px] text-slate-500">{T("Per player, per minute. The type is read from hard movements (IMA: accelerations, braking and changes of direction, medium and high) and high-speed running, weighed the same; their % is the mean of each player's own %. The FMP rows are shown only.", "Á leikmann, á mínútu. Gerðin er lesin úr kröftugum hreyfingum (IMA: hraðaaukningar, hemlanir og stefnubreytingar, miðlungs og miklar) og háhraðahlaupi, sem vega jafnt; % þar er meðaltal af eigin % hvers leikmanns. FMP-línurnar eru aðeins sýndar.")}</p>
            <div className="mt-1 overflow-x-auto">
              <table className="w-full min-w-[440px] max-w-[640px] text-[12.5px]">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th scope="col" className="py-1 pr-2 text-left font-medium"><span className="sr-only">{T("Measure", "Mæling")}</span></th>
                    <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Drill", "Drill")}</th>
                    <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Match", "Leikur")}</th>
                    <th scope="col" className="py-1 text-right font-medium">{T("% of match", "% af leik")}</th>
                  </tr>
                </thead>
                <tbody>
                  {w.sums.map((s) => {
                    const m = SUM_LABEL[s.key];
                    return (
                      <tr key={s.key} className="border-b border-slate-50 text-slate-700">
                        <td className="py-1 pr-2">{is ? m.is : m.en}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{n(s.drill, m.digits, m.unit)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{n(s.match, m.digits, m.unit)}</td>
                        <td className="py-1 text-right font-medium tabular-nums text-slate-900">{s.pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {w.runs.length > 1 ? (
            <div>
              <h3 className="text-[13.5px] font-semibold text-slate-900">{T("Side by side", "Hlið við hlið")}</h3>
              <p className="text-[12px] text-slate-500">{T("This run, the run before and the team's other drills on about the same space per player (latest run of each).", "Þessi keyrsla, keyrslan á undan og önnur drill liðsins á álíka plássi á leikmann (síðasta keyrsla hvers).")}</p>
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[820px] text-[12.5px]">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Drill", "Drill")}</th>
                      <th scope="col" className="py-1 pr-2 text-left font-medium">{T("Type", "Gerð")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Pitch", "Völlur")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("m² / player", "m² / leikm.")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Sets × min", "Sett × mín")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("Hard IMA, % of match", "Kröftugt IMA, % af leik")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("m / min", "m / mín")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("High-speed share", "Hlutf. háhraða")}</th>
                      <th scope="col" className="py-1 pr-2 text-right font-medium">{T("HSR, % of match", "Háhr., % af leik")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.runs.map((r: WhyRun) => (
                      <tr key={`${r.who}|${r.drillId}|${r.date}`} className={`border-b border-slate-50 ${r.who === "this" ? "bg-[#f4f6ff] font-medium text-slate-900" : "text-slate-700"}`}>
                        <td className="py-1 pr-2">
                          {r.code ?? r.name}{r.format ? ` · ${r.format}` : ""}
                          <span className="block text-[10.5px] font-normal text-slate-500">{ssgDay(r.date, lang)}{r.who === "before" ? ` · ${T("the run before", "keyrslan á undan")}` : ""}</span>
                        </td>
                        <td className="py-1 pr-2">{r.type ? L(STIMULUS_LABEL[r.type]) : "—"}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{pitchSizeText(r.lengthM, r.widthM, r.transferAreas) ?? "—"}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{n(r.areaPerPlayer, 0)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{r.sets} × {n(r.setMin, 1)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{r.imaPct == null ? "—" : `${r.imaPct}%`}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{n(r.dist, 0)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{n(r.hsrShare, 1, "%")}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">{r.hsrPct == null ? "—" : `${r.hsrPct}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {renderPlayers && w.players.length ? (
            <div>
              <h3 className="text-[13.5px] font-semibold text-slate-900">{T("Every player, all his sets", "Hver leikmaður, öll settin hans")}</h3>
              {renderPlayers(w.players)}
            </div>
          ) : null}

          <p className="text-[12.5px] leading-relaxed text-slate-600">{L(WHY_METHOD)}{w.imaGps ? ` ${L(IMA_GPS_METHOD)}` : ""}</p>
        </div>
      </ShowDetails>
  );
}
