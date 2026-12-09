"use client";

/**
 * Load spike in the player drawer — the one engine (lib/micropulse/spike), read in three layers:
 *   0. the engine's headline (one sentence, a labelled LOAD signal — never the readiness colour);
 *   1. 2–3 plain facts: how far above his usual, vs his own week-to-week swing, how much came from the match;
 *      plus confidence and the counterfactual;
 *   2. behind "Show details": every metric (ratio, own-swing z, week-on-week, match share) and the citations.
 * Self-fetching; hides itself when there is no reading.
 */
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { spikeMetricLabel, type MetricSpike, type PlayerSpike, type SpikeBand } from "@/lib/micropulse/spike";

type Resp = { ok: boolean; spike: PlayerSpike | null; citations: string[] };

const BAND_LABEL: Record<SpikeBand, { en: string; is: string; tone: string }> = {
  spike: { en: "Spike", is: "Stökk", tone: "bg-[#a83e28] text-white" },
  rising: { en: "Rising", is: "Á uppleið", tone: "bg-[#de9328] text-white" },
  in_line: { en: "In line", is: "Í takt", tone: "bg-[#1c7a4a] text-white" },
  low: { en: "Below usual", is: "Undir venju", tone: "bg-zinc-500 text-white" },
  building: { en: "Building base", is: "Grunnur í smíðum", tone: "bg-zinc-300 text-zinc-800" },
};
const CONF: Record<PlayerSpike["confidence"], { en: string; is: string }> = {
  high: { en: "high", is: "mikil" }, medium: { en: "medium", is: "miðlungs" }, low: { en: "low", is: "lítil" },
};
const fmtRatio = (r: number | null, is: boolean) => (r == null ? "–" : r > 3 ? (is ? "yfir 3×" : "over 3×") : `${is ? String(r).replace(".", ",") : r}×`);
const fmtZ = (z: number | null) => (z == null ? "–" : `${z > 0 ? "+" : ""}${z.toFixed(1)} SD`);
const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);

/** The metric the facts are about: the lead driver, else the biggest ratio. */
function leadMetric(s: PlayerSpike): MetricSpike | null {
  const byDriver = s.metrics.find((m) => m.metric === s.drivers[0]);
  if (byDriver) return byDriver;
  return [...s.metrics].filter((m) => m.ratio != null).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0] ?? null;
}

export default function PlayerLoadSpike({ playerId, lang }: { playerId: string; lang: "IS" | "EN" }) {
  const is = lang === "IS";
  const [data, setData] = useState<Resp | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch(`/api/coach/player/${playerId}/load-spike`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const j = (await res.json()) as Resp;
        if (!cancelled) setData(res.ok ? j : null);
      } catch {
        if (!cancelled) setData(null);
      }
    })();
    return () => { cancelled = true; };
  }, [playerId]);

  const s = data?.spike ?? null;
  if (!s) return null;
  const band = BAND_LABEL[s.band];
  const lead = s.band === "building" ? null : leadMetric(s);
  const lbl = lead ? spikeMetricLabel(lead.metric) : null;

  // Layer 1 — 2–3 plain facts about the lead metric.
  const facts: string[] = [];
  if (lead && lbl) {
    facts.push(is
      ? `${lbl.is[0].toUpperCase()}${lbl.is.slice(1)} í vikunni: ${fmtRatio(lead.ratio, true)} hans venjulega.`
      : `${lbl.en[0].toUpperCase()}${lbl.en.slice(1)} this week: ${fmtRatio(lead.ratio, false)} his usual.`);
    if (s.returnFromBreak) {
      facts.push(is ? `Kom aftur eftir ${s.returnFromBreak.daysOff} daga án álags — grunnurinn hans er lágur.` : `Back after ${s.returnFromBreak.daysOff} days without load — his base is low.`);
    } else if (lead.usualSwingPct != null && lead.z != null) {
      facts.push(is
        ? `Vikurnar hans sveiflast venjulega ±${lead.usualSwingPct}% — þessi er ${fmtZ(lead.z)} frá hans meðalviku${lead.withinOwnSwing ? ", innan venjulegrar sveiflu" : ""}.`
        : `His weeks usually swing ±${lead.usualSwingPct}% — this one is ${fmtZ(lead.z)} from his average week${lead.withinOwnSwing ? ", inside his usual swing" : ""}.`);
    }
    if (lead.matchShare != null && lead.matchShare > 0) {
      facts.push(is ? `${pct(lead.matchShare)} af því kom úr leik.` : `${pct(lead.matchShare)} of it came from a match.`);
    }
  }

  return (
    <div className="mx-5 mt-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold tracking-[0.08em] text-zinc-500">{is ? "ÁLAG — STÖKK" : "LOAD — SPIKE"}</div>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${band.tone}`}>{is ? band.is : band.en}</span>
      </div>
      <p className="mt-1.5 text-[14px] font-semibold leading-snug text-zinc-900">{is ? s.headline.is : s.headline.en}</p>

      {facts.length ? (
        <ul className="mt-2 space-y-1">
          {facts.map((f) => <li key={f} className="text-[13px] leading-snug text-zinc-700">· {f}</li>)}
        </ul>
      ) : null}
      {s.counterfactual ? <p className="mt-2 text-[12.5px] leading-snug text-[#2740e6]">{is ? s.counterfactual.is : s.counterfactual.en}</p> : null}
      <p className="mt-1.5 text-[11px] text-zinc-500">
        {is ? "Vissa" : "Confidence"}: {is ? CONF[s.confidence].is : CONF[s.confidence].en} · {s.sessionDays28} {is ? "æfingadagar á 28 dögum" : "session days in 28"} · {s.weeksOfHistory} {is ? "vikna saga" : "weeks of history"}
        {s.estimatedShare > 0 ? ` · ${pct(s.estimatedShare)} ${is ? "áætlað / úr ferð" : "estimated / away"}` : ""}
        {" · "}{is ? "álagsmerki, ekki readiness-liturinn" : "a load signal, not the readiness colour"}
      </p>

      <button type="button" onClick={() => setOpen((v) => !v)} className="mt-2 text-xs font-semibold text-[#2740e6] hover:underline" aria-expanded={open}>
        {open ? (is ? "Fela nánar" : "Hide details") : (is ? "Sýna nánar" : "Show details")}
      </button>
      {open ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[12px] tabular-nums">
            <thead>
              <tr className="text-left text-[10.5px] uppercase tracking-wide text-zinc-500">
                <th className="py-1 pr-2 font-semibold">{is ? "Breyta" : "Metric"}</th>
                <th className="py-1 pr-2 font-semibold" title={is ? "Daglegt meðaltal vikunnar ÷ EWMA-28 sem endar daginn fyrir vikuna" : "This week's daily mean ÷ EWMA-28 ending the day before the week"}>{is ? "vs venja" : "Vs usual"}</th>
                <th className="py-1 pr-2 font-semibold" title={is ? "Vikan vs hans fyrri vikur (allt að 8), í hans eigin SD" : "This week vs his previous weeks (up to 8), in his own SDs"}>{is ? "Sveifla" : "Own swing"}</th>
                <th className="py-1 pr-2 font-semibold">{is ? "vs síðasta vika" : "Vs last week"}</th>
                <th className="py-1 pr-2 font-semibold">{is ? "Úr leik" : "From match"}</th>
                <th className="py-1 font-semibold">{is ? "Staða" : "Band"}</th>
              </tr>
            </thead>
            <tbody>
              {s.metrics.map((m) => {
                const l = spikeMetricLabel(m.metric);
                return (
                  <tr key={m.metric} className="border-t border-zinc-100">
                    <td className="py-1 pr-2 text-zinc-800">{is ? l.is : l.en}</td>
                    <td className="py-1 pr-2">{fmtRatio(m.ratio, is)}</td>
                    <td className="py-1 pr-2">{m.returnFromBreak ? (is ? "eftir hlé" : "after break") : fmtZ(m.z)}{m.usualSwingPct != null ? <span className="text-zinc-400"> (±{m.usualSwingPct}%)</span> : null}</td>
                    <td className="py-1 pr-2">{m.weekChangePct == null ? "–" : `${m.weekChangePct > 0 ? "+" : ""}${m.weekChangePct}%`}</td>
                    <td className="py-1 pr-2">{pct(m.matchShare)}</td>
                    <td className="py-1">{is ? BAND_LABEL[m.band].is : BAND_LABEL[m.band].en}{m.bigSession ? <span className="text-zinc-500"> · {is ? "stór æfing" : "big session"} {m.bigSession.date.slice(5)}</span> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] leading-snug text-zinc-500">
            {is
              ? "Stökk = ≥ 1,5× venjulegt OG umfram hans eigin vikusveiflu (≥ 1,5 SD). Ein stór æfing er aldrei stökk ein og sér. "
              : "Spike = ≥ 1.5× his usual AND beyond his own week-to-week swing (≥ 1.5 SD). A single big session is never a spike on its own. "}
            {data?.citations.join(" · ")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
