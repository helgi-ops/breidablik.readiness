"use client";

/**
 * TeamBreaksManager — coach declares team rest periods (breaks). During a break
 * the system suppresses check-in/RPE reminders, doesn't penalise streak/
 * compliance, and doesn't flag missed check-ins. Players get a real break.
 */

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { invalidateJsonCached } from "@/lib/client/getJsonCached";
import { useLang } from "@/lib/lang";

type Break = { id: string; start_date: string; end_date: string; label: string | null };
type ReturnPhase = { in_return: boolean; day: number; total_days: number; ease_pct: number; label: string | null; break_end: string | null };

export default function TeamBreaksManager({ teamId }: { teamId: string | null }) {
  const [lang] = useLang();
  const [breaks, setBreaks] = useState<Break[]>([]);
  const [ret, setRet] = useState<ReturnPhase | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const t = lang === "EN"
    ? { title: "Team breaks", sub: "During a break, players get a full rest — no reminders, no missed-check-in flags, and break days don't count against streak or compliance. The system also eases the return afterwards.",
        from: "From", to: "To", label: "Label (optional)", add: "Add break", none: "No upcoming breaks.", remove: "Remove", on: "on break",
        retTitle: "Returning from break — ease in", retBody: (d: number, n: number, e: number) => `Day ${d} of ${n} back. ACWR is low after a break and the first sessions are the injury window — keep today around ${e}% of normal load, then ramp up.` }
    : { title: "Frí liðsins", sub: "Í fríi fá leikmenn fullt frí — engar áminningar, engir „missti check-in“ fánar, og frídagar telja ekki gegn streak eða compliance. Kerfið mildar líka endurkomuna á eftir.",
        from: "Frá", to: "Til", label: "Heiti (valfrjálst)", add: "Bæta við fríi", none: "Engin frí framundan.", remove: "Eyða", on: "í fríi",
        retTitle: "Endurkoma úr fríi — mildaðu álagið", retBody: (d: number, n: number, e: number) => `Dagur ${d} af ${n} til baka. ACWR er lágt eftir frí og fyrstu æfingarnar eru meiðsla-glugginn — haltu deginum í dag um ${e}% af venjulegu álagi og rampaðu svo upp.` };

  const load = useCallback(async () => {
    if (!teamId) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch(`/api/coach/team/breaks?team_id=${encodeURIComponent(teamId)}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const json = await res.json();
      if (json.ok) { setBreaks(json.breaks as Break[]); setRet((json.returnPhase as ReturnPhase) ?? null); }
    } catch { /* soft */ }
  }, [teamId]);

  useEffect(() => { void load(); }, [load]);

  async function add() {
    if (!start || !end) return;
    setBusy(true); setErr(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Not signed in");
      const res = await fetch(`/api/coach/team/breaks`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ teamId, startDate: start, endDate: end, label: label || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) { setErr(json.error ?? "Failed"); return; }
      invalidateJsonCached("/api/coach/team/breaks");
      setStart(""); setEnd(""); setLabel("");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      await fetch(`/api/coach/team/breaks?id=${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${session.access_token}` } });
      invalidateJsonCached("/api/coach/team/breaks");
      await load();
    } catch { /* soft */ }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">🌴 {t.title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{t.sub}</p>
      </div>

      {/* Return-to-training ease-in banner (injury window after a break). */}
      {ret?.in_return && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
          <div className="text-[12px] font-semibold text-amber-900">↩︎ {t.retTitle}</div>
          <div className="mt-0.5 text-[11px] text-amber-800">{t.retBody(ret.day, ret.total_days, ret.ease_pct)}</div>
          <div className="mt-1.5 flex items-center gap-1.5">
            {Array.from({ length: ret.total_days }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < ret.day ? "bg-amber-500" : "bg-amber-200"}`} />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-600">{t.from}</label>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-600">{t.to}</label>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
        </div>
        <div className="flex flex-col gap-1 flex-1 min-w-[9rem]">
          <label className="text-[11px] font-medium text-slate-600">{t.label}</label>
          <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
        </div>
        <button onClick={add} disabled={busy || !start || !end}
          className="h-9 rounded-lg bg-neutral-900 px-3 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50">
          {t.add}
        </button>
      </div>

      {err && <div className="text-xs text-red-600">{err}</div>}

      {breaks.length === 0 ? (
        <div className="text-sm text-slate-500">{t.none}</div>
      ) : (
        <ul className="space-y-1.5">
          {breaks.map((b) => {
            const active = b.start_date <= today && today <= b.end_date;
            return (
              <li key={b.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-800">
                  <span className="font-medium tabular-nums">{b.start_date} → {b.end_date}</span>
                  {b.label ? <span className="text-slate-500"> · {b.label}</span> : null}
                  {active && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">{t.on}</span>}
                </span>
                <button onClick={() => remove(b.id)} className="text-xs text-red-600 hover:text-red-800">{t.remove}</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
