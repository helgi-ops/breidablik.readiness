"use client";

/**
 * Coach view — Retests (2026-12-07). After a player takes a test again (VALD or entered by the coach): better, the
 * same or worse than their last test, per test, for the whole team.
 *
 * Layered read: (0) one sentence for the window → (1) who got worse (with the "retest first" caveat), who got better,
 * how "the same" is decided → (2) one card per test with every player's latest vs previous, the change and the days
 * between, and the test's mark. Same rule as the player's My profile (`compareWithLast`), so both always agree.
 * Rules, not AI. Never the readiness colour; never a team ranking.
 */

import * as React from "react";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { authFetch } from "@/lib/client/authFetch";
import { dsiFmt } from "@/lib/micropulse/strengthProgramming/dsiText";
import type { RetestStatus } from "@/lib/micropulse/playerProfile/buildPlayerProfile";
import { RETEST_LABEL, RETEST_WINDOWS, type RetestRow, type RetestTest, type TeamRetests } from "@/lib/micropulse/playerProfile/teamRetests";

const CARD = "rounded-2xl bg-white shadow-card";

// A test result, not a readiness colour: worse is amber (caution), never red, and the word is always shown.
const TONE: Record<RetestStatus, string> = {
  better: "bg-emerald-50 text-[#1c7a4a]",
  likely_better: "bg-emerald-50/60 text-[#1c7a4a]",
  same: "bg-slate-100 text-slate-600",
  likely_worse: "bg-amber-50/60 text-[#9a5f12]",
  worse: "bg-amber-50 text-[#9a5f12]",
  changed: "bg-white text-slate-500 border border-slate-200",
  first: "bg-white text-slate-500 border border-dashed border-slate-300",
};

type Data = TeamRetests & { ok: true; today: string };

export default function RetestsPage() {
  const [langRaw] = useLang();
  const lang = langRaw === "IS" ? "IS" : "EN";
  const isEN = lang === "EN";
  const T = (en: string, is: string) => (isEN ? en : is);
  const [days, setDays] = React.useState<number>(RETEST_WINDOWS[0]);
  const [data, setData] = React.useState<Data | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    let off = false;
    (async () => {
      try {
        const res = await authFetch(`/api/coach/retests?lang=${lang}&days=${days}`, { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? T("Could not read the tests.", "Gat ekki lesið prófin.")); setData(null); return; }
        setErr(null);
        setData(json as Data);
      } catch {
        if (!off) setErr(T("Could not read the tests.", "Gat ekki lesið prófin."));
      }
    })();
    return () => { off = true; };
    // T is derived from lang, which is a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, days]);

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
      <div>
        <Link href="/coach/assessments" className="text-[12px] text-slate-500 hover:text-slate-800">← {T("Assessments", "Mælingar")}</Link>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-slate-900">{T("Retests", "Endurpróf")}</h1>
        <p className="mt-1 max-w-2xl text-[13.5px] text-slate-600">
          {T("When a player takes a test again: better, the same or worse than their last test.",
            "Þegar leikmaður tekur próf aftur: betri, eins eða verri en í síðasta prófi.")}
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={T("Time window", "Tímabil")}>
        {RETEST_WINDOWS.map((d) => (
          <button key={d} type="button" aria-pressed={days === d} onClick={() => { setData(null); setDays(d); }}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${days === d ? "bg-[#2740e6] text-white" : "bg-white text-slate-700 shadow-card hover:bg-slate-50"}`}>
            {d === 365 ? T("Last 12 months", "Síðustu 12 mánuði") : T(`Last ${d} days`, `Síðustu ${d} daga`)}
          </button>
        ))}
      </div>

      {err ? <p className="text-[13px] text-[#a83e28]">{err}</p> : null}
      {!data && !err ? <p className="text-[13px] text-slate-500">{T("Reading the tests…", "Les prófin…")}</p> : null}

      {data ? (
        <>
          {/* (0) + (1) */}
          <section className={`${CARD} p-4 md:p-5`}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Rules compare — not AI", "Reglur bera saman — ekki AI")}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{data.verdict}</p>
            {data.facts.length ? (
              <ul className="mt-2 space-y-1.5 text-[13.5px] text-slate-700">
                {data.facts.map((f, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {data.notTested > 0 && data.tests.length ? (
              <p className="mt-2 text-[12px] text-slate-500">
                {T(`${data.notTested} active player${data.notTested === 1 ? "" : "s"} took no test in this window.`,
                  `${data.notTested} virkir leikmenn tóku ekkert próf á þessu tímabili.`)}
              </p>
            ) : null}
          </section>

          {/* (2) One card per test. */}
          {data.tests.map((t) => <TestCard key={t.key} t={t} lang={lang} today={data.today} />)}
        </>
      ) : null}
    </div>
  );
}

function TestCard({ t, lang, today }: { t: RetestTest; lang: "EN" | "IS"; today: string }) {
  const isEN = lang === "EN";
  const { dm } = dsiFmt(lang, today);
  const chips = (["worse", "likely_worse", "better", "likely_better", "same", "changed", "first"] as RetestStatus[]).filter((s) => t.counts[s] > 0);
  return (
    <section className={`${CARD} p-4 md:p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-slate-900">{t.name}</h2>
        <span className="text-[12px] text-slate-500">{isEN ? "Latest" : "Síðast"} {dm(t.latestDate)}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {chips.map((s) => (
          <span key={s} className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${TONE[s]}`}>
            {t.counts[s]} {(isEN ? RETEST_LABEL[s].en : RETEST_LABEL[s].is).toLowerCase()}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-snug text-slate-500">{t.markLine}</p>
      <ul className="mt-2 divide-y divide-slate-100">
        {t.rows.map((r) => <Row key={r.playerId} r={r} lang={lang} dm={dm} />)}
      </ul>
    </section>
  );
}

function Row({ r, lang, dm }: { r: RetestRow; lang: "EN" | "IS"; dm: (iso: string | null) => string }) {
  const isEN = lang === "EN";
  const detail = r.previous
    ? isEN
      ? `${r.change}${r.pct ? ` (${r.pct})` : ""} · was ${r.previous.value} on ${dm(r.previous.date)} · ${r.days} days between`
      : `${r.change}${r.pct ? ` (${r.pct})` : ""} · var ${r.previous.value} ${dm(r.previous.date)} · ${r.days} dagar á milli`
    : isEN ? "First test: the comparison comes with the next one." : "Fyrsta próf: samanburður kemur með því næsta.";
  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-semibold text-slate-900">{r.name}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[r.status]}`}>{isEN ? RETEST_LABEL[r.status].en : RETEST_LABEL[r.status].is}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-slate-600">{detail}</p>
      </div>
      <div className="shrink-0 text-right">
        <div className="whitespace-nowrap font-[family-name:var(--font-display)] text-[15px] font-semibold tabular-nums text-slate-900">{r.latest.value}</div>
        <div className="text-[11.5px] text-slate-500">{dm(r.latest.date)}</div>
      </div>
    </li>
  );
}
