"use client";

/**
 * Coach view — Sprint testing (2026-12-08). The squad's 30 m sprint with its 10 m split on one test day.
 *
 * Layered read: (0) one sentence: who ran, the squad medians → (1) 2–3 plain facts (the cited reference group, own
 * bests, the acceleration / speed profile) + confidence → (2) the squad table (sortable), a player's history on a click,
 * and the method behind "Show details". Rules, not AI. A test result, never the readiness colour; descriptive only:
 * it steers no plan or goal (the coach's call, 2026-12-08).
 */

import * as React from "react";
import Link from "next/link";
import { useLang } from "@/lib/lang";
import { authFetch } from "@/lib/client/authFetch";
import { useInBrowser } from "@/lib/client/useInBrowser";
import {
  PROFILE_LABEL, POSITION_RESEARCH, fmtS, sprintDate, vsOwnText, vsPositionText,
  type SprintDay, type SprintDayPlayer, type SprintHistoryDay, type SprintProfile,
} from "@/lib/micropulse/sprintTesting/sprintDay";

const CARD = "rounded-2xl bg-white shadow-card";
// A training emphasis read, never a readiness colour: neutral chips with the word.
const PROFILE_TONE: Record<SprintProfile, string> = {
  acceleration: "bg-[#2740e6]/10 text-[#2740e6]",
  speed: "bg-slate-800/10 text-slate-800",
  even: "bg-slate-100 text-slate-600",
};

type Data = { ok: true; teamName: string | null; day: SprintDay; history: { playerId: string; days: SprintHistoryDay[] } | null };
type SortKey = "thirty" | "ten" | "flying" | "name";

/** The page opens on the link's test day (?date=), which the server does not know: drawn in the browser only. */
export default function SprintTestingPage() {
  return useInBrowser() ? <SprintTesting /> : null;
}

function SprintTesting() {
  const [langRaw] = useLang();
  const lang = langRaw === "IS" ? "IS" : "EN";
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const L = (b: { en: string; is: string }) => (is ? b.is : b.en);

  // A link can open a given test day (?date=, e.g. from the VALD Assessment sprint card).
  const [date, setDate] = React.useState<string | null>(() => new URLSearchParams(window.location.search).get("date"));
  const [player, setPlayer] = React.useState<string | null>(null);
  const [data, setData] = React.useState<Data | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [sort, setSort] = React.useState<SortKey>("thirty");
  const [pdfBusy, setPdfBusy] = React.useState(false);

  React.useEffect(() => {
    let off = false;
    (async () => {
      try {
        const qs = new URLSearchParams();
        if (date) qs.set("date", date);
        if (player) qs.set("player", player);
        const res = await authFetch(`/api/coach/sprint-testing?${qs}`, { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the sprint tests."); return; }
        setErr(null);
        setData(json as Data);
      } catch {
        if (!off) setErr("Could not read the sprint tests.");
      }
    })();
    return () => { off = true; };
  }, [date, player]);

  const d = data?.day ?? null;
  const rows = React.useMemo(() => {
    if (!d) return [];
    const v = (p: SprintDayPlayer) => (sort === "name" ? 0 : p[sort] ?? 99);
    return [...d.players].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : v(a) - v(b)));
  }, [d, sort]);

  const pdf = async () => {
    if (!d) return;
    setPdfBusy(true);
    try {
      const { downloadSprintTestingPdf } = await import("@/components/coach/SprintTestingPdf");
      await downloadSprintTestingPdf(d, data?.teamName ?? null, lang);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(false);
    }
  };

  const th = (key: SortKey, label: string, right = true) => (
    <th scope="col" className={`px-2 py-2 font-medium ${right ? "text-right" : "text-left"}`}>
      <button type="button" onClick={() => setSort(key)} aria-pressed={sort === key}
        className={`${sort === key ? "text-slate-900 underline underline-offset-4" : "text-slate-500 hover:text-slate-800"}`}>{label}</button>
    </th>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/coach/assessments" className="text-[12px] text-slate-500 hover:text-slate-800">← {T("Assessments", "Mælingar")}</Link>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-slate-900">{T("Sprint testing", "Sprettpróf")}</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-slate-600">
            {T("30 m sprint with the 10 m split: acceleration (0–10 m) and speed (10–30 m) from the same run.",
              "30 m sprettur með 10 m millitíma: hröðun (0–10 m) og hraði (10–30 m) úr sama hlaupi.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {d && d.testDays.length > 1 ? (
            <label className="text-[13px] text-slate-600">
              <span className="sr-only">{T("Test day", "Prófdagur")}</span>
              <select value={d.date ?? ""} onChange={(e) => { setDate(e.target.value); }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] text-slate-800">
                {d.testDays.map((x) => <option key={x} value={x}>{sprintDate(x, is)} {x.slice(0, 4)}</option>)}
              </select>
            </label>
          ) : null}
          {d?.present ? (
            <button type="button" onClick={pdf} disabled={pdfBusy}
              className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1f33c0] disabled:opacity-60">
              {pdfBusy ? T("Making PDF…", "Bý til PDF…") : T("Team PDF", "PDF fyrir liðið")}
            </button>
          ) : null}
        </div>
      </div>

      {err ? <p className="text-[13px] text-[#a83e28]">{err}</p> : null}
      {!data && !err ? <p className="text-[13px] text-slate-500">{T("Reading the sprint tests…", "Les sprettprófin…")}</p> : null}

      {d && !d.present ? (
        <section className={`${CARD} p-4 md:p-5`}>
          <p className="text-[15px] font-semibold text-slate-900">{L(d.verdict)}</p>
          <p className="mt-1 text-[13px] text-slate-600">
            {T("Times arrive with “Sync VALD” (SmartSpeed gates), or type them in on Conditioning.",
              "Tímar koma með „Sync VALD“ (SmartSpeed hlið), eða skráðu þá á Þrek-síðunni.")}
          </p>
        </section>
      ) : null}

      {d?.present ? (
        <>
          {/* (0) + (1) */}
          <section className={`${CARD} p-4 md:p-5`}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Rules compute — not AI", "Reglur reikna — ekki AI")}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
            <ul className="mt-2 space-y-1.5 text-[13.5px] text-slate-700">
              {d.facts.map((f, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden />
                  <span>{L(f)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
          </section>

          {/* (2) The squad */}
          <section className={`${CARD} p-4 md:p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-slate-900">{T("The squad", "Hópurinn")} · {d.date ? sprintDate(d.date, is) : ""}</h2>
              <span className="text-[12px] text-slate-500">{T("Click a player for their history. Click a column to sort.", "Smelltu á leikmann fyrir sögu hans. Smelltu á dálk til að raða.")}</span>
            </div>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[760px] text-[13.5px]">
                <thead className="border-b border-slate-200 text-[12px]">
                  <tr>
                    <th scope="col" className="px-2 py-2 text-right font-medium text-slate-500">#</th>
                    {th("name", T("Player", "Leikmaður"), false)}
                    {th("ten", "10 m")}
                    {th("flying", "10–30 m")}
                    {th("thirty", "30 m")}
                    <th scope="col" className="px-2 py-2 text-left font-medium text-slate-500">{T("vs own", "Miðað við eigið")}</th>
                    <th scope="col" className="px-2 py-2 text-left font-medium text-slate-500">{T("vs position", "Miðað við stöðu")}</th>
                    <th scope="col" className="px-2 py-2 text-left font-medium text-slate-500">{T("Profile", "Snið")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((p) => (
                    <React.Fragment key={p.playerId}>
                      <tr className={`cursor-pointer hover:bg-slate-50 ${player === p.playerId ? "bg-slate-50" : ""}`}
                        onClick={() => setPlayer(player === p.playerId ? null : p.playerId)}>
                        <td className="px-2 py-2 text-right tabular-nums text-slate-500">{p.rank.thirty ?? "–"}</td>
                        <td className="px-2 py-2 font-medium text-slate-900">
                          <button type="button" className="text-left hover:underline" aria-expanded={player === p.playerId}>{p.name}</button>
                          {p.source !== "SmartSpeed" ? <span className="ml-1.5 text-[11px] text-slate-500">· {p.source === "Typed in" ? T("typed in", "skráð") : p.source}</span> : null}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmtS(p.ten, is)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmtS(p.flying, is)}{p.flyingKmh ? <span className="ml-1 text-[11px] text-slate-500">{String(p.flyingKmh).replace(".", is ? "," : ".")} km/h</span> : null}</td>
                        <td className="px-2 py-2 text-right font-[family-name:var(--font-display)] font-semibold tabular-nums text-slate-900">{fmtS(p.thirty, is)}</td>
                        <td className={`px-2 py-2 text-[12.5px] ${p.vsOwn.status === "best" && p.vsOwn.real ? "text-[#1c7a4a]" : p.vsOwn.real && (p.vsOwn.changePct ?? 0) > 0 ? "text-[#9a5f12]" : "text-slate-600"}`}>{vsOwnText(p.vsOwn, is)}</td>
                        <td className={`px-2 py-2 text-[12.5px] ${p.vsPosition?.kind === "faster" ? "text-[#1c7a4a]" : p.vsPosition?.kind === "slower" ? "text-[#9a5f12]" : p.vsPosition ? "text-slate-600" : "text-slate-400"}`}
                          title={p.vsPosition ? T(`${p.vsPosition.metric} against the median of the other ${p.vsPosition.others} ${L(p.position!.label).toLowerCase()} who ran this day (+ = slower)`, `${p.vsPosition.metric} miðað við miðgildi hinna ${p.vsPosition.others} í hópnum ${L(p.position!.label)} sem hlupu þennan dag (+ = hægari)`) : undefined}>
                          {vsPositionText(p, is)}
                        </td>
                        <td className="px-2 py-2">
                          {p.profile ? (
                            <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${PROFILE_TONE[p.profile.kind]}`}
                              title={T(`10 m ${p.profile.tenPct > 0 ? "+" : ""}${p.profile.tenPct}% and 10–30 m ${p.profile.flyingPct > 0 ? "+" : ""}${p.profile.flyingPct}% vs the squad median (+ = slower)`,
                                `10 m ${p.profile.tenPct > 0 ? "+" : ""}${p.profile.tenPct}% og 10–30 m ${p.profile.flyingPct > 0 ? "+" : ""}${p.profile.flyingPct}% miðað við miðgildi hóps (+ = hægari)`)}>
                              {L(PROFILE_LABEL[p.profile.kind])}
                            </span>
                          ) : <span className="text-slate-400">–</span>}
                        </td>
                      </tr>
                      {player === p.playerId ? (
                        <tr><td colSpan={8} className="bg-slate-50 px-3 pb-3 pt-1">
                          <History p={p} days={data?.history?.playerId === p.playerId ? data.history.days : null} is={is} />
                        </td></tr>
                      ) : null}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {d.untested.length ? (
              <p className="mt-3 text-[12px] text-slate-500">{T("Not tested this day", "Ekki prófaðir þennan dag")} ({d.untested.length}): {d.untested.join(", ")}{d.untested.at(-1)?.endsWith(".") ? "" : "."}</p>
            ) : null}
          </section>

          {d.byPosition.length ? (
            <section className={`${CARD} p-4 md:p-5`}>
              <h2 className="text-[16px] font-semibold text-slate-900">{T("By position", "Eftir leikstöðu")}</h2>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[480px] text-[13.5px]">
                  <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                    <tr>
                      <th scope="col" className="px-2 py-2 text-left font-medium">{T("Group", "Hópur")}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{T("Ran", "Hlupu")}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">10 m</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">10–30 m</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">30 m</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {d.byPosition.map((g) => (
                      <tr key={g.key}>
                        <td className="px-2 py-2 font-medium text-slate-900">{L(g.label)}</td>
                        <td className="px-2 py-2 text-right tabular-nums text-slate-600">{g.n}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmtS(g.ten, is)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmtS(g.flying, is)}</td>
                        <td className="px-2 py-2 text-right font-[family-name:var(--font-display)] font-semibold tabular-nums text-slate-900">{fmtS(g.thirty, is)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[12px] text-slate-500">{T("Medians of the players who ran this day. Small groups move a lot with one player.", "Miðgildi þeirra sem hlupu þennan dag. Litlir hópar hreyfast mikið með einum leikmanni.")} {L(POSITION_RESEARCH)}</p>
            </section>
          ) : null}

          <details className={`${CARD} p-4 md:p-5`}>
            <summary className="cursor-pointer text-[14px] font-semibold text-slate-900">{T("Show details", "Sýna nánar")}</summary>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-700">
              {d.method.map((m, i) => <li key={i}>{L(m)}</li>)}
            </ul>
            <h3 className="mt-3 text-[13px] font-semibold text-slate-900">{T("Notes per player", "Athugasemdir á leikmann")}</h3>
            <ul className="mt-1 space-y-1 text-[12.5px] text-slate-600">
              {d.players.map((p) => (
                <li key={p.playerId}>
                  <span className="font-medium text-slate-800">{p.name}</span>: {p.notes ?? "–"}
                  {p.fastestTenOtherRun != null ? T(` · fastest 10 m that day ${fmtS(p.fastestTenOtherRun)} s, from another run`, ` · hraðasti 10 m þann dag ${fmtS(p.fastestTenOtherRun, true)} s, úr öðru hlaupi`) : ""}
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : null}
    </div>
  );
}

function History({ p, days, is }: { p: SprintDayPlayer; days: SprintHistoryDay[] | null; is: boolean }) {
  const T = (en: string, isText: string) => (is ? isText : en);
  if (!days) return <p className="text-[12.5px] text-slate-500">{T("Reading the history…", "Les söguna…")}</p>;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] font-semibold text-slate-900">{T(`${p.name}: every sprint test`, `${p.name}: öll sprettpróf`)}</p>
        <Link href={`/coach/force-plate?player=${p.playerId}`} className="text-[12px] text-[#2740e6] hover:underline">{T("VALD Assessment →", "VALD Assessment →")}</Link>
      </div>
      <table className="mt-1 w-full text-[12.5px]">
        <thead className="text-slate-500">
          <tr>
            <th className="py-1 text-left font-medium">{T("Day", "Dagur")}</th>
            <th className="py-1 text-right font-medium">10 m</th>
            <th className="py-1 text-right font-medium">10–30 m</th>
            <th className="py-1 text-right font-medium">30 m</th>
            <th className="py-1 pl-3 text-left font-medium">{T("vs the test before", "Miðað við prófið á undan")}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((h) => (
            <tr key={h.date} className="border-t border-slate-200/70">
              <td className="py-1">{sprintDate(h.date, is)} {h.date.slice(0, 4)}{h.source !== "SmartSpeed" ? <span className="text-slate-500"> · {h.source === "Typed in" ? T("typed in", "skráð") : h.source}</span> : null}</td>
              <td className="py-1 text-right tabular-nums">{fmtS(h.ten, is)}</td>
              <td className="py-1 text-right tabular-nums">{fmtS(h.flying, is)}</td>
              <td className="py-1 text-right font-semibold tabular-nums">{fmtS(h.thirty, is)}</td>
              <td className="py-1 pl-3 text-slate-600">
                {h.changePct == null ? T("First test", "Fyrsta próf") : `${h.changePct > 0 ? "+" : ""}${is ? String(h.changePct).replace(".", ",") : h.changePct}%${h.real ? "" : T(" (within test noise)", " (innan prófskekkju)")}`}
                {h.best && days.length > 1 ? <span className="ml-1.5 font-medium text-[#1c7a4a]">{T("own best", "eigið besta")}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
