"use client";

/**
 * "Our evidence" tab on /coach/goal-requests (?tab=evidence, roadmap 2027 item 9): which goal worked for which kind of
 * jumper in this squad. Verdict → 2–3 facts → findings, each with its counts, how sure, and accept / reject with a
 * reason → the goal × jump style grid → method behind a toggle. Rules, not AI. A finding is never a rule.
 */
import { useEffect, useState } from "react";
import { authFetch } from "@/lib/client/authFetch";
import ShowDetails from "@/components/common/ShowDetails";
import {
  MIN_JUDGED, MIN_ROUNDS, QUALITY_LABEL, STYLE_PLURAL,
  type ClubEvidence, type EvidenceQuality, type EvidenceStyle,
} from "@/lib/micropulse/testProfile/clubEvidence";

type Bi = { en: string; is: string };
const CARD = "rounded-2xl bg-white shadow-card";
const QUALITIES: EvidenceQuality[] = ["max_strength", "explosive", "acceleration", "top_speed"];
const STYLES: EvidenceStyle[] = ["low_and_slow", "low_output", "slow_strategy", "efficient", "unknown"];

export default function ClubEvidencePanel({ isEN }: { isEN: boolean }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  const [data, setData] = useState<ClubEvidence | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await authFetch("/api/coach/club-evidence", { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as { evidence?: ClubEvidence; error?: string };
        if (!alive) return;
        if (res.ok && j.evidence) setData(j.evidence); else setErr(String(j.error ?? res.status));
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Failed");
      }
    })();
    return () => { alive = false; };
  }, []);
  const decide = async (findingKey: string, decision: "accepted" | "rejected", reason: string): Promise<string | null> => {
    const res = await authFetch("/api/coach/club-evidence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ findingKey, decision, reason }) });
    const j = (await res.json().catch(() => ({}))) as { evidence?: ClubEvidence; error?: string };
    if (!res.ok || !j.evidence) return j.error ?? String(res.status);
    setData(j.evidence);
    return null;
  };
  if (err) return <p className="text-[13px] text-[#a83e28]">{err}</p>;
  if (!data) return <p className="text-[13px] text-slate-500">{T("Reading the goals and retests…", "Les markmiðin og endurprófin…")}</p>;
  return <ClubEvidenceView d={data} isEN={isEN} onDecide={decide} />;
}

export function ClubEvidenceView({ d, isEN, onDecide }: { d: ClubEvidence; isEN: boolean; onDecide?: (key: string, decision: "accepted" | "rejected", reason: string) => Promise<string | null> }) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const dateOf = (iso: string) => new Date(iso).toLocaleDateString(isEN ? "en-GB" : "is-IS", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const cell = (q: EvidenceQuality, s: EvidenceStyle) => d.cells.find((c) => c.quality === q && c.style === s) ?? null;
  const stylesUsed = STYLES.filter((s) => d.cells.some((c) => c.style === s));
  const qualitiesUsed = QUALITIES.filter((q) => d.cells.some((c) => c.quality === q));

  return (
    <div className="space-y-4">
      <section className={`${CARD} space-y-2 p-5`}>
        <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{T("Our evidence · rules compute — not AI · a finding is never a rule", "Okkar sönnunargögn · reglur reikna — ekki AI · niðurstaða er aldrei regla")}</p>
        <p className="font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">{L(d.verdict)}</p>
        <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-slate-700">{d.facts.map((f, i) => <li key={i}>{L(f)}</li>)}</ul>
        <p className="text-[12px] text-slate-500">{T("Confidence", "Vissa")}: {L(d.confidence)}</p>
      </section>

      {d.findings.length ? (
        <section className="space-y-3">
          {d.findings.map((f) => <FindingCard key={f.key} f={f} isEN={isEN} onDecide={onDecide} dateOf={dateOf} />)}
        </section>
      ) : null}

      {d.staleDecisions.length ? (
        <section className={`${CARD} p-4`}>
          <h3 className="text-[14px] font-semibold text-slate-900">{T("Earlier decisions the data no longer shows", "Fyrri ákvarðanir sem gögnin sýna ekki lengur")}</h3>
          <ul className="mt-2 space-y-1.5 text-[13px] text-slate-700">
            {d.staleDecisions.map((s) => (
              <li key={s.findingKey}><span className="font-medium">{s.decision === "accepted" ? T("Accepted", "Samþykkt") : T("Rejected", "Hafnað")} {dateOf(s.decidedAt)}:</span> {L(s.text)} <span className="text-slate-500">— {T("reason", "ástæða")}: {s.reason}</span></li>
            ))}
          </ul>
        </section>
      ) : null}

      {d.cells.length ? (
        <section className={`${CARD} p-4`}>
          <h3 className="text-[15px] font-semibold text-slate-900">{T("Goal by jump style", "Markmið eftir stökkstíl")}</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">{T(`Improved of judged · running in brackets. A group is compared from ${MIN_JUDGED} judged goals in ${MIN_ROUNDS}+ rounds.`, `Bættu sig af metnum · í gangi í sviga. Hópur er borinn saman frá ${MIN_JUDGED} metnum markmiðum í ${MIN_ROUNDS}+ lotum.`)}</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="py-1.5 pr-3 font-medium" scope="col">{T("Jump style", "Stökkstíll")}</th>
                  {qualitiesUsed.map((q) => <th key={q} className="py-1.5 pr-3 font-medium" scope="col">{L(QUALITY_LABEL[q])}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stylesUsed.map((s) => (
                  <tr key={s}>
                    <th className="py-2 pr-3 font-medium text-slate-800" scope="row">{L(STYLE_PLURAL[s]).replace(/^./, (c) => c.toUpperCase())}</th>
                    {qualitiesUsed.map((q) => {
                      const c = cell(q, s);
                      if (!c) return <td key={q} className="py-2 pr-3 text-slate-300">—</td>;
                      return (
                        <td key={q} className={`py-2 pr-3 tabular-nums ${c.readable ? "font-semibold text-slate-900" : "text-slate-600"}`} title={c.names.join(", ")}>
                          {c.judged ? `${c.improved}/${c.judged}` : "–"}{c.running ? <span className="ml-1 font-normal text-slate-400">({c.running})</span> : null}
                          {c.judged ? <span className="ml-1 text-[11px] font-normal text-slate-400">{c.rounds} {T(c.rounds === 1 ? "round" : "rounds", c.rounds === 1 ? "lota" : "lotur")}</span> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <ShowDetails label={{ EN: "How it is read", IS: "Hvernig lesið er" }}>
        <div className="space-y-2 text-[13px] leading-relaxed text-slate-700">
          <p>{L(d.method)}</p>
          <p className="text-[12px] text-slate-500">{T("Sources", "Heimildir")}: {d.citations.join(", ")}</p>
        </div>
      </ShowDetails>
    </div>
  );
}

function FindingCard({ f, isEN, onDecide, dateOf }: {
  f: ClubEvidence["findings"][number]; isEN: boolean; dateOf: (iso: string) => string;
  onDecide?: (key: string, decision: "accepted" | "rejected", reason: string) => Promise<string | null>;
}) {
  const L = (b: Bi) => (isEN ? b.en : b.is);
  const T = (en: string, is: string) => (isEN ? en : is);
  const [open, setOpen] = useState<"accepted" | "rejected" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pts = (x: number) => Math.round(x * 100);
  const submit = async () => {
    if (!onDecide || !open) return;
    setBusy(true); setErr(null);
    const e = await onDecide(f.key, open, reason);
    setBusy(false);
    if (e) setErr(e); else { setOpen(null); setReason(""); }
  };
  return (
    <article className={`${CARD} p-4`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded px-1.5 py-0.5 text-[11.5px] font-semibold ${f.strength === "clear" ? "bg-[#1c7a4a]/10 text-[#1c7a4a]" : "bg-[#de9328]/15 text-[#8a5a12]"}`}>
          {f.strength === "clear" ? T("Clear", "Skýrt") : T("Leaning", "Hallar")}
        </span>
        {f.decision ? (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px] font-semibold text-slate-600">
            {f.decision.decision === "accepted" ? T("Accepted as our finding", "Samþykkt sem okkar niðurstaða") : T("Rejected", "Hafnað")} · {dateOf(f.decision.decidedAt)}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[15px] font-semibold leading-snug text-slate-900">{L(f.text)}</p>
      <p className="mt-1 text-[12.5px] text-slate-600">
        {T(`Gap ${pts(f.gap)} points; 90% range ${pts(f.gapInterval[0])} to ${pts(f.gapInterval[1])}.`, `Munur ${pts(f.gap)} stig; 90% bil ${pts(f.gapInterval[0])} til ${pts(f.gapInterval[1])}.`)}{" "}
        {f.strength === "clear" ? T("The range stays above zero.", "Bilið er allt yfir núlli.") : T("The range reaches below zero: it could still be chance.", "Bilið nær niður fyrir núll: þetta gæti enn verið tilviljun.")}
      </p>
      {f.decision ? <p className="mt-1 text-[12.5px] text-slate-500">{T("Reason", "Ástæða")}: {f.decision.reason}</p> : null}
      {onDecide ? (
        open ? (
          <div className="mt-3 space-y-2">
            <label className="block text-[12.5px] font-medium text-slate-700">
              {open === "accepted" ? T("Why do you accept it? (required)", "Af hverju samþykkir þú hana? (skylda)") : T("Why do you reject it? (required)", "Af hverju hafnar þú henni? (skylda)")}
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] focus:border-[#2740e6] focus:outline-none" />
            </label>
            {err ? <p className="text-[12.5px] text-[#a83e28]">{err}</p> : null}
            <div className="flex gap-2">
              <button type="button" disabled={busy || reason.trim().length < 3} onClick={submit}
                className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-50">{busy ? T("Saving…", "Vista…") : T("Save", "Vista")}</button>
              <button type="button" onClick={() => { setOpen(null); setErr(null); }} className="rounded-lg px-3 py-1.5 text-[13px] text-slate-600 hover:bg-slate-50">{T("Cancel", "Hætta við")}</button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen("accepted")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-[13px] font-medium text-slate-800 hover:bg-slate-50">{T("Accept as our finding…", "Samþykkja sem okkar niðurstöðu…")}</button>
            <button type="button" onClick={() => setOpen("rejected")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-[13px] font-medium text-slate-800 hover:bg-slate-50">{T("Reject…", "Hafna…")}</button>
          </div>
        )
      ) : null}
      <p className="mt-2 text-[11.5px] text-slate-400">{T("Accepting logs it as our finding; it does not change any plan.", "Samþykki skráir hana sem okkar niðurstöðu; það breytir engu plani.")}</p>
    </article>
  );
}
