"use client";

/**
 * IMA against GPS on the Drill intensity page (2026-12-16, drillIntensity/imaGps.ts).
 * `ImaGpsDrills`: what GPS alone could not tell between the drills, what each sensor sees and misses, and every drill on
 * a map of the two (across = hard movements, up = high-speed running) with the type's own lines.
 * `ImaGpsRun`: one run — the plain read, the two side by side, and the players who are high on one side only.
 * Rules, not AI. Shown, not judged: one colour, no traffic light.
 */
import * as React from "react";
import { ssgDay } from "@/lib/micropulse/ssgHistory";
import { IMA_HIGH_PCT, LOCO_HSR_PCT, MIXED_HSR_PCT, STIMULUS_LABEL, type Bi } from "@/lib/micropulse/drillIntensity/stimulus";
import { SENSES, SIDE_LABEL, type DrillDot, type DrillsImaGps, type RunImaGps, type Sides } from "@/lib/micropulse/drillIntensity/imaGps";

export function ImaGpsDrills({ d, is, onOpen }: { d: DrillsImaGps; is: boolean; onOpen: (id: string) => void }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  return (
    <section className="rounded-2xl bg-white p-4 shadow-card md:p-5">
      <h2 className="text-[16px] font-semibold text-slate-900">{T("IMA against GPS: what the difference says", "IMA á móti GPS: hvað munurinn segir")}</h2>
      <p className="mt-2 text-[15px] font-medium leading-relaxed text-slate-900">{L(d.verdict)}</p>
      <Plain items={d.facts.map(L)} />
      <div className="mt-4 grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <DrillMap dots={d.dots} is={is} onOpen={onOpen} />
        <dl className="space-y-4">
          {SENSES.map((x) => (
            <div key={x.key}>
              <dt className="text-[13.5px] font-semibold text-slate-900">{L(x.name)}</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-slate-700"><span className="font-medium text-slate-900">{T("Shows", "Sýnir")}:</span> {L(x.sees)}</dd>
              <dd className="mt-1 text-[13px] leading-relaxed text-slate-700"><span className="font-medium text-slate-900">{T("Misses", "Missir af")}:</span> {L(x.misses)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Plain({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed text-slate-700">
      {items.map((x) => <li key={x} className="flex gap-2"><span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden /><span className="max-w-[85ch]">{x}</span></li>)}
    </ul>
  );
}

const PAD = { l: 40, r: 14, t: 28, b: 42 };
const R = 5;
type Box = { x0: number; y0: number; x1: number; y1: number };
const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Every drill as a dot. Names are written where they fit (coded drills first); the rest are read by pointing or tabbing. */
function DrillMap({ dots, is, onOpen }: { dots: DrillDot[]; is: boolean; onOpen: (id: string) => void }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const ref = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(620);
  const [on, setOn] = React.useState<string | null>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((es) => { const x = es[0]?.contentRect.width; if (x) setW(Math.round(x)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const h = w < 480 ? 340 : 380;
  const top = (xs: number[], least: number) => Math.max(least, Math.ceil((Math.max(...xs) * 1.06) / 25) * 25);
  const xMax = top(dots.map((d) => d.imaPct), 250), yMax = top(dots.map((d) => d.hsrPct), 100);
  const X = (v: number) => PAD.l + (v / xMax) * (w - PAD.l - PAD.r);
  const Y = (v: number) => h - PAD.b - (v / yMax) * (h - PAD.t - PAD.b);
  const step = xMax > 300 ? 100 : 50;
  const ticks = (max: number, by: number) => Array.from({ length: Math.floor(max / by) + 1 }, (_, i) => i * by);

  const zones: Array<{ t: Bi; x: number; y: number; end?: boolean }> = [
    { t: STIMULUS_LABEL.locomotive, x: PAD.l + 8, y: PAD.t + 16 },
    { t: STIMULUS_LABEL.mixed, x: w - PAD.r - 6, y: PAD.t + 16, end: true },
    { t: STIMULUS_LABEL.light, x: PAD.l + 8, y: Y(MIXED_HSR_PCT) + 15 },
    { t: STIMULUS_LABEL.mechanical, x: w - PAD.r - 6, y: h - PAD.b - 8, end: true },
  ];

  // Written names: beside the dot, else under or over it; left out when they would cover another name, dot or zone.
  const wide = (s: string) => s.length * 6.9 + 4;
  const taken: Box[] = [
    ...dots.map((d) => ({ x0: X(d.imaPct) - R, y0: Y(d.hsrPct) - R, x1: X(d.imaPct) + R, y1: Y(d.hsrPct) + R })),
    ...zones.map((z) => { const n = wide(L(z.t)); return { x0: z.end ? z.x - n : z.x, x1: z.end ? z.x : z.x + n, y0: z.y - 12, y1: z.y + 3 }; }),
  ];
  const names: Array<{ id: string; text: string; x: number; y: number }> = [];
  // On a phone only the coded drills are named.
  const order = dots.filter((d) => d.coded || w >= 480).sort((a, b) => Number(b.coded) - Number(a.coded) || b.imaPct + b.hsrPct - a.imaPct - a.hsrPct);
  for (const d of order) {
    const cx = X(d.imaPct), cy = Y(d.hsrPct), n = wide(d.label);
    for (const [x, y] of [[cx + 9, cy + 4], [cx - 9 - n, cy + 4], [cx - n / 2, cy - 10], [cx - n / 2, cy + 18]]) {
      const b = { x0: x - 1, x1: x + n + 1, y0: y - 10, y1: y + 3 };
      if (b.x0 < PAD.l || b.x1 > w - 2 || b.y0 < 0 || b.y1 > h - PAD.b || taken.some((t) => hits(b, t))) continue;
      taken.push(b); names.push({ id: d.id, text: d.label, x, y });
      break;
    }
  }

  const cur = dots.find((d) => d.id === on) ?? null;
  return (
    <figure className="min-w-0">
      <figcaption className="text-[13px] font-semibold text-slate-900">{T("Every drill on both sides, % of the players' own matches", "Hvert drill á báðum hliðum, % af leikjum leikmannanna sjálfra")}</figcaption>
      <div ref={ref} className="relative mt-1">
        <svg width={w} height={h} className="block max-w-full" role="group" aria-label={T("Map of the drills: hard movements across, high-speed running up", "Kort af drillunum: kröftugar hreyfingar til hliðar, háhraðahlaup upp")}>
          {ticks(yMax, 50).map((v) => (
            <g key={`y${v}`}>
              <line x1={PAD.l} x2={w - PAD.r} y1={Y(v)} y2={Y(v)} stroke="#eceae4" />
              <text x={PAD.l - 6} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="#64748b">{v}%</text>
            </g>
          ))}
          {ticks(xMax, step).map((v) => <text key={`x${v}`} x={X(v)} y={h - PAD.b + 16} textAnchor={v === xMax ? "end" : "middle"} fontSize={11} fill="#64748b">{v}%</text>)}
          <text x={w - PAD.r} y={h - 6} textAnchor="end" fontSize={11.5} fill="#475569">{T("Hard movements (IMA) →", "Kröftugar hreyfingar (IMA) →")}</text>
          <text x={0} y={13} fontSize={11.5} fill="#475569">{T("↑ High-speed running (GPS)", "↑ Háhraðahlaup (GPS)")}</text>
          {/* The type's own lines. Between 35% and 55% running it is mixed whatever the IMA. */}
          <g stroke="#94a3b8" strokeDasharray="4 3">
            <line x1={X(IMA_HIGH_PCT)} x2={X(IMA_HIGH_PCT)} y1={Y(yMax)} y2={Y(LOCO_HSR_PCT)} />
            <line x1={X(IMA_HIGH_PCT)} x2={X(IMA_HIGH_PCT)} y1={Y(MIXED_HSR_PCT)} y2={Y(0)} />
            <line x1={PAD.l} x2={X(IMA_HIGH_PCT)} y1={Y(LOCO_HSR_PCT)} y2={Y(LOCO_HSR_PCT)} />
            <line x1={PAD.l} x2={w - PAD.r} y1={Y(MIXED_HSR_PCT)} y2={Y(MIXED_HSR_PCT)} />
          </g>
          {zones.map((z) => <text key={z.t.en} x={z.x} y={z.y} textAnchor={z.end ? "end" : "start"} fontSize={11.5} fontWeight={600} fill="#94a3b8">{L(z.t)}</text>)}
          {names.map((n) => <text key={n.id} x={n.x} y={n.y} fontSize={11.5} fill="#14181c" stroke="#fff" strokeWidth={3} paintOrder="stroke">{n.text}</text>)}
          {dots.map((d) => (
            <g key={d.id} role="button" tabIndex={0} className="cursor-pointer outline-none"
              aria-label={`${d.name}: IMA ${d.imaPct}%, ${T("high-speed running", "háhraðahlaup")} ${d.hsrPct}%`}
              onClick={() => onOpen(d.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(d.id); } }}
              onMouseEnter={() => setOn(d.id)} onMouseLeave={() => setOn(null)} onFocus={() => setOn(d.id)} onBlur={() => setOn(null)}>
              <circle cx={X(d.imaPct)} cy={Y(d.hsrPct)} r={13} fill="transparent" />
              <circle cx={X(d.imaPct)} cy={Y(d.hsrPct)} r={on === d.id ? R + 2 : R} fill="#2740e6" stroke="#fff" strokeWidth={2} />
            </g>
          ))}
        </svg>
        {cur ? (
          <div role="status" className="pointer-events-none absolute z-10 w-[210px] rounded-lg bg-slate-900 px-3 py-2 text-[12px] leading-snug text-white shadow-lg"
            style={{ left: Math.max(0, Math.min(w - 210, X(cur.imaPct) - 105)), ...(Y(cur.hsrPct) > 130 ? { bottom: h - Y(cur.hsrPct) + 12 } : { top: Y(cur.hsrPct) + 14 }) }}>
            <span className="block font-semibold">{cur.name}</span>
            <span className="block">{cur.type ? L(STIMULUS_LABEL[cur.type]) : "—"}</span>
            <span className="block">IMA {cur.imaPct}% · {T("high-speed running", "háhraðahlaup")} {cur.hsrPct}%</span>
            {cur.mPerIma != null ? <span className="block">{T(`A hard movement every ${Math.round(cur.mPerIma)} m`, `Kröftug hreyfing á hverja ${Math.round(cur.mPerIma)} m`)}</span> : null}
            <span className="block text-slate-300">{cur.runs} {cur.runs === 1 ? T("run", "keyrsla") : T("runs", "keyrslur")} · {T("last", "síðast")} {ssgDay(cur.lastDate, is ? "is" : "en")}</span>
          </div>
        ) : null}
      </div>
      <p className="mt-1 text-[12px] text-slate-500">
        {T(`100% = as in a match. The broken lines are where the type changes (IMA ${IMA_HIGH_PCT}%, running ${MIXED_HSR_PCT}% and ${LOCO_HSR_PCT}%; between those two it is mixed). Each dot is the mean of the drill's runs; click it to see why. All numbers are in the table below.`,
          `100% = eins og í leik. Brotnu línurnar eru þar sem gerðin breytist (IMA ${IMA_HIGH_PCT}%, hlaup ${MIXED_HSR_PCT}% og ${LOCO_HSR_PCT}%; þar á milli er blandað). Hver punktur er meðaltal keyrslna drillsins; smelltu til að sjá hvers vegna. Allar tölur eru í töflunni fyrir neðan.`)}
      </p>
    </figure>
  );
}

export function ImaGpsRun({ d, is, names }: { d: RunImaGps; is: boolean; names: Record<string, string> }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const groups = (["ima", "both", "gps", "neither"] as Array<keyof Sides>).filter((k) => d.sides[k].length);
  return (
    <div className="mt-3 rounded-xl bg-[#f4f6ff] p-3.5">
      <h3 className="text-[14px] font-semibold text-slate-900">{T("IMA against GPS: what the difference says", "IMA á móti GPS: hvað munurinn segir")}</h3>
      <p className="mt-1 max-w-[85ch] text-[13.5px] leading-relaxed text-slate-800">{L(d.lead)}</p>
      <Plain items={d.facts.map(L)} />
      <div className="mt-3 grid gap-x-8 gap-y-4 lg:grid-cols-2">
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead className="border-b border-slate-300 text-slate-600">
              <tr>
                <th scope="col" className="py-1 pr-2 text-left font-medium"><span className="sr-only">{T("Question", "Spurning")}</span></th>
                <th scope="col" className="py-1 pr-2 text-left font-semibold text-slate-900">{T("IMA: hard movements", "IMA: kröftugar hreyfingar")}</th>
                <th scope="col" className="py-1 text-left font-semibold text-slate-900">{T("GPS: high-speed running", "GPS: háhraðahlaup")}</th>
              </tr>
            </thead>
            <tbody>
              {d.rows.map((r) => (
                <tr key={r.label.en} className="border-b border-slate-200/70 align-top text-slate-800">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-600">{L(r.label)}</th>
                  <td className="py-1.5 pr-3 tabular-nums">{L(r.ima)}</td>
                  <td className="py-1.5 tabular-nums">{L(r.gps)}</td>
                </tr>
              ))}
              {d.mPer ? (
                <tr className="align-top text-slate-800">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-600">{T("Both in one number", "Bæði í einni tölu")}</th>
                  <td colSpan={2} className="py-1.5 tabular-nums">{T(`A hard movement every ${Math.round(d.mPer.drill)} m`, `Kröftug hreyfing á hverja ${Math.round(d.mPer.drill)} m`)}{d.mPer.match != null ? T(`, in a match every ${Math.round(d.mPer.match)} m`, `, í leik á hverja ${Math.round(d.mPer.match)} m`) : ""}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {groups.length ? (
          <div className="min-w-0">
            <p className="border-b border-slate-300 py-1 text-[12.5px] font-semibold text-slate-900">{T("Which players were high on which side", "Hvaða leikmenn voru háir hvoru megin")}</p>
            <dl>
              {groups.map((k) => (
                <div key={k} className="border-b border-slate-200/70 py-1.5 text-[12.5px] last:border-b-0">
                  <dt className="text-slate-600">{L(SIDE_LABEL[k])} <span className="font-semibold tabular-nums text-slate-900">· {d.sides[k].length}</span></dt>
                  <dd className="text-slate-800">{d.sides[k].map((id) => names[id] ?? T("Player", "Leikmaður")).join(", ")}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-1 text-[11.5px] text-slate-500">{T(`High = hard movements ${IMA_HIGH_PCT}% or more, high-speed running ${LOCO_HSR_PCT}% or more, of his own match level.`, `Mikið = kröftugar hreyfingar ${IMA_HIGH_PCT}% eða meira, háhraðahlaup ${LOCO_HSR_PCT}% eða meira, af eigin leikstigi.`)}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
