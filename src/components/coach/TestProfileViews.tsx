"use client";

/**
 * The test profile for the coach (brief 2026-12-18): how a player jumps, the soft note when that and the goal point
 * different ways, and the team's goal outcomes read against each test's normal noise. One fetch
 * (/api/coach/test-profile), three views: the Total Player Analysis card, the block inside a System suggestion, and
 * the "Goal outcomes" tab. Rules, not AI. Shown only: never a plan change, never the readiness colour.
 */

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/client/authFetch";
import { strategyGoalNote, type TestProfileRow } from "@/lib/micropulse/testProfile/scores";
import type { Bi, GoalOutcome } from "@/lib/micropulse/testProfile";
import { NOISE_SOURCE_LABEL, type NoiseRow } from "@/lib/micropulse/testProfile/outcomeReport";

export type TestProfileData = { today: string; rows: TestProfileRow[]; cutsFrom: number; rule: Bi; citations: readonly string[]; method: Bi; noise?: NoiseRow[]; teamName?: string | null };

const CARD = "rounded-2xl bg-white shadow-card";
const EYEBROW = "font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500";
const TOGGLE = "cursor-pointer text-[13px] font-medium text-[#2740e6]";

/** The team's test profile (or one player's), fetched once per mount. */
export function useTestProfile(playerId?: string | null): { data: TestProfileData | null; err: string | null } {
  // Kept with the player it was read for, so a switch shows nothing until the new read arrives.
  const key = playerId ?? "";
  const [got, setGot] = useState<{ key: string; data: TestProfileData | null; err: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await authFetch(`/api/coach/test-profile${key ? `?playerId=${encodeURIComponent(key)}` : ""}`, { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!alive) return;
        setGot(res.ok ? { key, data: j as unknown as TestProfileData, err: null } : { key, data: null, err: String(j.error ?? res.status) });
      } catch (e) {
        if (alive) setGot({ key, data: null, err: e instanceof Error ? e.message : "Failed" });
      }
    })();
    return () => { alive = false; };
  }, [key]);
  return got && got.key === key ? { data: got.data, err: got.err } : { data: null, err: null };
}

/** How he jumps: verdict → facts → training focus, and the soft note for the goal shown (when they disagree). */
export function JumpStrategyBlock({ row, quality, isEN, method, compact = false }: { row: TestProfileRow; quality: string | null; isEN: boolean; method?: Bi; compact?: boolean }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const s = row.strategy;
  if (!s) return null;
  const note = strategyGoalNote(s.type, quality);
  return (
    <div className={compact ? "space-y-1.5" : "mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-white p-3"}>
      <p className={EYEBROW}>{T("How he jumps", "Hvernig hann stekkur")} · {L(s.label)}</p>
      <p className="text-[14px] font-semibold text-slate-900">{L(s.verdict)}</p>
      <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-slate-600">
        {s.facts.map((f, i) => <li key={i}>{L(f)}</li>)}
        <li>{T("Training focus", "Áhersla í þjálfun")}: {L(s.focus)}</li>
      </ul>
      {note ? <p className="rounded-lg bg-[#de9328]/10 px-3 py-2 text-[12.5px] text-[#7a4f0f]">{L(note)}</p> : null}
      <p className="text-[11px] text-slate-500">
        {T(`Jump of ${s.date}.`, `Stökk ${s.date}.`)} {method ? L(method) : ""} {T("Rules, not AI.", "Reglur, ekki gervigreind.")}
      </p>
    </div>
  );
}

/** The Total Player Analysis card: one player's jump strategy against his current goal. */
export function PlayerJumpStrategy({ playerId, isEN }: { playerId: string; isEN: boolean }) {
  const { data } = useTestProfile(playerId);
  const row = data?.rows.find((r) => r.playerId === playerId);
  if (!data || !row?.strategy) return null;
  return <JumpStrategyBlock row={row} quality={row.goal?.quality ?? null} isEN={isEN} method={data.method} />;
}

const OUTCOME_TONE: Record<GoalOutcome["status"], string> = {
  achieved: "bg-emerald-50 text-[#1c7a4a]",
  partly: "bg-emerald-50/60 text-[#1c7a4a]",
  no_change: "bg-slate-100 text-slate-600",
  worse: "bg-amber-50 text-[#9a5f12]",
  too_early: "bg-white text-slate-500 border border-slate-200",
  no_retest: "bg-white text-slate-500 border border-slate-200",
  no_baseline: "bg-amber-50/60 text-[#9a5f12]",
};

/** "Goal outcomes" tab: every running or recent goal, its outcome against the test noise, and how the player jumps. */
export function GoalOutcomesPanel({ isEN }: { isEN: boolean }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const { data, err } = useTestProfile(null);
  const [pdfBusy, setPdfBusy] = useState<"team" | "anon" | null>(null);
  const [pdfErr, setPdfErr] = useState<string | null>(null);
  if (err) return <p className="text-[13px] text-[#a83e28]">{err}</p>;
  if (!data) return <p className="text-[13px] text-slate-500">{T("Reading the tests…", "Les prófin…")}</p>;

  const withGoal = data.rows.filter((r) => r.goal);
  const read = withGoal.filter((r) => r.goal?.outcome);
  const count = (s: GoalOutcome["status"]) => read.filter((r) => r.goal!.outcome!.status === s).length;
  const judged = count("achieved") + count("partly") + count("no_change") + count("worse");
  const due = read.filter((r) => r.goal!.outcome!.dueRetest);
  const notes = withGoal.filter((r) => r.goal?.note);
  const first = (n: string) => n.split(" ")[0];

  const verdict = !withGoal.length
    ? T("No goals running or finished in the last 90 days.", "Engin markmið í gangi eða kláruð síðustu 90 daga.")
    : judged
      ? T(`${judged} of ${read.length} goals have a retest: ${count("achieved")} worked, ${count("partly")} partly, ${count("no_change")} no real change, ${count("worse")} went down.`,
        `${judged} af ${read.length} markmiðum eru með endurpróf: ${count("achieved")} virkuðu, ${count("partly")} að hluta, ${count("no_change")} engin raunveruleg breyting, ${count("worse")} lækkuðu.`)
      : T(`${read.length} goal${read.length === 1 ? "" : "s"} read against the tests: no retest yet.`, `${read.length} markmið lesin á móti prófum: ekkert endurpróf ennþá.`);
  const facts: string[] = [];
  if (due.length) facts.push(T(`Due a retest now (week 6 or later): ${due.map((r) => first(r.name)).join(", ")}.`, `Kominn tími á endurpróf (vika 6 eða síðar): ${due.map((r) => first(r.name)).join(", ")}.`));
  else if (read.length && !judged) facts.push(T("The goals are read when the retest comes (from week 4; due from week 6).", "Markmiðin eru lesin þegar endurprófið kemur (frá viku 4; á dagskrá frá viku 6)."));
  if (notes.length) facts.push(T(`Worth a look — the jump and the goal point different ways: ${notes.map((r) => first(r.name)).join(", ")}. The coach decides; nothing changes on its own.`,
    `Vert að skoða — stökkið og markmiðið vísa sitt í hvora áttina: ${notes.map((r) => first(r.name)).join(", ")}. Þjálfarinn ákveður; ekkert breytist sjálfkrafa.`));
  /** The retest outcome report (roadmap item 1): the same rows counted on one page, with or without names. */
  const pdf = async (anonymous: boolean) => {
    setPdfBusy(anonymous ? "anon" : "team"); setPdfErr(null);
    try {
      const [{ downloadGoalOutcomeReportPdf }, { goalOutcomeReport }] = await Promise.all([
        import("@/components/coach/GoalOutcomeReportPdf"), import("@/lib/micropulse/testProfile/outcomeReport"),
      ]);
      const report = goalOutcomeReport(data.rows, data.noise ?? [], { today: data.today, anonymous });
      await downloadGoalOutcomeReportPdf({ report, teamName: data.teamName ?? null, rule: data.rule, citations: data.citations }, isEN ? "EN" : "IS");
    } catch (e) {
      setPdfErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(null);
    }
  };
  const other = withGoal.length - read.length;
  if (other) facts.push(T(`${other} goal${other === 1 ? "" : "s"} (braking, jump, strength + power) keep the goal page's own fixed marks.`, `${other} markmið (hemlun, stökk, styrkur + kraftur) halda föstum viðmiðum markmiðasíðunnar.`));

  return (
    <div className="space-y-4">
      <div className={`${CARD} space-y-2 p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className={EYEBROW}>{T("Goal outcomes · rules, not AI", "Niðurstöður markmiða · reglur, ekki gervigreind")}</p>
          {read.length ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!pdfBusy} onClick={() => void pdf(false)} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-800 hover:border-[#2740e6] disabled:opacity-50">
                {pdfBusy === "team" ? T("Making PDF…", "Bý til PDF…") : T("Outcome report (PDF)", "Árangursskýrsla (PDF)")}
              </button>
              <button type="button" disabled={!!pdfBusy} onClick={() => void pdf(true)} title={T("The same counts with no player names, to show other clubs with the club's consent.", "Sömu tölur án nafna leikmanna, til að sýna öðrum félögum með samþykki félagsins.")} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-800 hover:border-[#2740e6] disabled:opacity-50">
                {pdfBusy === "anon" ? T("Making PDF…", "Bý til PDF…") : T("Without names (PDF)", "Án nafna (PDF)")}
              </button>
            </div>
          ) : null}
        </div>
        {pdfErr ? <p className="text-[12px] text-[#a83e28]">{pdfErr}</p> : null}
        <p className="font-display text-[18px] font-bold leading-snug text-slate-900">{verdict}</p>
        <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-slate-600">{facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
      </div>

      {withGoal.length ? (
        <section className={`${CARD} overflow-x-auto p-4 md:p-5`}>
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("Player", "Leikmaður")}</th>
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("Goal", "Markmið")}</th>
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("Outcome", "Niðurstaða")}</th>
                <th className="py-1.5 pr-3 font-medium" scope="col">{T("How he jumps", "Hvernig hann stekkur")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {withGoal.map((r) => {
                const o = r.goal!.outcome;
                return (
                  <tr key={r.playerId} className="align-top">
                    <td className="py-2 pr-3 font-semibold text-slate-900">{r.name}</td>
                    <td className="py-2 pr-3 text-slate-700">{L(r.goal!.label)}<span className="block text-[11.5px] text-slate-500">{r.goal!.startDate} → {r.goal!.endDate}</span></td>
                    <td className="py-2 pr-3">
                      {o ? (
                        <>
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${OUTCOME_TONE[o.status]}`}>{L(o.label)}</span>
                          <span className="mt-1 block text-[12.5px] text-slate-700">{L(o.verdict)}</span>
                          {o.facts.length ? (
                            <details className="mt-1">
                              <summary className="cursor-pointer text-[12px] text-[#2740e6]">{T("The tests", "Prófin")}</summary>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] text-slate-600">{o.facts.map((f, i) => <li key={i}>{L(f)}</li>)}</ul>
                            </details>
                          ) : null}
                          <span className="mt-1 block text-[12px] font-medium text-slate-600">{L(o.nextStep)}</span>
                        </>
                      ) : <span className="text-[12px] text-slate-500">{T("Read on the goal page (fixed marks).", "Lesið á markmiðasíðunni (föst viðmið).")}</span>}
                    </td>
                    <td className="py-2 pr-3 text-[12.5px] text-slate-700">
                      {r.strategy ? <>{L(r.strategy.label)}{r.goal!.note ? <span className="mt-1 block rounded bg-[#de9328]/10 px-2 py-1 text-[#7a4f0f]">{L(r.goal!.note)}</span> : null}</> : <span className="text-slate-400">{T("No jump test", "Ekkert stökkpróf")}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      <details className={`${CARD} p-4 md:p-5`}>
        <summary className={TOGGLE}>{T("How the outcome and the jump are read", "Hvernig niðurstaðan og stökkið eru lesin")}</summary>
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed text-slate-700">
          <p>{L(data.rule)}</p>
          <p>{T("A goal is judged on its own tests: max strength = the mid-thigh pull per kg; explosive = jump quickness (RSImod), DSI and early pull force; acceleration = 10 m and jump power per kg; top speed = 30 m. Jump height (or quickness for top speed) is watched so it does not drop. Under 4 weeks is too early.",
            "Markmið er metið á eigin prófum: hámarksstyrkur = tog frá miðju læri á kg; sprengikraftur = snerpa í stökki (RSImod), DSI og snemmkraftur í togi; hröðun = 10 m og stökkafl á kg; hámarkshraði = 30 m. Fylgst er með að stökkhæð (eða snerpa fyrir hámarkshraða) lækki ekki. Undir 4 vikum er of snemmt.")}</p>
          <p>{L(data.method)}</p>
          {data.noise?.length ? (
            <div>
              <p className="font-medium text-slate-800">{T("The noise of each test", "Sveifla hvers prófs")}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12.5px] text-slate-600">
                {data.noise.map((n) => <li key={n.metric}>{L(n.label)}: ±{isEN ? n.tePct : String(n.tePct).replace(".", ",")}% · {L(NOISE_SOURCE_LABEL(n))}</li>)}
              </ul>
            </div>
          ) : null}
          <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {data.citations.join(", ")}</p>
        </div>
      </details>
    </div>
  );
}
