"use client";

/**
 * "Test vs pitch" tab (roadmap 2027 item 7) on /coach/goal-requests: does the strength show on the pitch? Verdict →
 * the named groups (2–3 facts) → a squad map and the groups with what each usually calls for → the full table and the
 * method behind a toggle. Rules, not AI. Shown only: never the readiness colour, never a plan change.
 */

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/client/authFetch";
import {
  GROUP_FOCUS, GROUP_LABEL, MEASURE, PITCH_KEYS, TEST_KEYS, THIRD_LABEL,
  type Bi, type PitchKey, type TestKey, type TvpGroup, type TvpPlayer, type TvpTeamRead,
} from "@/lib/micropulse/testVsPitch";

export type Data = TvpTeamRead & { today: string; teamName: string | null };

const CARD = "rounded-2xl bg-white shadow-card";
const EYEBROW = "font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500";
const TOGGLE = "cursor-pointer text-[13px] font-medium text-[#2740e6]";
const ORDER: TvpGroup[] = ["gym_ahead", "pitch_ahead", "both_low", "both_high", "in_line"];
/** The two groups the page is about wear the accent; the rest stay neutral (no traffic-light colours: this is no verdict). */
const DOT: Record<TvpGroup, { fill: string; stroke: string }> = {
  gym_ahead: { fill: "#2740e6", stroke: "#2740e6" },
  pitch_ahead: { fill: "#ffffff", stroke: "#2740e6" },
  both_low: { fill: "#94a3b8", stroke: "#94a3b8" },
  both_high: { fill: "#14181c", stroke: "#14181c" },
  in_line: { fill: "#cbd5e1", stroke: "#cbd5e1" },
};
const CONF: Record<NonNullable<TvpPlayer["confidence"]>, Bi> = {
  good: { en: "good", is: "góð" }, moderate: { en: "moderate", is: "miðlungs" }, low: { en: "low", is: "lítil" },
};

export default function TestVsPitchPanel({ isEN }: { isEN: boolean }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await authFetch("/api/coach/test-vs-pitch", { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!alive) return;
        if (res.ok) setData(j as unknown as Data); else setErr(String(j.error ?? res.status));
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Failed");
      }
    })();
    return () => { alive = false; };
  }, []);
  if (err) return <p className="text-[13px] text-[#a83e28]">{err}</p>;
  if (!data) return <p className="text-[13px] text-slate-500">{T("Reading the tests and GPS…", "Les prófin og GPS…")}</p>;
  return <TestVsPitchView data={data} isEN={isEN} />;
}

/** The read itself, from data already fetched. */
export function TestVsPitchView({ data, isEN }: { data: Data; isEN: boolean }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState<string | null>(null);

  const read = data.players.filter((p) => p.group);
  const notRead = data.players.filter((p) => !p.group);
  const fmt = (v: number, d: number) => (isEN ? v.toFixed(d) : v.toFixed(d).replace(".", ","));
  /** The same read printed for the team (roadmap item 7). */
  const pdf = async () => {
    setPdfBusy(true); setPdfErr(null);
    try {
      const { downloadTestVsPitchPdf } = await import("@/components/coach/TestVsPitchPdf");
      await downloadTestVsPitchPdf(data, isEN ? "EN" : "IS");
    } catch (e) {
      setPdfErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${CARD} space-y-2 p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className={EYEBROW}>{T("Test vs pitch · rules, not AI", "Próf á móti velli · reglur, ekki gervigreind")}</p>
          {read.length ? (
            <button type="button" disabled={pdfBusy} onClick={() => void pdf()} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-800 hover:border-[#2740e6] disabled:opacity-50">
              {pdfBusy ? T("Making PDF…", "Bý til PDF…") : T("Test vs pitch (PDF)", "Próf á móti velli (PDF)")}
            </button>
          ) : null}
        </div>
        {pdfErr ? <p className="text-[12px] text-[#a83e28]">{pdfErr}</p> : null}
        <p className="font-display text-[18px] font-bold leading-snug text-slate-900">{L(data.verdict)}</p>
        {data.facts.length ? <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-slate-600">{data.facts.map((f, i) => <li key={i}>{L(f)}</li>)}</ul> : null}
        <p className="text-[12px] text-slate-500">{L(data.confidence)}</p>
      </div>

      {read.length ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className={`${CARD} self-start p-4 md:p-5`}>
            <p className={EYEBROW}>{T("The squad: tests across, pitch up", "Hópurinn: próf til hliðar, völlur upp")}</p>
            <SquadMap players={read} isEN={isEN} />
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-slate-600">
              {ORDER.filter((g) => data.counts[g]).map((g) => (
                <li key={g} className="flex items-center gap-1.5">
                  <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="4" fill={DOT[g].fill} stroke={DOT[g].stroke} strokeWidth="1.5" /></svg>
                  {L(GROUP_LABEL[g])} ({data.counts[g]})
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            {ORDER.filter((g) => g !== "in_line" && data.counts[g]).map((g) => (
              <div key={g} className={`${CARD} p-4`}>
                <p className="text-[14px] font-semibold text-slate-900">{L(GROUP_LABEL[g])}</p>
                <p className="mt-0.5 text-[12.5px] text-slate-600">{L(GROUP_FOCUS[g])}</p>
                <ul className="mt-2 divide-y divide-slate-100">
                  {read.filter((p) => p.group === g).map((p) => (
                    <li key={p.id} className="py-1.5 text-[13px]">
                      <span className="font-semibold text-slate-900">{p.name}</span>
                      {p.confidence ? <span className="ml-2 text-[11px] text-slate-500">{T("confidence", "vissa")}: {L(CONF[p.confidence])}</span> : null}
                      {p.line ? <span className="block text-[12.5px] text-slate-700">{L(p.line)}</span> : null}
                      {p.step ? <span className="block text-[12px] text-slate-500">{L(p.step)}</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {data.counts.in_line ? (
              <details className={`${CARD} p-4`}>
                <summary className="cursor-pointer text-[14px] font-semibold text-slate-900">{L(GROUP_LABEL.in_line)} ({data.counts.in_line})</summary>
                <p className="mt-1 text-[12.5px] text-slate-600">{L(GROUP_FOCUS.in_line)}</p>
                <p className="mt-1 text-[13px] text-slate-800">{read.filter((p) => p.group === "in_line").map((p) => p.name).join(", ")}</p>
              </details>
            ) : null}
          </section>
        </div>
      ) : null}

      <details className={`${CARD} p-4 md:p-5`}>
        <summary className={TOGGLE}>{T("Show every number and how it is read", "Sýna allar tölur og hvernig lesið er")}</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12.5px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("Player", "Leikmaður")}</th>
                {[...TEST_KEYS, ...PITCH_KEYS].map((k) => (
                  <th key={k} className="py-1.5 pr-3 font-medium" scope="col">{L(MEASURE[k].label)}<span className="block normal-case tracking-normal text-slate-400">{MEASURE[k].unit}</span></th>
                ))}
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("Read", "Lestur")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...read, ...notRead].map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="py-1.5 pr-3 font-semibold text-slate-900">{p.name}</td>
                  {[...TEST_KEYS, ...PITCH_KEYS].map((k) => {
                    const m = p.measures[k as TestKey | PitchKey];
                    return (
                      <td key={k} className="py-1.5 pr-3 tabular-nums text-slate-800">
                        {m ? <>{fmt(m.value, MEASURE[k].digits)}{m.third ? <span className="block text-[11px] text-slate-500">{L(THIRD_LABEL[m.third])}</span> : null}
                          <span className="block text-[10.5px] text-slate-400">{m.date ?? (m.n != null ? T(`${m.n} sessions`, `${m.n} æfingar`) : "")}</span></> : <span className="text-slate-300">—</span>}
                      </td>
                    );
                  })}
                  <td className="py-1.5 pr-3 text-slate-700">{p.group ? L(GROUP_LABEL[p.group]) : <span className="text-slate-500">{p.missing ? L(p.missing) : "—"}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed text-slate-700">
          <p>{T("Read together: jump power → hardest acceleration, pull strength → hardest braking, jump power → top speed.", "Lesið saman: stökkkraftur → snarpasta hröðun, togstyrkur → snarpasta hemlun, stökkkraftur → hámarkshraði.")}</p>
          <p>{L(data.method)}</p>
          <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {data.citations.join(", ")}</p>
        </div>
      </details>
    </div>
  );
}

/** Each read player at (test place, pitch place), with the squad thirds drawn. Names on the two groups the page is about. */
function SquadMap({ players, isEN }: { players: TvpPlayer[]; isEN: boolean }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  const W = 320, H = 300, P = 34;
  const x = (v: number) => P + (v / 100) * (W - P - 10);
  const y = (v: number) => H - P - (v / 100) * (H - P - 10);
  const first = (n: string) => n.split(" ")[0];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full max-w-[420px]" role="img" aria-label={T("Squad map: tests across, pitch up", "Kort af hópnum: próf til hliðar, völlur upp")}>
      {[100 / 3, 200 / 3].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(100)} stroke="#e2e8f0" strokeDasharray="4 4" />
          <line x1={x(0)} x2={x(100)} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeDasharray="4 4" />
        </g>
      ))}
      <rect x={x(0)} y={y(100)} width={x(100) - x(0)} height={y(0) - y(100)} fill="none" stroke="#cbd5e1" />
      <text x={x(100)} y={y(0) + 4} dy="1em" textAnchor="end" fontSize="10" fill="#64748b">{T("stronger in tests →", "sterkari í prófum →")}</text>
      <text x={x(0) - 6} y={y(100)} textAnchor="end" fontSize="10" fill="#64748b" transform={`rotate(-90 ${x(0) - 6} ${y(100)})`} dy="-0.2em">{T("more on the pitch →", "meira á vellinum →")}</text>
      {/* The two corners the page is about: tests ahead (bottom right) and pitch ahead (top left). */}
      <rect x={x(200 / 3)} y={y(100 / 3)} width={x(100) - x(200 / 3)} height={y(0) - y(100 / 3)} fill="#2740e6" opacity="0.05" />
      <rect x={x(0)} y={y(100)} width={x(100 / 3) - x(0)} height={y(200 / 3) - y(100)} fill="#2740e6" opacity="0.05" />
      <text x={x(200 / 3) + 4} y={y(100 / 3) + 11} fontSize="9.5" fill="#2740e6">{T("tests ahead", "prófin á undan")}</text>
      <text x={x(0) + 4} y={y(200 / 3) - 5} fontSize="9.5" fill="#2740e6">{T("pitch ahead", "völlurinn á undan")}</text>
      {players.map((p) => {
        if (p.testRank == null || p.pitchRank == null || !p.group) return null;
        const named = p.group === "gym_ahead" || p.group === "pitch_ahead";
        return (
          <g key={p.id}>
            <circle cx={x(p.testRank)} cy={y(p.pitchRank)} r={named ? 5.5 : 4.5} fill={DOT[p.group].fill} stroke={DOT[p.group].stroke} strokeWidth="1.8">
              <title>{p.name}</title>
            </circle>
            {named ? <text x={x(p.testRank) + 8} y={y(p.pitchRank) + 3.5} fontSize="10.5" fill="#14181c">{first(p.name)}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}
