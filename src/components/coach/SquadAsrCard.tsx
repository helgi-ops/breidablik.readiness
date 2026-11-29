"use client";

/**
 * Squad speed reserve — every active player's Anaerobic Speed Reserve (top speed − MAS) in one view.
 *
 * Layered read: one sentence (how many have a reserve + the squad median) → 2–3 plain facts (who is missing
 * and why, where the numbers come from, largest / smallest) → the full table behind "Show details". The
 * numbers are the ones each player's Critical Speed card shows (same read, same rule). Shown, never judged:
 * no colour on the reserve. A PDF prints the same read (SquadAsrPdf.tsx). Descriptive — never the readiness
 * colour. Bilingual.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import type { SquadAsrRead } from "@/lib/micropulse/load/squadAsr";
import {
  ASR_TIP, CONF_LABEL, MISSING_LABEL, SQUAD_ASR_TITLE, fmtAsrDate, kmh1, squadAsrFacts, squadAsrVerdict,
} from "@/lib/micropulse/load/squadAsrText";

type Bi = { en: string; is: string };
type SquadAsrResponse = SquadAsrRead & { teamName?: string | null };

export default function SquadAsrCard() {
  const [lang] = useLang();
  const is = lang === "IS";
  const [data, setData] = React.useState<SquadAsrResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [showDetails, setShowDetails] = React.useState(false);
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [pdfError, setPdfError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token;
        if (!tok) { if (alive) setError(is ? "Ekki innskráður" : "Not signed in"); return; }
        const res = await fetch("/api/coach/load/squad-asr", { headers: { Authorization: `Bearer ${tok}` } });
        const j = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok || !j.ok) { setError(j.error ?? "Error"); return; }
        setData(j as SquadAsrResponse);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Error");
      }
    })();
    return () => { alive = false; };
  }, [is]);

  async function pdf() {
    if (!data) return;
    setPdfBusy(true); setPdfError(null);
    try {
      const { downloadSquadAsrPdf } = await import("@/components/coach/SquadAsrPdf");
      await downloadSquadAsrPdf(data, data.teamName ?? null, is ? "IS" : "EN");
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(false);
    }
  }

  const t = (b: Bi) => (is ? b.is : b.en);
  const s = data?.summary;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-bold text-slate-800">{t(SQUAD_ASR_TITLE)}</span>
        <span className="cursor-help text-[12px] text-slate-400 underline decoration-dotted" title={t(ASR_TIP)}>ASR</span>
        {data ? (
          <button type="button" onClick={() => void pdf()} disabled={pdfBusy} className="ml-auto rounded-lg border border-slate-300 px-2.5 py-1 text-[12px] font-semibold text-slate-700 disabled:opacity-40">
            {pdfBusy ? "…" : "PDF"}
          </button>
        ) : null}
      </div>
      {pdfError ? <p className="mt-1 text-[12px] text-red-700">{pdfError}</p> : null}

      {error ? <p className="mt-2 text-[13px] text-red-700">{error}</p> : null}
      {!data && !error ? <p className="mt-2 text-[13px] text-slate-500">{is ? "Hleður…" : "Loading…"}</p> : null}

      {data && s ? (
        <>
          <p className="mt-2 text-[15px] font-semibold text-slate-900">{squadAsrVerdict(s, is)}</p>
          <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
            {squadAsrFacts(s, is).map((f) => <li key={f}>{f}</li>)}
          </ul>

          <button type="button" onClick={() => setShowDetails((v) => !v)} className="mt-3 text-[12px] font-semibold text-[#2740e6]" aria-expanded={showDetails}>
            {showDetails ? (is ? "Fela nánar" : "Hide details") : (is ? "Sýna nánar" : "Show details")}
          </button>

          {showDetails ? (
            <div className="mt-2">
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
                      <th className="px-2 py-1.5 font-medium">{is ? "Leikmaður" : "Player"}</th>
                      <th className="px-2 py-1.5 text-right font-medium">MAS</th>
                      <th className="px-2 py-1.5 text-right font-medium">{is ? "Topphraði" : "Top speed"}</th>
                      <th className="px-2 py-1.5 text-right font-medium" title={t(ASR_TIP)}>{is ? "Hraðaforði" : "Reserve"}</th>
                      <th className="px-2 py-1.5 text-right font-medium">25 %</th>
                      <th className="px-2 py-1.5 text-right font-medium">50 %</th>
                      <th className="px-2 py-1.5 text-right font-medium">75 %</th>
                      <th className="px-2 py-1.5 font-medium">{is ? "Í liðinu" : "In squad"}</th>
                      <th className="px-2 py-1.5 font-medium">{is ? "Traust" : "Confidence"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((r) => (
                      <tr key={r.playerId} className="border-b border-slate-100 align-top">
                        <td className="px-2 py-1 text-slate-800">{r.name}</td>
                        <td className="px-2 py-1 text-right tabular-nums">
                          {r.masKmh != null ? <>{r.masEstimated ? "≈ " : ""}{kmh1(r.masKmh, is)}</> : "—"}
                          {r.masLabel ? <div className="text-[11px] text-slate-400">{t(r.masLabel)}{r.masDate ? ` · ${fmtAsrDate(r.masDate, is)}` : ""}</div> : null}
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums">
                          {kmh1(r.mssKmh, is)}
                          {r.mssSource ? <div className="text-[11px] text-slate-400">{r.mssSource === "sprint_test" ? (is ? "sprettpróf" : "sprint test") : "GPS"}</div> : null}
                        </td>
                        {r.asrKmh != null ? (
                          <>
                            <td className="px-2 py-1 text-right font-semibold tabular-nums text-slate-900">{kmh1(r.asrKmh, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{kmh1(r.at25, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{kmh1(r.at50, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{kmh1(r.at75, is)}</td>
                            <td className="px-2 py-1 text-[12px] text-slate-500">{r.profile ? t(r.profile).split(" — ")[0] : ""}</td>
                            <td className="px-2 py-1 text-[12px] text-slate-500">{r.confidence ? t(CONF_LABEL[r.confidence]) : ""}</td>
                          </>
                        ) : (
                          <td colSpan={6} className="px-2 py-1 text-[12px] text-slate-500">{r.missing ? t(MISSING_LABEL[r.missing]) : ""}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{is ? "Allar tölur í km/klst." : "All values in km/h."} {t(data.caveat)}</p>
              <p className="mt-1 text-[10px] text-slate-400">{data.citation}</p>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
