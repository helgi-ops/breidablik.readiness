"use client";

/**
 * The rest of this week before the match, and the rules' drill when it falls short (2026-12-18, roadmap items 2 + 3).
 * On the week view, under the training week against the match, for the current week while its match is still ahead.
 *
 * Layered read: (0) one sentence: where the week ends with the planned sessions → (1) so far / each planned session,
 * and the suggestion: which drill, how many sets, which day, and how many it would bring to the line (counterfactual)
 * → (2) who is still under, the other options, the yes / no log and the method behind "Show details".
 * The coach decides: yes opens the drill in Build Session on that day (logged); no needs a reason (logged). Nothing is
 * added by itself. Rules, not AI; never the readiness colour.
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { authFetch } from "@/lib/client/authFetch";
import { matchesText } from "@/lib/micropulse/drillIntensity/sessionForecast";
import type { WeekPlanPayload } from "@/lib/micropulse/drillIntensity/weekPlanLoader";

type Bi = { en: string; is: string };
const CARD = "rounded-2xl bg-white shadow-card";

export default function WeekPlanCard({ is }: { is: boolean }) {
  const L = (b: Bi) => (is ? b.is : b.en);
  const T = (en: string, isText: string) => (is ? isText : en);
  const router = useRouter();
  const [data, setData] = React.useState<{ plan: WeekPlanPayload | null; method: Bi; citations: string[] } | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [reload, setReload] = React.useState(0);
  const [pick, setPick] = React.useState(0);
  const [declining, setDeclining] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/week-plan", { cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (off) return;
        if (!res.ok || !j.ok) { setErr(String(j.error ?? res.status)); return; }
        setErr(null);
        setData({ plan: j.plan ?? null, method: j.method, citations: j.citations ?? [] });
      } catch (e) {
        if (!off) setErr(e instanceof Error ? e.message : "Failed");
      }
    })();
    return () => { off = true; };
  }, [reload]);

  if (err) return <p className="text-[12.5px] text-[#a83e28]">{err}</p>;
  const plan = data?.plan;
  if (!plan) return null;
  const r = plan.read, s = r.suggestion;
  const opt = s ? s.options[Math.min(pick, s.options.length - 1)] : null;
  const decided = s && opt ? plan.decisions.filter((d) => d.day === s.day).at(-1) ?? null : null;
  const dayText = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const how = (o: NonNullable<typeof opt>) => (o.sets != null ? `${o.sets}×${o.setMin} ${T("min", "mín")}` : `${o.minutes} ${T("min", "mín")}`);

  const log = async (decision: "accepted" | "declined") => {
    if (!s || !opt || busy) return false;
    setBusy(true);
    try {
      const res = await authFetch("/api/coach/week-plan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason, day: s.day, weekStart: plan.weekStart, drillId: opt.id, drillName: opt.name, sets: opt.sets, minutes: opt.minutes, gap: s.gap, playersUnder: r.after.under.length }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setErr(String(j.error ?? res.status)); return false; }
      return true;
    } finally { setBusy(false); }
  };

  return (
    <section className={`${CARD} space-y-2 p-4 md:p-5`}>
      <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("The rest of the week before the match · rules compute — not AI", "Restin af vikunni fyrir leik · reglur reikna — ekki AI")}</p>
      <p className="font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(r.verdict)}</p>
      <ul className="space-y-1 text-[13.5px] text-slate-700">
        {r.facts.map((f, i) => <li key={i} className="flex gap-2"><span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden /><span>{L(f)}</span></li>)}
      </ul>

      {s && opt ? (
        <div className="space-y-2 rounded-xl border border-[#2740e6]/25 bg-[#2740e6]/[0.04] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2740e6]">{T("Suggested drill — the coach decides", "Tillaga að drillu — þjálfarinn ákveður")}</p>
          <p className="text-[14.5px] font-semibold text-slate-900">
            {how(opt)} {T("of", "af")} {opt.code ? `${opt.code} · ` : ""}{opt.name} — {dayText(s.day)}{s.md ? ` (${s.md})` : ""}
          </p>
          <p className="text-[13px] text-slate-700">{L(s.counterfactual)}</p>
          <p className="text-[12.5px] text-slate-600">
            {T(`Gives about ${matchesText(opt.run, false)} match of running: ${opt.hsrPct}% of match running per minute, measured over ${opt.runs} run${opt.runs === 1 ? "" : "s"}${opt.few ? " (few)" : ""}${opt.usualMin ? `; it usually runs about ${opt.usualMin} min` : ""}.`,
              `Gefur um ${matchesText(opt.run, true)} leik af hlaupum: ${opt.hsrPct}% af hlaupum í leik á mínútu, mælt í ${opt.runs} ${opt.runs === 1 ? "keyrslu" : "keyrslum"}${opt.few ? " (fáum)" : ""}${opt.usualMin ? `; hún er venjulega um ${opt.usualMin} mín` : ""}.`)}
            {opt.lot ? T(" That is a lot for one session — part of it could be tempo runs, or split over MD-3 and MD-2.", " Það er mikið í einni æfingu — hluti gæti verið tempóhlaup, eða skipt á MD-3 og MD-2.") : ""}
            {s.session ? T(` A session is already planned that day (${s.session.name}): Build Session opens the day with the drill so you can build it in.`, ` Æfing er þegar plönuð þann dag (${s.session.name}): Build Session opnar daginn með drillunni svo þú getir sett hana inn.`) : ""}
          </p>
          {s.options.length > 1 ? (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={T("Other drills", "Aðrar drillur")}>
              {s.options.map((o, k) => (
                <button key={o.id} type="button" role="radio" aria-checked={k === pick} onClick={() => setPick(k)}
                  className={`min-h-9 rounded-full border px-3 text-[12.5px] ${k === pick ? "border-[#2740e6] bg-[#2740e6] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                  {o.code ?? o.name} · {how(o)} · {T(`${o.reach} reach`, `${o.reach} ná`)}
                </button>
              ))}
            </div>
          ) : null}
          {decided ? (
            <p className="text-[12.5px] text-slate-600">
              {decided.decision === "accepted" ? T("You said yes", "Þú sagðir já") : T("You said no", "Þú sagðir nei")}{decided.drillName ? ` (${decided.drillName})` : ""}{decided.reason ? `: “${decided.reason}”` : ""}.
            </p>
          ) : null}
          {!declining ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy}
                onClick={async () => { if (await log("accepted")) router.push(`/coach?tab=drills&day=${s.day}&add=${opt.id}&sets=${opt.sets ?? 1}`); }}
                className="min-h-11 rounded-[10px] bg-[#2740e6] px-4 text-[14px] font-semibold text-white hover:bg-[#1f33b8] disabled:opacity-60">
                {T("Open in Build Session", "Opna í Build Session")}
              </button>
              <button type="button" onClick={() => setDeclining(true)} className="min-h-11 rounded-[10px] border border-slate-300 bg-white px-4 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                {T("Not this week", "Ekki í þessari viku")}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-[12.5px] text-slate-700">
                {T("Why not? (kept in the log)", "Af hverju ekki? (skráð)")}
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px]" />
              </label>
              <div className="flex gap-2">
                <button type="button" disabled={busy || !reason.trim()}
                  onClick={async () => { if (await log("declined")) { setDeclining(false); setReason(""); setReload((n) => n + 1); } }}
                  className="min-h-11 rounded-[10px] bg-slate-800 px-4 text-[14px] font-semibold text-white disabled:opacity-50">{T("Save", "Vista")}</button>
                <button type="button" onClick={() => { setDeclining(false); setReason(""); }} className="min-h-11 rounded-[10px] px-3 text-[14px] text-slate-600">{T("Cancel", "Hætta við")}</button>
              </div>
            </div>
          )}
        </div>
      ) : null}
      {r.note ? <p className="text-[13px] text-slate-700">{L(r.note)}</p> : null}
      <p className="text-[12px] text-slate-500">{L(r.confidence)}</p>

      <details>
        <summary className="cursor-pointer text-[13px] font-medium text-[#2740e6]">{T("Show details", "Sýna nánar")}</summary>
        <div className="mt-2 space-y-2 text-[12.5px] text-slate-700">
          {r.after.under.length ? (
            <p><span className="font-semibold">{T("Still under half a match after the plan", "Enn undir hálfum leik eftir planið")}:</span> {r.after.under.map((id) => plan.names[id] ?? T("not on the squad now", "ekki í hópnum núna")).join(", ")}.</p>
          ) : null}
          {plan.decisions.length ? (
            <div>
              <p className="font-semibold">{T("This week's yes / no", "Já / nei vikunnar")}</p>
              <ul className="list-disc pl-5">
                {plan.decisions.map((d, k) => (
                  <li key={k}>{dayText(d.day)} · {d.drillName ?? "–"} · {d.decision === "accepted" ? T("yes", "já") : T("no", "nei")}{d.reason ? ` — ${d.reason}` : ""}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {data ? <p className="leading-relaxed text-slate-600">{L(data.method)}</p> : null}
          {data?.citations.length ? <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {data.citations.join("; ")}</p> : null}
        </div>
      </details>
    </section>
  );
}
