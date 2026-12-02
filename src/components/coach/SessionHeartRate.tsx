"use client";

/**
 * "Heart rate" on the Post-Training page: the session as a whole (each player's whole-day belt reading), the drill
 * that ran hottest, and how the time split into low / moderate / high heart rate. Per-drill lines sit in "Where the
 * load came from"; the per-set table is in "Behind the numbers". Shown, never judged; never the readiness colour.
 * Numbers from drillReport/hr (same rules as Heart Rate Intelligence).
 */
import { HeartPulse } from "lucide-react";
import type { DrillReport } from "@/lib/micropulse/drillReport";

type Bi = { en: string; is: string };

// Tier colours only tell the parts apart (blue family, no verdict colours): high heart rate is not good or bad.
const TIER_COLOR = { low: "#c7cdf7", mod: "#7d8cf0", high: "#2740e6" } as const;

const fmt1 = (n: number, IS: boolean) => {
  const v = n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  return IS ? v.replace(".", ",") : v;
};

export default function SessionHeartRate({ drills, IS }: { drills: DrillReport | null; IS: boolean }) {
  const L = (b: Bi) => (IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const h = drills?.hr.session ?? null;
  const perDrill = !!drills?.units.some((u) => u.hr);

  const tiers = h?.tiers ?? null;
  const tierTotal = tiers ? tiers.low + tiers.mod + tiers.high : 0;
  const tierRows = tiers
    ? ([
        { key: "low", label: T("Low", "Lágur"), min: tiers.low },
        { key: "mod", label: T("Moderate", "Miðlungs"), min: tiers.mod },
        { key: "high", label: T("High", "Hár"), min: tiers.high },
      ] as const)
    : [];

  return (
    <section aria-labelledby="pt-hr" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="pt-hr" className="flex items-center gap-2 font-display text-xl font-bold text-slate-900">
          <HeartPulse className="h-5 w-5 text-[#2740e6]" aria-hidden="true" />
          {T("Heart rate", "Hjartsláttur")}
        </h3>
        <span className="text-xs text-slate-500">{T("Chest belts · shown, not judged", "Púlsbelti · sýnt, ekki metið")}</span>
      </div>

      {!h ? (
        <p className="text-sm text-slate-600">{T("No heart-rate belts that day.", "Engin púlsbelti þann dag.")}</p>
      ) : (
        <>
          {drills?.hr.fact && <p className="text-sm text-slate-800">{L(drills.hr.fact)}</p>}

          <dl className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-[13px] text-slate-500">{T("Average", "Meðalpúls")}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                {h.avg ?? "—"} <span className="text-sm font-semibold text-slate-500">{T("bpm", "slög/mín")}</span>
              </dd>
              <dd className="text-[13px] text-slate-600">
                {h.pctAvg != null ? T(`${h.pctAvg}% of max`, `${h.pctAvg}% af hámarki`) : T("% of max: —", "% af hámarki: —")}
                {h.atMatchIntensity && <span className="font-semibold text-[#2740e6]"> · {T("match intensity", "leikákefð")}</span>}
              </dd>
              {h.pctAvg != null && h.pctEstimated > 0 && (
                <dd className="text-xs text-slate-500">
                  {T(`max from age for ${h.pctEstimated} of ${h.pctPlayers}`, `hámark út frá aldri hjá ${h.pctEstimated} af ${h.pctPlayers}`)}
                </dd>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-[13px] text-slate-500">{T("Highest", "Hæsti púls")}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                {h.peak ?? "—"} <span className="text-sm font-semibold text-slate-500">{T("bpm", "slög/mín")}</span>
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-[13px] text-slate-500">{T("High heart rate", "Hár púls")}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                {tiers ? fmt1(tiers.high, IS) : "—"} <span className="text-sm font-semibold text-slate-500">{T("min", "mín")}</span>
              </dd>
              <dd className="text-[13px] text-slate-600">{T("per player", "á leikmann")}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-[13px] text-slate-500">{T("Wore a belt", "Með belti")}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                {h.belts} <span className="text-sm font-semibold text-slate-500">{T(`of ${h.of}`, `af ${h.of}`)}</span>
              </dd>
            </div>
          </dl>

          {tiers && tierTotal > 0 && (
            <div className="space-y-1.5">
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={tierRows.map((t) => `${t.label} ${fmt1(t.min, IS)} ${T("min", "mín")}`).join(", ")}>
                {tierRows.map((t) => (
                  <div key={t.key} style={{ width: `${(t.min / tierTotal) * 100}%`, backgroundColor: TIER_COLOR[t.key] }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
                {tierRows.map((t) => (
                  <span key={t.key} className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: TIER_COLOR[t.key] }} />
                    {t.label} {fmt1(t.min, IS)} {T("min", "mín")} ({Math.round((t.min / tierTotal) * 100)}%)
                  </span>
                ))}
                <span className="text-slate-500">{T("· minutes per player", "· mínútur á leikmann")}</span>
              </div>
            </div>
          )}

          {h.pctAvg == null && (
            <p className="text-xs text-slate-500">{T(
              "% of max is left out: no player with a belt has a max heart rate — none set, none seen on a belt, and no date of birth for an age estimate.",
              "% af hámarki er sleppt: enginn leikmaður með belti hefur hámarkspúls — enginn settur, enginn mældur á belti og enginn fæðingardagur fyrir aldursáætlun.")}</p>
          )}
          {h.pctAvg != null && h.pctEstimated > 0 && (
            <p className="text-xs text-slate-500">{T(
              `${h.pctEstimated} of ${h.pctPlayers} players have no measured max yet, so theirs is estimated from age (fair for the squad's average, can miss one player by ±15 bpm). A Yo-Yo test or a hard match gives a measured max.`,
              `${h.pctEstimated} af ${h.pctPlayers} leikmönnum hafa ekki mælt hámark, svo það er áætlað út frá aldri (dugar fyrir meðaltal hópsins, getur skeikað ±15 slögum hjá einum). Yo-Yo próf eða erfiður leikur gefur mælt hámark.`)}</p>
          )}
          {!perDrill && (
            <p className="text-xs text-slate-500">{T(
              "Heart rate per drill and per set is recorded from 1 Dec 2026.",
              "Púls á hverja æfingu og hvert sett er skráður frá 1. des. 2026.")}</p>
          )}
          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer font-semibold text-[#2740e6]">{T("How it's counted", "Hvernig þetta er reiknað")}</summary>
            <p className="mt-1.5 max-w-[80ch]">{L(drills!.hr.method)}</p>
          </details>
        </>
      )}
    </section>
  );
}
