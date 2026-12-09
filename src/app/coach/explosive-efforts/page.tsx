"use client";

/**
 * Coach view — Explosive Efforts (Load Intelligence → Explosive).
 *
 * Catapult's Explosive Efforts count, read three ways: the last training session against the squad's usual training
 * day, each player against his own usual day (and his matches once they carry the count), and the drills that
 * produced them — SSG and possession games first. Layered read (docs/explainability-first.md): one verdict with its
 * confidence → plain facts, the session trend and the drill kinds → per-player / per-drill tables and the method
 * behind "Behind the numbers". Shown, not judged; never the readiness colour. Rules only, no AI.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import PagePurpose from "@/components/coach/PagePurpose";
import { KIND_LABEL, EXPLOSIVE_CITATIONS, type DrillKind } from "@/lib/micropulse/explosiveEfforts";
import type { ExplosiveReport } from "@/lib/micropulse/explosiveEfforts/report";
import { TREND_WORD, TREND_CITATIONS, MIN_SESSION_DAYS, type ExplosiveTrend } from "@/lib/micropulse/explosiveEfforts/acwr";

type Bi = { en: string; is: string };
const KIND_BAR: Record<DrillKind, string> = { ssg: "bg-[#2740e6]", possession: "bg-[#5b6ff0]", other: "bg-slate-400" };
const BAND: Record<"above" | "usual" | "below", { word: Bi; chip: string }> = {
  above: { word: { en: "Above the usual day", is: "Yfir venjulegum degi" }, chip: "bg-[#e6e9fc] text-[#2740e6]" },
  usual: { word: { en: "About a usual day", is: "Eins og venjulegur dagur" }, chip: "bg-slate-100 text-slate-700" },
  below: { word: { en: "Below the usual day", is: "Undir venjulegum degi" }, chip: "bg-amber-50 text-amber-800" },
};
const TREND_TONE: Record<"low" | "in_line" | "rising" | "spike", string> = {
  low: "text-slate-500", in_line: "text-slate-700", rising: "text-amber-800", spike: "text-[#a83e28]",
};
const LEVEL: Record<"high" | "moderate" | "low", Bi> = { high: { en: "High", is: "Há" }, moderate: { en: "Moderate", is: "Miðlungs" }, low: { en: "Low", is: "Lág" } };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function ExplosiveEffortsPage() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const dm = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return IS ? `${d}.${m}.` : `${d} ${MON[m - 1]}`; };
  const nf = (x: number | null | undefined, d = 1) => (x == null ? "—" : IS ? String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",") : String(Math.round(x * 10 ** d) / 10 ** d));

  const [days, setDays] = React.useState(42);
  const [state, setState] = React.useState<{ key: number; report: ExplosiveReport | null; err: string | null } | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      let report: ExplosiveReport | null = null; let err: string | null = null;
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch(`/api/coach/explosive-efforts?days=${days}`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const j = await res.json();
        if (!res.ok) err = j.error ?? "Failed"; else report = j.report as ExplosiveReport;
      } catch (e) { err = e instanceof Error ? e.message : "Network error"; }
      if (!cancelled) setState({ key: days, report, err });
    })();
    return () => { cancelled = true; };
  }, [days]);
  const loading = state?.key !== days;
  const r = state?.report ?? null;

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{T("Explosive efforts", "Sprengiátök")}</h2>
        <PagePurpose en="see how many explosive efforts the squad gets, from which drills, and who is off his usual day" is="sjá hve mörg sprengiátök hópurinn fær, úr hvaða æfingum, og hver er frá sínum venjulega degi" />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ee-days" className="text-xs font-semibold text-slate-500">{T("Window", "Tímabil")}</label>
        <select id="ee-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
          {[28, 42, 84].map((d) => <option key={d} value={d}>{T(`Last ${d} days`, `Síðustu ${d} dagar`)}</option>)}
        </select>
      </div>
    </div>
  );
  const shell = (body: React.ReactNode) => <div className="space-y-5 px-4 py-6 sm:px-6">{header}{body}</div>;

  if (loading) return shell(<div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{T("Loading…", "Sæki…")}</div>);
  if (state?.err) return shell(<div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{state.err}</div>);
  if (!r) return null;
  if (r.state === "no_data") return shell(<div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{L(r.verdict)}</div>);

  const maxMean = Math.max(1, ...r.sessions.map((s) => s.mean));
  const maxRate = Math.max(0.01, ...r.kinds.map((k) => k.perMin ?? 0));
  const games = r.kinds.filter((k) => k.kind !== "other");
  const gamesShare = games.reduce((s, k) => s + (k.share ?? 0), 0);
  const topDrill = r.drills.find((d) => d.perMin != null && (d.minutes ?? 0) >= 3) ?? null;
  const flagged = r.players.filter((p) => p.flag);
  const jumps = r.players.filter((p) => p.trend.band === "spike" || p.trend.band === "rising");
  const trendReady = r.players.filter((p) => p.trend.state === "ok").length;
  const pctTxt = (x: number) => `${x > 0 ? "+" : ""}${x}%`;
  const trendCell = (t: ExplosiveTrend) => {
    if (t.state === "building") return <span className="text-slate-400">{T(`${t.sessionDays28} of ${MIN_SESSION_DAYS} days`, `${t.sessionDays28} af ${MIN_SESSION_DAYS} dögum`)}</span>;
    if (t.state === "stale") return <span className="text-slate-400">{T("No session this week", "Engin æfing í vikunni")}</span>;
    if (t.state === "no_data" || t.band == null || t.ratio == null) return "—";
    return <span className={`font-semibold ${TREND_TONE[t.band]}`}>{nf(t.ratio, 2)}×<span className="block text-[11px] font-normal">{L(TREND_WORD[t.band])}</span></span>;
  };

  const panels: { id: string; title: string; hint: string; body: React.ReactNode }[] = [
    {
      id: "players", title: T("Per player", "Hver leikmaður"), hint: T(`${r.players.length} players · last training day, his usual day, this week, matches`, `${r.players.length} leikmenn · síðasti æfingadagur, venjulegur dagur, vikan, leikir`),
      body: (
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500"><tr className="text-right">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Last training day", "Síðasti æfingadagur")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("His usual day", "Venjulegur dagur")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("% of usual", "% af venjulegu")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Last 7 days", "Síðustu 7 dagar")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold" title={T("7-day ÷ 28-day weighted average (acute:chronic)", "7 daga ÷ 28 daga vegið meðaltal (bráð:langvinnt)")}>{T("Recent vs usual weeks", "Nýlegt vs venjulegar vikur")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("vs last week", "vs síðustu viku")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Match", "Leikur")}</th>
            </tr></thead>
            <tbody>
              {r.players.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 text-right tabular-nums">
                  <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-800">{p.name}</th>
                  <td className="px-3 py-2 font-semibold text-slate-900">{p.last == null ? "—" : nf(p.last, 0)}<span className="font-normal text-slate-400">{p.lastDate ? ` · ${dm(p.lastDate)}` : ""}</span>{p.lastB2 != null && p.lastB3 != null && <div className="text-[11px] font-normal text-slate-500">B2 {nf(p.lastB2, 0)} · B3 {nf(p.lastB3, 0)}</div>}</td>
                  <td className="px-3 py-2 text-slate-600">{p.usual == null ? <span className="text-slate-400">{T(`${p.usualSessions} of 3 days`, `${p.usualSessions} af 3 dögum`)}</span> : nf(p.usual)}</td>
                  <td className={`px-3 py-2 font-semibold ${p.flag === "high" ? "text-[#2740e6]" : p.flag === "low" ? "text-amber-800" : "text-slate-700"}`}>{p.pct == null ? "—" : `${p.pct}%`}</td>
                  <td className="px-3 py-2 text-slate-700">{nf(p.week, 0)}<span className="text-slate-400"> · {p.weekSessions}</span></td>
                  <td className="px-3 py-2">{trendCell(p.trend)}{p.trend.counterfactual && <div className="mt-0.5 max-w-[260px] whitespace-normal text-left text-[11px] font-normal text-slate-500">{L(p.trend.counterfactual)}</div>}</td>
                  <td className="px-3 py-2 text-slate-700">{p.trend.weekPct == null ? <span className="text-slate-400">—</span> : pctTxt(p.trend.weekPct)}</td>
                  <td className="px-3 py-2 text-slate-600">{p.matchRef == null ? "—" : `${nf(p.matchRef)}${p.pctOfMatch != null ? ` · ${p.pctOfMatch}%` : ""}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: "drills", title: T("Drills — most per minute first", "Æfingar — flest á mínútu fyrst"), hint: T("Per player in each drill · warm-ups and matches left out", "Á leikmann í hverri æfingu · upphitun og leikir ekki taldir"),
      body: (
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500"><tr className="text-right">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Drill", "Æfing")}</th>
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Kind", "Tegund")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Date", "Dags.")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Minutes", "Mínútur")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Per player", "Á leikmann")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Per minute", "Á mínútu")}</th>
            </tr></thead>
            <tbody>
              {r.drills.map((d, i) => (
                <tr key={`${d.date}-${d.label}-${i}`} className="border-t border-slate-100 text-right tabular-nums">
                  <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-800">{d.label}</th>
                  <td className="px-3 py-2 text-left">{d.kind === "other" ? <span className="text-slate-500">{L(KIND_LABEL.other)}</span> : <span className="rounded bg-[#e6e9fc] px-1.5 py-0.5 text-[11px] font-bold text-[#2740e6]">{L(KIND_LABEL[d.kind])}</span>}</td>
                  <td className="px-3 py-2 text-slate-500">{dm(d.date)}</td>
                  <td className="px-3 py-2 text-slate-600">{nf(d.minutes)}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{nf(d.perPlayer)}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{nf(d.perMin, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: "method", title: T("How it is calculated", "Hvernig þetta er reiknað"), hint: T("Method and sources", "Aðferð og heimildir"),
      body: (
        <div className="space-y-2 text-[13px] text-slate-700">
          <p>{L(r.method)}</p>
          <p className="text-slate-500">{T("Sources: ", "Heimildir: ")}{[...EXPLOSIVE_CITATIONS, ...TREND_CITATIONS].join(" · ")}</p>
        </div>
      ),
    },
  ];

  return shell(
    <>
      {/* (0) Verdict */}
      <section aria-labelledby="ee-verdict" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap">
          <div className="min-w-0 flex-[999_1_520px] space-y-3 p-6">
            {r.last?.band && <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${BAND[r.last.band].chip}`}>{L(BAND[r.last.band].word)}</span>}
            <h3 id="ee-verdict" className="font-display text-2xl font-bold leading-snug tracking-tight text-slate-900">{L(r.verdict)}</h3>
            <p className="text-sm text-slate-500">{T("Catapult's own count. Shown, not judged — no study gives a target number.", "Talning Catapult sjálfs. Sýnt, ekki dæmt — engin rannsókn gefur markmið.")}</p>
          </div>
          <div className="flex flex-[1_1_240px] flex-col gap-2 border-t border-slate-100 bg-slate-50/60 p-6 text-[13px] sm:border-l sm:border-t-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">{T("Confidence", "Vissa")}</div>
            <div className="font-display text-2xl font-extrabold text-slate-900">{L(LEVEL[r.confidence.level])}</div>
            <p className="text-slate-600">{L(r.confidence.note)}</p>
          </div>
        </div>
      </section>

      {/* (1) Facts */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
        {r.last && (
          <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
            <div className="font-display text-[32px] font-extrabold leading-none text-slate-900">{nf(r.last.mean)}</div>
            <div className="font-semibold text-slate-900">{T("Per player, last session", "Á leikmann, síðasta æfing")}</div>
            <div className="text-[13px] text-slate-500">{dm(r.last.date)} · {r.last.players} {T("players", "leikmenn")}{r.last.usual != null ? T(` · usual ${nf(r.last.usual)}`, ` · venjulega ${nf(r.last.usual)}`) : ""}</div>
            {(r.last.b2 != null || r.last.perMin != null) && (
              <div className="text-[13px] text-slate-500" title={T("B2 = medium, B3 = high — the same split as OpenField's Explosive Efforts B2-3 chart", "B2 = miðlungs, B3 = mikil — sama skipting og Explosive Efforts B2-3 grafið í OpenField")}>
                {r.last.b2 != null && r.last.b3 != null ? `B2 ${nf(r.last.b2)} · B3 ${nf(r.last.b3)}` : ""}
                {r.last.perMin != null ? `${r.last.b2 != null ? " · " : ""}${nf(r.last.perMin, 2)} ${T("per min", "á mín")}` : ""}
              </div>
            )}
          </div>
        )}
        {games.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
            <div className="font-display text-[32px] font-extrabold leading-none text-[#2740e6]">{gamesShare}%</div>
            <div className="font-semibold text-slate-900">{T("From SSG and possession", "Úr SSG og halda bolta")}</div>
            <div className="text-[13px] text-slate-500">{T("of the drills' explosive efforts", "af sprengiátökum æfinganna")}</div>
          </div>
        )}
        {topDrill && (
          <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
            <div className="font-display text-[32px] font-extrabold leading-none text-slate-900">{nf(topDrill.perMin, 2)}<span className="text-lg text-slate-500">/{T("min", "mín")}</span></div>
            <div className="font-semibold text-slate-900">{T("Most per minute", "Flest á mínútu")}</div>
            <div className="text-[13px] text-slate-500">{topDrill.label} · {dm(topDrill.date)}</div>
          </div>
        )}
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
          <div className="font-display text-[32px] font-extrabold leading-none text-slate-900">{flagged.length}</div>
          <div className="font-semibold text-slate-900">{T("Players off their usual day", "Leikmenn frá venjulegum degi")}</div>
          <div className="text-[13px] text-slate-500">{flagged.length ? flagged.map((p) => `${p.name.split(" ")[0]} ${p.pct}%`).join(" · ") : T("140% or 60% of his own usual day", "140% eða 60% af eigin venjulegum degi")}</div>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
          <div className={`font-display text-[32px] font-extrabold leading-none ${jumps.length ? "text-[#a83e28]" : "text-slate-900"}`}>{trendReady ? jumps.length : "—"}</div>
          <div className="font-semibold text-slate-900">{T("Recent weeks jumping", "Síðustu vikur að hækka hratt")}</div>
          <div className="text-[13px] text-slate-500">{!trendReady
            ? T(`Builds after ${MIN_SESSION_DAYS} session days in 28`, `Myndast eftir ${MIN_SESSION_DAYS} æfingadaga á 28`)
            : jumps.length ? jumps.map((p) => `${p.name.split(" ")[0]} ${nf(p.trend.ratio, 2)}×`).join(" · ") : T("Above 1.3× his usual weeks", "Yfir 1,3× venjulegum vikum")}</div>
        </div>
      </div>

      {/* (1) Trend + drill kinds */}
      <div className="flex flex-wrap gap-4">
        <section aria-labelledby="ee-trend" className="min-w-0 flex-[999_1_520px] space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="ee-trend" className="font-display text-xl font-bold text-slate-900">{T("Each session", "Hver æfing")}</h3>
            <span className="text-xs text-slate-500">{T("Squad mean per player", "Meðaltal á leikmann")}{r.last?.usual != null ? T(` · line = usual day (${nf(r.last.usual)})`, ` · lína = venjulegur dagur (${nf(r.last.usual)})`) : ""}</span>
          </div>
          <div className="relative">
            {r.last?.usual != null && <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-slate-400" style={{ bottom: `${(r.last.usual / maxMean) * 160 + 22}px` }} />}
            <ul className="flex h-[214px] items-end gap-1.5 overflow-x-auto pt-2" aria-label={T("Explosive efforts per session", "Sprengiátök á æfingu")}>
              {r.sessions.map((s) => (
                <li key={s.date} className="flex min-w-[34px] max-w-[72px] flex-1 flex-col items-center justify-end gap-1" title={`${dm(s.date)} · ${nf(s.mean)} · ${s.players} ${T("players", "leikmenn")}${s.isMatch ? ` · ${T("match", "leikur")}` : ""}`}>
                  <span className="text-[11px] font-semibold tabular-nums text-slate-700">{nf(s.mean, 0)}</span>
                  <div className={`w-full rounded-t ${s.isMatch ? "bg-[#7a5cc4]" : "bg-[#2740e6]"}`} style={{ height: `${Math.max(2, (s.mean / maxMean) * 160)}px` }} />
                  <span className="text-[10px] text-slate-500">{dm(s.date)}</span>
                </li>
              ))}
            </ul>
          </div>
          {r.sessions.some((s) => s.isMatch) && <p className="text-xs text-slate-500"><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#7a5cc4] align-middle" />{T("Match day", "Leikdagur")}</p>}
        </section>

        <section aria-labelledby="ee-kinds" className="min-w-0 flex-[1_1_320px] space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="ee-kinds" className="font-display text-xl font-bold text-slate-900">{T("By drill kind", "Eftir tegund æfingar")}</h3>
          {r.kinds.length ? (
            <ul className="space-y-3.5">
              {r.kinds.map((k) => (
                <li key={k.kind} className="space-y-1.5">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900">{L(KIND_LABEL[k.kind])} <span className="font-normal text-slate-500">· {k.drills} {k.drills === 1 ? T("drill", "æfing") : T("drills", "æfingar")} · {k.share ?? "—"}%</span></span>
                    <span className="font-display font-bold tabular-nums text-slate-900">{nf(k.perMin, 2)}<span className="text-xs font-normal text-slate-500">/{T("min", "mín")}</span></span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${KIND_BAR[k.kind]}`} style={{ width: `${((k.perMin ?? 0) / maxRate) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-600">{T("No drill periods with the count yet.", "Engir æfingakaflar með talningunni enn.")}</p>}
          <p className="text-xs text-slate-500">{T("Per player per minute in the drill. % = share of the drills' explosive efforts.", "Á leikmann á mínútu í æfingunni. % = hlutur af sprengiátökum æfinganna.")}</p>
        </section>
      </div>

      {r.facts.length > 0 && (
        <ul className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
          {r.facts.map((f, i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />{L(f)}</li>)}
        </ul>
      )}

      {/* (2) Behind the numbers */}
      <section aria-labelledby="ee-details" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-6 py-4"><h3 id="ee-details" className="font-display text-xl font-bold text-slate-900">{T("Behind the numbers", "Á bak við tölurnar")}</h3></div>
        {panels.map((p) => {
          const isOpen = open === p.id;
          return (
            <div key={p.id} className="border-b border-slate-100 last:border-b-0">
              <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} aria-controls={`ee-panel-${p.id}`} className="flex min-h-14 w-full items-center justify-between gap-3 px-6 py-3 text-left hover:bg-slate-50/60">
                <span className="flex flex-col gap-0.5"><span className="text-[15px] font-semibold text-slate-900">{p.title}</span><span className="text-[13px] text-slate-500">{p.hint}</span></span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#2740e6]">{isOpen ? T("Hide", "Fela") : T("Show", "Sýna")}<ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" /></span>
              </button>
              {isOpen && <div id={`ee-panel-${p.id}`} className="px-6 pb-6">{p.body}</div>}
            </div>
          );
        })}
      </section>
    </>,
  );
}
