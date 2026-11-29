"use client";

/**
 * Squad speed reserve — every active player's Anaerobic Speed Reserve (top speed − MAS) in one view.
 *
 * Layered read: one sentence (how many have a reserve + the squad median) → 2–3 plain facts (who is missing
 * and why, where the numbers come from, largest / smallest) → the full table behind "Show details". The
 * numbers are the ones each player's Critical Speed card shows (same read, same rule). Shown, never judged:
 * no colour on the reserve. Descriptive — never the readiness colour. Bilingual.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import type { SquadAsrRead, AsrMissing } from "@/lib/micropulse/load/squadAsr";

type Bi = { en: string; is: string };

const n1 = (v: number | null | undefined, is: boolean) =>
  v == null ? "—" : is ? v.toFixed(1).replace(".", ",") : v.toFixed(1);

const fmtDate = (d: string | null, is: boolean) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

const MISSING_LABEL: Record<AsrMissing, Bi> = {
  no_mas: { en: "no MAS test", is: "ekkert MAS-próf" },
  no_mss: { en: "no top speed", is: "enginn topphraði" },
  mss_not_above_mas: { en: "top speed not above MAS", is: "topphraði ekki yfir MAS" },
};

const CONF_LABEL: Record<string, Bi> = {
  high: { en: "high", is: "hátt" },
  medium: { en: "medium", is: "miðlungs" },
  low: { en: "low", is: "lágt" },
};

const ASR_TIP: Bi = {
  en: "Speed reserve = ASR (anaerobic speed reserve): top speed minus maximal aerobic speed (MAS). The 25 / 50 / 75 % columns are the running speeds that far up the reserve above MAS — use them to set supra-MAS runs per player.",
  is: "Hraðaforði = ASR (anaerobic speed reserve): topphraði mínus hámarks loftháður hraði (MAS). Dálkarnir 25 / 50 / 75 % eru hlaupahraðinn svo langt upp forðann fyrir ofan MAS — notaðu þá til að stilla hlaup yfir MAS fyrir hvern leikmann.",
};

/** "A, B, C +2" — names, capped so the line stays short. */
const names = (list: string[], max = 4) => list.length <= max ? list.join(", ") : `${list.slice(0, max).join(", ")} +${list.length - max}`;

export default function SquadAsrCard() {
  const [lang] = useLang();
  const is = lang === "IS";
  const [data, setData] = React.useState<SquadAsrRead | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [showDetails, setShowDetails] = React.useState(false);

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
        setData(j as SquadAsrRead);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Error");
      }
    })();
    return () => { alive = false; };
  }, [is]);

  const t = (b: Bi) => (is ? b.is : b.en);
  const s = data?.summary;

  // (0) one sentence
  const verdict = !s ? "" : s.withAsr === 0
    ? (is
      ? `Enginn af ${s.players} leikmönnum er enn með hraðaforða — það þarf MAS-próf og topphraða.`
      : `None of ${s.players} players has a speed reserve yet — it needs a MAS test and a top speed.`)
    : (is
      ? `${s.withAsr} af ${s.players} leikmönnum eru með hraðaforða. Miðgildi liðsins ${n1(s.medianAsr, true)} km/klst (${n1(s.minAsr, true)} til ${n1(s.maxAsr, true)}).`
      : `${s.withAsr} of ${s.players} players have a speed reserve. Squad median ${n1(s.medianAsr, false)} km/h (${n1(s.minAsr, false)} to ${n1(s.maxAsr, false)}).`);

  // (1) plain facts
  const facts: string[] = [];
  if (s) {
    const miss = (Object.keys(s.missing) as AsrMissing[]).filter((k) => s.missing[k].length);
    facts.push(miss.length
      ? `${is ? "Vantar" : "Missing"}: ${miss.map((k) => `${s.missing[k].length} ${t(MISSING_LABEL[k])} (${names(s.missing[k])})`).join(" · ")}`
      : (is ? "Allir virkir leikmenn eru með MAS-próf og topphraða." : "Every active player has a MAS test and a top speed."));
    if (s.masTests.length) {
      const mas = s.masTests.map((m) => `${t(m.label)}${m.estimated ? " ≈" : ""} ×${m.n}${m.latestDate ? ` (${is ? "nýjast" : "latest"} ${fmtDate(m.latestDate, is)})` : ""}`).join(", ");
      const top = [
        s.mssSprintTests ? `${is ? "sprettpróf" : "sprint test"} ×${s.mssSprintTests}` : "",
        s.mssGps ? `${is ? "besti GPS-hraði tímabilsins" : "season-best GPS speed"} ×${s.mssGps}` : "",
      ].filter(Boolean).join(", ");
      facts.push(`MAS: ${mas}.${top ? ` ${is ? "Topphraði" : "Top speed"}: ${top}.` : ""}`);
    }
    if (s.largest && s.smallest) {
      facts.push(is
        ? `Stærstur forði: ${s.largest.name} ${n1(s.largest.asrKmh, true)} km/klst · minnstur: ${s.smallest.name} ${n1(s.smallest.asrKmh, true)} km/klst.`
        : `Largest reserve: ${s.largest.name} ${n1(s.largest.asrKmh, false)} km/h · smallest: ${s.smallest.name} ${n1(s.smallest.asrKmh, false)} km/h.`);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-bold text-slate-800">{is ? "Hraðaforði liðsins" : "Squad speed reserve"}</span>
        <span className="cursor-help text-[12px] text-slate-400 underline decoration-dotted" title={t(ASR_TIP)}>ASR</span>
      </div>

      {error ? <p className="mt-2 text-[13px] text-red-700">{error}</p> : null}
      {!data && !error ? <p className="mt-2 text-[13px] text-slate-500">{is ? "Hleður…" : "Loading…"}</p> : null}

      {data && s ? (
        <>
          <p className="mt-2 text-[15px] font-semibold text-slate-900">{verdict}</p>
          <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
            {facts.map((f) => <li key={f}>{f}</li>)}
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
                          {r.masKmh != null ? <>{r.masEstimated ? "≈ " : ""}{n1(r.masKmh, is)}</> : "—"}
                          {r.masLabel ? <div className="text-[11px] text-slate-400">{t(r.masLabel)}{r.masDate ? ` · ${fmtDate(r.masDate, is)}` : ""}</div> : null}
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums">
                          {n1(r.mssKmh, is)}
                          {r.mssSource ? <div className="text-[11px] text-slate-400">{r.mssSource === "sprint_test" ? (is ? "sprettpróf" : "sprint test") : "GPS"}</div> : null}
                        </td>
                        {r.asrKmh != null ? (
                          <>
                            <td className="px-2 py-1 text-right font-semibold tabular-nums text-slate-900">{n1(r.asrKmh, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{n1(r.at25, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{n1(r.at50, is)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{n1(r.at75, is)}</td>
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
