"use client";

/**
 * Coach view — DSI on one page (Strength Training → Jump vs strength).
 *
 * Every active player's jump ÷ strength-test ratio (Dynamic Strength Index: CMJ peak force ÷ IMTP peak force), their
 * third in the team and what the daily session does with it on a heavy day. Same read as the session (dsiOverview →
 * dsiRule), so this page can never disagree with the heavy lift a player got. Layered read
 * (docs/explainability-first.md): verdict + confidence → three plain facts and the ladder → raw forces, dates and the
 * method behind "Behind the numbers". Tap a player on the ladder for the plain "why" (DsiPlayerWhy). Every sentence comes
 * from dsiText.ts, so the screen and the PDF word the rule the same way. Descriptive — nothing here changes a session.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import PagePurpose from "@/components/coach/PagePurpose";
import { testAgeDays, type DsiOverview, type DsiOverviewPlayer, type DsiPlayerStatus } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import type { DsiSessionTier } from "@/lib/micropulse/strengthProgramming/dsiRule";
import {
  DSI_GROUPS, DSI_MISSING, DSI_NO_READ, DSI_SCOPE_LINE, dsiConfidence, dsiCounterfactual, dsiDoesWhat, dsiExceptionWord,
  dsiExceptions, dsiFmt, dsiMethodText, dsiShortNames, dsiVerdict,
} from "@/lib/micropulse/strengthProgramming/dsiText";
import { DSI_TIER_STYLE } from "@/components/coach/dsiTierStyle";
import DsiPlayerWhy from "@/components/coach/DsiPlayerWhy";
import ShortForceSection from "@/components/coach/ShortForceSection";
import RelPowerSection from "@/components/coach/RelPowerSection";
import DsiPowerTipCard from "@/components/coach/DsiPowerTipCard";
import { shareLine, shareNote, unitNote } from "@/lib/micropulse/strengthProgramming/imtpShortText";

// Not a readiness colour: the thirds are a training emphasis, so they use the cobalt family, never green/amber/red.
const TIER = DSI_TIER_STYLE;

export default function DsiPage() {
  const [langRaw] = useLang();
  const lang = langRaw === "IS" ? "IS" : "EN";
  const { L, T, n2, nN, n1 } = dsiFmt(lang);
  const rfdLine = (p: DsiOverviewPlayer) => p.imtpRfd100Ns == null ? null
    : T(`Force rise 0–0.1 s (RFD): ${nN(p.imtpRfd100Ns)} N/s`, `Kraftaukning 0–0,1 s (RFD): ${nN(p.imtpRfd100Ns)} N/s`);

  const [state, setState] = React.useState<{ o: DsiOverview | null; teamName: string | null; err: string | null } | null>(null);
  const [ai, setAi] = React.useState<{ sig: string; text: string } | null>(null);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiErr, setAiErr] = React.useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [pdfErr, setPdfErr] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [why, setWhy] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      let o: DsiOverview | null = null; let teamName: string | null = null; let err: string | null = null;
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch("/api/coach/dsi", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const j = await res.json();
        if (!res.ok) err = j.error ?? "Failed"; else { o = j.overview as DsiOverview; teamName = (j.teamName as string | null) ?? null; }
      } catch (e) { err = e instanceof Error ? e.message : "Network error"; }
      if (!cancelled) setState({ o, teamName, err });
    })();
    return () => { cancelled = true; };
  }, []);

  const header = (
    <div className="min-w-0 space-y-1.5">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{T("Jump vs strength (DSI)", "Stökk vs styrkur (DSI)")}</h2>
      <PagePurpose en="see who should move the heavy lift faster and who should lift heavier, from the jump and strength tests" is="sjá hver á að hreyfa þungu lyftuna hraðar og hver á að lyfta þyngra, út frá stökk- og styrkprófum" />
    </div>
  );
  const shell = (body: React.ReactNode) => <div className="space-y-5 px-4 py-6 sm:px-6">{header}{body}</div>;

  if (!state) return shell(<div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{T("Loading…", "Sæki…")}</div>);
  if (state.err) return shell(<div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{state.err}</div>);
  const o = state.o;
  if (!o) return null;
  const { dm } = dsiFmt(lang, o.today);
  const short = dsiShortNames(o.players);
  const first = (p: DsiOverviewPlayer) => short.get(p.playerId) ?? p.name;

  // The AI text belongs to one language and one read: a new language or new tests hide it until asked again.
  const aiSig = `${lang}|${o.today}|${o.squadN}|${o.effects.lighter}|${o.effects.heavier}|${o.cutoffs?.lower ?? ""}|${o.cutoffs?.upper ?? ""}`;
  const aiNow = ai && ai.sig === aiSig ? ai.text : null;
  const explain = async () => {
    setAiBusy(true); setAiErr(null);
    try {
      const { data: { session } } = await getSupabaseClient().auth.getSession();
      const res = await fetch("/api/coach/dsi/explain", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ lang }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.summary) throw new Error(j.error ?? T("Could not write the explanation.", "Tókst ekki að skrifa útskýringuna."));
      setAi({ sig: aiSig, text: String(j.summary) });
    } catch (e) {
      setAiErr(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  };
  const pdf = async () => {
    setPdfBusy(true); setPdfErr(null);
    try {
      const { downloadDsiPdf } = await import("@/components/coach/DsiPdf");
      await downloadDsiPdf(o, state.teamName, lang, aiNow);
    } catch (e) {
      setPdfErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(false);
    }
  };

  const read = o.players.filter((p) => p.tier);
  const missing = o.players.filter((p) => !p.tier);
  const byTier = (t: DsiSessionTier) => read.filter((p) => p.tier === t);
  const rfdRows = o.players.filter((p) => p.imtpRfd100Ns != null && p.imtpRfd100Ns > 0).sort((a, b) => b.imtpRfd100Ns! - a.imtpRfd100Ns!);
  const rfdMax = Math.max(1, ...rfdRows.map((p) => p.imtpRfd100Ns!));

  const verdict = dsiVerdict(o, lang);
  const conf = dsiConfidence(o, lang);

  // Ladder geometry: ratios on one axis, the two cut-offs as lines.
  const ratios = read.map((p) => p.ratio!);
  const lo = Math.min(...ratios, o.cutoffs?.lower ?? Infinity) - 0.03;
  const hi = Math.max(...ratios, o.cutoffs?.upper ?? -Infinity) + 0.03;
  const pos = (x: number) => `${((x - lo) / Math.max(0.01, hi - lo)) * 100}%`;

  const doesWhat = (p: DsiOverviewPlayer) => dsiDoesWhat(p, o, lang);
  const counterfactual = (p: DsiOverviewPlayer) => dsiCounterfactual(p, o, lang);
  const exceptions = (t: DsiSessionTier) => dsiExceptions(o, t);
  const exceptionWord = (p: DsiOverviewPlayer) => dsiExceptionWord(p, o, lang);
  const factCard = (t: DsiSessionTier, title: string, body: string) => {
    const ex = exceptions(t);
    const ps = byTier(t).filter((p) => !ex.includes(p));
    return (
      <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 rounded-full ${TIER[t].dot}`} /><span className="font-display text-[32px] font-extrabold leading-none text-slate-900">{ps.length}</span></div>
        <div className="font-semibold text-slate-900">{title}</div>
        <div className="text-[13px] text-slate-500">{body}</div>
        {ps.length > 0 && <div className="text-[13px] text-slate-700">{ps.map((p) => first(p)).join(" · ")}</div>}
        {ex.length > 0 && <div className="text-[12px] text-slate-500">{T("In this third but today: ", "Í þessum þriðjungi en í dag: ")}{ex.map((p) => `${first(p)} (${exceptionWord(p)})`).join(" · ")}</div>}
      </div>
    );
  };
  const missingHeavier = missing.filter((p) => p.heavyLift === "heavier_strength_first");

  const panels: { id: string; title: string; hint: string; body: React.ReactNode }[] = [
    {
      id: "tests", title: T("The tests", "Prófin"), hint: T("Peak forces, RFD, test dates and trials per player", "Hámarkskraftur, RFD, prófdagar og tilraunir á leikmann"),
      body: (
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[1400px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500"><tr className="text-right">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Jump peak force (CMJ)", "Hámarkskraftur í stökki (CMJ)")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Jump test", "Stökkpróf")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Pull peak force (IMTP)", "Hámarkskraftur í togi (IMTP)")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Pull per kg", "Tog á kg")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Strength test", "Styrkpróf")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–50 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–100 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–200 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–250 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Force at 100 ms", "Kraftur við 100 ms")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Force at 200 ms", "Kraftur við 200 ms")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">DSI</th>
            </tr></thead>
            <tbody>
              {o.players.map((p) => (
                <tr key={p.playerId} className="border-t border-slate-100 text-right tabular-nums text-slate-700">
                  <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-900">{p.name}</th>
                  <td className="px-3 py-2">{p.cmjPeakForceN != null ? `${p.cmjPeakForceN} N` : "—"}</td>
                  <td className="px-3 py-2">{dm(p.cmjTestDate)}{p.cmjTrials ? <span className="text-slate-400"> · {p.cmjTrials} {T("trials", "tilr.")}</span> : null}</td>
                  <td className="px-3 py-2">{p.imtpPeakForceN != null ? `${p.imtpPeakForceN} N` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRelNkg != null ? `${n1(p.imtpRelNkg)} N/kg` : "—"}</td>
                  <td className="px-3 py-2">{dm(p.imtpTestDate)}{p.imtpTrials ? <span className="text-slate-400"> · {p.imtpTrials} {T("trials", "tilr.")}</span> : null}{p.imtpTrialsLeftOut > 0 ? <span className="text-[#a83e28]" title={T("Under 70 % of the best pull of the test — a failed pull, left out", "Undir 70 % af besta togi prófsins — misheppnað tog, sleppt")}> · {p.imtpTrialsLeftOut} {T("left out", "sleppt")}</span> : null}</td>
                  <td className="px-3 py-2">{p.imtpRfd50Ns != null ? `${nN(p.imtpRfd50Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd100Ns != null ? `${nN(p.imtpRfd100Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd200Ns != null ? `${nN(p.imtpRfd200Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd250Ns != null ? `${nN(p.imtpRfd250Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpForce100N != null ? `${nN(p.imtpForce100N)} N` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpForce200N != null ? `${nN(p.imtpForce200N)} N` : "—"}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{n2(p.ratio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: "method", title: T("How it is worked out", "Hvernig þetta er reiknað"), hint: T("The rule, its limits and where it comes from", "Reglan, takmörk hennar og uppruni"),
      body: (
        <div className="space-y-3 text-sm text-slate-700">
          {dsiMethodText(o, lang).map((t, i) => <p key={i}>{t}</p>)}
          <p className="rounded-lg bg-slate-50 p-3 text-[13px] text-slate-600"><span className="font-semibold text-slate-800">{T("Evidence", "Heimildir")}: </span>{o.evidence}</p>
        </div>
      ),
    },
  ];

  return shell(
    <>
      {/* (0) Verdict + confidence */}
      <section aria-labelledby="dsi-verdict" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap">
          <div className="min-w-0 flex-[999_1_520px] space-y-3 p-6">
            <h3 id="dsi-verdict" className="font-display text-2xl font-bold leading-snug tracking-tight text-slate-900">{verdict}</h3>
            <p className="text-sm text-slate-500">{L(DSI_SCOPE_LINE)}</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400" title={T("Fixed rules on the jump and strength tests — no AI", "Fastar reglur á stökk- og styrkprófunum — ekkert AI")}>{T("Rules compute — not AI", "Reglur reikna, ekki AI")}</span>
              <button type="button" onClick={() => void pdf()} disabled={pdfBusy} className="rounded-lg border border-slate-300 px-3 py-1 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                {pdfBusy ? T("Making PDF…", "Bý til PDF…") : T("Download PDF", "Sækja PDF")}
              </button>
              {pdfErr && <span className="text-[12px] text-red-700">{pdfErr}</span>}
            </div>
          </div>
          <div className="flex flex-[1_1_240px] flex-col gap-2 border-t border-slate-100 bg-slate-50/60 p-6 text-[13px] sm:border-l sm:border-t-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">{T("Confidence", "Vissa")}</div>
            <div className="font-display text-2xl font-extrabold text-slate-900">{conf.level}</div>
            <p className="text-slate-600">{conf.line}</p>
          </div>
        </div>
      </section>

      {/* (1) Facts */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
        {DSI_GROUPS.map((g) => <React.Fragment key={g.tier}>{factCard(g.tier, L(g.title), L(g.body))}</React.Fragment>)}
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
          <div className="font-display text-[32px] font-extrabold leading-none text-slate-900">{missing.length}</div>
          <div className="font-semibold text-slate-900">{L(DSI_NO_READ.title)}</div>
          <div className="text-[13px] text-slate-500">{L(DSI_NO_READ.body)}</div>
          {missing.length > 0 && <div className="text-[13px] text-slate-700">{missing.map((p) => first(p)).join(" · ")}</div>}
          {missingHeavier.length > 0 && <div className="text-[12px] text-slate-500">{L(DSI_NO_READ.heavierAnyway)}{missingHeavier.map((p) => first(p)).join(" · ")}</div>}
        </div>
      </div>

      {/* (1) A tip where DSI and the per-kg numbers point different ways (dsiPowerTip). Changes no session. */}
      <DsiPowerTipCard o={o} lang={lang} />

      {/* AI explanation of the team — labelled AI, written from the rule's facts only (dsiAiFacts). */}
      <section aria-labelledby="dsi-ai" className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 id="dsi-ai" className="flex items-center gap-1.5 text-sm font-semibold text-indigo-900"><span aria-hidden="true">✨</span>{T("AI explanation", "AI útskýring")}</h3>
          {!aiNow && (
            <button type="button" onClick={() => void explain()} disabled={aiBusy} className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
              {aiBusy ? T("Writing…", "Skrifa…") : T("Explain", "Útskýra")}
            </button>
          )}
        </div>
        {aiErr && <p className="mt-2 text-xs text-red-600">{aiErr}</p>}
        {aiNow ? (
          <>
            <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-slate-800">{aiNow}</p>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center rounded-full bg-indigo-100 px-1.5 py-0.5 font-semibold uppercase tracking-wide text-indigo-700">AI</span>
              {T("Written from the same numbers the rule reads. AI explains — rules decide.", "Skrifað úr sömu tölum og reglan les. AI útskýrir — reglur ráða.")}
            </div>
          </>
        ) : !aiBusy && !aiErr ? (
          <p className="mt-1 text-xs text-indigo-700/80">{T("A short read of the team in plain words: who stands out, today's exceptions and which tests are missing.", "Stutt yfirlit um liðið á mannamáli: hverjir skera sig úr, undantekningar dagsins og hvaða próf vantar.")}</p>
        ) : null}
      </section>

      {/* (1) Ladder: every read player on one axis, with the thirds */}
      {o.active && read.length > 0 && (
        <section aria-labelledby="dsi-ladder" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="dsi-ladder" className="font-display text-xl font-bold text-slate-900">{T("The team, low to high", "Liðið, frá lægsta til hæsta")}</h3>
            <span className="text-xs text-slate-500">{T(`Lines = the thirds (${n2(o.cutoffs?.lower)} · ${n2(o.cutoffs?.upper)}) · tap a player for why`, `Línur = þriðjungarnir (${n2(o.cutoffs?.lower)} · ${n2(o.cutoffs?.upper)}) · smelltu á leikmann til að sjá af hverju`)}</span>
          </div>
          <ul className="space-y-1.5">
            {read.map((p) => {
              const isOpen = why === p.playerId;
              return (
              <li key={p.playerId} className="space-y-2">
              <button
                type="button"
                onClick={() => setWhy(isOpen ? null : p.playerId)}
                aria-expanded={isOpen}
                aria-controls={`dsi-why-${p.playerId}`}
                className="grid w-full grid-cols-[minmax(96px,150px)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg text-left text-[13px] hover:bg-slate-50/80 sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_52px_minmax(170px,240px)]"
              >
                <span className="flex min-w-0 items-center gap-1"><ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#2740e6] transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" /><span className="truncate font-semibold text-slate-900" title={p.name}>{p.name}</span></span>
                <span className="relative h-6 rounded bg-slate-50">
                  {o.cutoffs && <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-slate-300" style={{ left: pos(o.cutoffs.lower) }} />}
                  {o.cutoffs && <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-slate-300" style={{ left: pos(o.cutoffs.upper) }} />}
                  <span aria-hidden="true" className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${TIER[p.tier!].dot}`} style={{ left: pos(p.ratio!) }} />
                </span>
                <span className="text-right font-display font-bold tabular-nums text-slate-900">{n2(p.ratio)}</span>
                <span className="col-span-3 flex flex-col sm:col-span-1">
                  <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[11px] font-bold ${TIER[p.tier!].chip}`}>{L(TIER[p.tier!].word)}</span>
                  <span className="text-slate-600">{doesWhat(p)}</span>
                  {counterfactual(p) && <span className="text-[12px] text-slate-400">{counterfactual(p)}</span>}
                  {rfdLine(p) && <span className="text-[12px] text-slate-500">{rfdLine(p)}</span>}
                </span>
              </button>
              {isOpen && <div id={`dsi-why-${p.playerId}`}><DsiPlayerWhy p={p} o={o} lang={lang} /></div>}
              </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* (1) How much of the strength comes in the first 0.2 s, beside pull per kg (imtpShortTime). Shown only. */}
      <ShortForceSection o={o} lang={lang} />

      {/* (1) Strength and power, in total and per kg (relPower). Shown only. */}
      <RelPowerSection t={o.power} lang={lang} />

      {/* (1) Strength per kg: the pull's lowest third → the max-strength emphasis (imtpTeamThirds). */}
      {o.relCut && (
        <section aria-labelledby="dsi-rel" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="dsi-rel" className="font-display text-xl font-bold text-slate-900">{T("Strength per kg of body weight", "Styrkur á hvert kg líkamsþyngdar")}</h3>
          <p className="text-[13px] font-semibold text-slate-800">{T(
            `What it does: the lowest third of the team in pull peak force per kg (under ${n1(o.relCut.lower)} N/kg, ${o.relCut.n} tested) is offered the "More strength" goal, and the strength test is read before DSI: the heavy lift is never made lighter for them — it gets 3 points heavier (top 90%, sets of 4 reps or fewer), on MD-4 and MD-3, with or without a goal. Sets and reps stay the week rule's; no extra heavy lift is added. Pull test at most ${Math.round(o.rfdSessionMaxAgeDays / 7)} weeks old for the session.`,
            `Það sem þetta gerir: neðsta þriðjungi liðsins í hámarkskrafti í togi á kg (undir ${n1(o.relCut.lower)} N/kg, ${o.relCut.n} prófaðir) er boðið markmiðið „Meiri styrkur“, og styrkprófið er lesið á undan DSI: þunga lyftan er aldrei gerð léttari hjá þeim — hún verður 3 prósentustigum þyngri (mest 90%, sett með 4 endurtekningum eða færri), á MD-4 og MD-3, með eða án markmiðs. Sett og endurtekningar koma frá vikureglunni; engri aukaþungri lyftu er bætt við. Togpróf í mesta lagi ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna gamalt fyrir æfinguna.`,
          )}</p>
          {(() => {
            const low = o.players.filter((p) => p.relLowThird).sort((a, b) => (a.imtpRelNkg ?? 0) - (b.imtpRelNkg ?? 0));
            return low.length === 0 ? <p className="text-[13px] text-slate-500">{T("Nobody is in the lowest third today.", "Enginn er í neðsta þriðjungi í dag.")}</p> : (
              <ul className="flex flex-wrap gap-2 text-[13px]">
                {low.map((p) => (
                  <li key={p.playerId} className={`rounded-full border px-3 py-1 ${p.relLowThird!.inSession ? "border-[#de9328]/40 bg-[#de9328]/10 text-slate-900" : "border-slate-200 text-slate-500"}`}>
                    <span className="font-semibold">{p.name}</span> · <span className="tabular-nums">{n1(p.imtpRelNkg)} N/kg</span>
                    {!p.relLowThird!.inSession && <span> · {T("test too old for the session", "prófið of gamalt fyrir æfinguna")}</span>}
                  </li>
                ))}
              </ul>
            );
          })()}
          <p className="text-[12px] text-slate-500">{T("The thirds are MicroPulse's rule (no fixed number from a study); pull tests from the last 12 months, at least 4 players.", "Þriðjungarnir eru regla MicroPulse (engin föst tala úr rannsókn); togpróf frá síðustu 12 mánuðum, a.m.k. 4 leikmenn.")}</p>
        </section>
      )}

      {/* (1) How fast the force comes (RFD). RFD 0–100 ms in the team's lowest third → the reactive emphasis (imtpTeamThirds). */}
      {rfdRows.length > 0 && (
        <section aria-labelledby="dsi-rfd" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="space-y-1">
            <h3 id="dsi-rfd" className="font-display text-xl font-bold text-slate-900">{T("How fast the force comes (RFD)", "Hve hratt krafturinn kemur (RFD)")}</h3>
            <p className="text-[13px] text-slate-500">{T(
              "Force gained per second in the first 0.1 s of the mid-thigh pull (the bar), highest first; the line also gives 0–0.05, 0–0.2 and 0–0.25 s and the force reached at 0.1 s, at 0.2 s and at its highest. Early RFD depends a lot on how the pull starts, so read a player's own trend more than the order.",
              "Kraftur sem bætist við á sekúndu fyrstu 0,1 s í toginu (súlan), hæsta fyrst; línan sýnir líka 0–0,05, 0–0,2 og 0–0,25 s og kraftinn við 0,1 s, við 0,2 s og þegar hann er mestur. Snemm-RFD fer mikið eftir því hvernig togið byrjar, svo lestu þróun leikmannsins frekar en röðina.",
            )}</p>
            <p className="text-[13px] text-slate-500">{unitNote(lang)}</p>
            {rfdRows.some((p) => p.imtpShare) && <p className="text-[13px] text-slate-500">{shareNote(o, lang)}</p>}
            <p className="text-[13px] font-semibold text-slate-800">{o.rfdCut
              ? T(`What the session does: the lowest third of the team in RFD 0–0.1 s (under ${nN(o.rfdCut.lower)} N/s, ${o.rfdCut.n} tested) gets reactive jump work on MD-4 and MD-3 — the session's own jump when it has one, else a lateral bound is added — while their pull test is at most ${Math.round(o.rfdSessionMaxAgeDays / 7)} weeks old.${o.rfdUpper != null ? ` The upper third (above ${nN(o.rfdUpper)} N/s, same pool and same ${Math.round(o.rfdSessionMaxAgeDays / 7)}-week rule) keeps the heavy lift unchanged when DSI is in the lower third — the low ratio then comes from a very strong pull.` : ""}`,
                  `Það sem æfingin gerir: neðsti þriðjungur liðsins í RFD 0–0,1 s (undir ${nN(o.rfdCut.lower)} N/s, ${o.rfdCut.n} prófaðir) fær viðbragðsstökk á MD-4 og MD-3 — stökk æfingarinnar ef hún hefur eitt, annars er hliðarhoppi bætt við — meðan togprófið er í mesta lagi ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna gamalt.${o.rfdUpper != null ? ` Efsti þriðjungurinn (yfir ${nN(o.rfdUpper)} N/s, sami hópur og sama ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna regla) heldur þungu lyftunni óbreyttri þegar DSI er í neðsta þriðjungi — lága hlutfallið kemur þá af mjög sterku togi.` : ""}`)
              : T(`Fewer than ${o.minSquad} players have a pull test from the last 12 months, so RFD changes no session yet.`, `Færri en ${o.minSquad} leikmenn eiga togpróf frá síðustu 12 mánuðum, svo RFD breytir engri æfingu enn.`)}</p>
          </div>
          <ul className="space-y-4 sm:space-y-2.5">
            {rfdRows.map((p) => {
              const old = (testAgeDays(p.imtpTestDate, o.today) ?? 0) > o.maxTestAgeDays;
              return (
                <li key={p.playerId} className="grid grid-cols-[minmax(96px,150px)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_110px_minmax(220px,320px)]">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900" title={p.name}>{p.name}</span>
                    {p.rfdLowThird && (
                      <span className={`block text-[11px] font-semibold ${p.rfdLowThird.inSession ? "text-[#de9328]" : "text-slate-400"}`}>
                        {p.rfdLowThird.inSession
                          ? T("Lowest third → lateral bound", "Neðsti þriðjungur → hliðarhopp")
                          : T("Lowest third · test too old for the session", "Neðsti þriðjungur · prófið of gamalt fyrir æfinguna")}
                      </span>
                    )}
                    {p.heavyLift === "kept_fast_rfd" && (
                      <span className="block text-[11px] font-semibold text-[#1c7a4a]">{T("Upper third → low DSI keeps the heavy lift", "Efsti þriðjungur → lágt DSI heldur þungu lyftunni")}</span>
                    )}
                  </span>
                  <span className="relative h-3 rounded bg-slate-50">
                    <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded ${p.tier ? TIER[p.tier].dot : "bg-slate-300"}`} style={{ width: `${Math.max(2, (p.imtpRfd100Ns! / rfdMax) * 100)}%` }} />
                    {o.rfdUpper != null && <span aria-hidden="true" title={T("Upper-third edge", "Mörk efsta þriðjungs")} className="absolute inset-y-[-3px] border-l border-dashed border-slate-900" style={{ left: `${Math.min(100, (o.rfdUpper / rfdMax) * 100)}%` }} />}
                    {o.rfdCut && <span aria-hidden="true" title={T("Lowest-third edge", "Mörk neðsta þriðjungs")} className="absolute inset-y-[-3px] w-px bg-slate-900" style={{ left: `${Math.min(100, (o.rfdCut.lower / rfdMax) * 100)}%` }} />}
                  </span>
                  <span className="text-right font-display font-bold tabular-nums text-slate-900">{nN(p.imtpRfd100Ns)} N/s</span>
                  <span className="col-span-3 text-slate-500 sm:col-span-1">
                    {p.imtpShare && <span className="block font-semibold text-slate-900">{shareLine(p.imtpShare, lang)}</span>}
                    {T(`0–0.05 s ${nN(p.imtpRfd50Ns)} · 0–0.2 s ${nN(p.imtpRfd200Ns)} · 0–0.25 s ${nN(p.imtpRfd250Ns)} N/s`, `0–0,05 s ${nN(p.imtpRfd50Ns)} · 0–0,2 s ${nN(p.imtpRfd200Ns)} · 0–0,25 s ${nN(p.imtpRfd250Ns)} N/s`)}
                    <br />{T(`Force at 0.1 s ${nN(p.imtpForce100N)} N · 0.2 s ${nN(p.imtpForce200N)} N`, `Kraftur við 0,1 s ${nN(p.imtpForce100N)} N · 0,2 s ${nN(p.imtpForce200N)} N`)} · <span className="whitespace-nowrap font-semibold text-slate-900">{T(`max ${nN(p.imtpPeakForceN)} N`, `mest ${nN(p.imtpPeakForceN)} N`)}</span> · {dm(p.imtpTestDate)}
                    {old && <span className="text-[#a83e28]"> · {T("older than 12 months", "eldra en 12 mán.")}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[12px] text-slate-500">{T("Bar colour = the player's DSI third above (grey = no DSI read); the black line = the lowest-third edge, the dashed line = the upper-third edge. The thirds are MicroPulse's rule; reference values: ", "Litur súlu = DSI-þriðjungur leikmannsins hér að ofan (grátt = engin DSI-mæling); svarta strikið = mörk neðsta þriðjungs, brotna strikið = mörk efsta þriðjungs. Þriðjungarnir eru regla MicroPulse; viðmið: ")}{o.rfdEvidence}</p>
        </section>
      )}

      {missing.length > 0 && (
        <section aria-labelledby="dsi-missing" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="dsi-missing" className="font-display text-xl font-bold text-slate-900">{T("What is missing", "Hvað vantar")}</h3>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-6 gap-y-1.5 text-[13px]">
            {missing.map((p) => (
              <li key={p.playerId} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                <span className="font-semibold text-slate-900">{p.name}</span>
                <span className="text-right text-slate-600">{L(DSI_MISSING[p.status as Exclude<DsiPlayerStatus, "read">])}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* (2) Behind the numbers */}
      <section aria-labelledby="dsi-details" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-6 py-4"><h3 id="dsi-details" className="font-display text-xl font-bold text-slate-900">{T("Behind the numbers", "Á bak við tölurnar")}</h3></div>
        {panels.map((p) => {
          const isOpen = open === p.id;
          return (
            <div key={p.id} className="border-b border-slate-100 last:border-b-0">
              <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} aria-controls={`dsi-panel-${p.id}`} className="flex min-h-14 w-full items-center justify-between gap-3 px-6 py-3 text-left hover:bg-slate-50/60">
                <span className="flex flex-col gap-0.5"><span className="text-[15px] font-semibold text-slate-900">{p.title}</span><span className="text-[13px] text-slate-500">{p.hint}</span></span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#2740e6]">{isOpen ? T("Hide", "Fela") : T("Show", "Sýna")}<ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" /></span>
              </button>
              {isOpen && <div id={`dsi-panel-${p.id}`} className="px-6 pb-6">{p.body}</div>}
            </div>
          );
        })}
      </section>
    </>,
  );
}
