"use client";

/**
 * Admin: drill sharing between clubs (roadmap 2027 item 10). A MicroPulse admin switches a club's sharing on after the
 * club's written consent (date required; the terms version is stored), or off at any time. Every change is logged.
 */
import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/client/authFetch";
import { useLang } from "@/lib/lang";

type Team = { id: string; name: string | null };
type Consent = { team_id: string; sharing: boolean; terms_version: string | null; consent_date: string | null; consent_note: string | null; set_at: string };
type Data = { teams: Team[]; consent: Consent[]; log: Consent[]; terms: { en: string; is: string }; termsVersion: string };

export default function AdminDrillSharePage() {
  const [lang] = useLang();
  const is = lang === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const fetchData = useCallback(async (): Promise<{ data?: Data; error?: string }> => {
    const res = await authFetch("/api/admin/drill-share", { cache: "no-store" });
    const j = (await res.json().catch(() => ({}))) as Data & { error?: string };
    return res.ok ? { data: j } : { error: j.error ?? String(res.status) };
  }, []);
  useEffect(() => {
    let alive = true;
    fetchData().then((r) => { if (!alive) return; if (r.data) setData(r.data); else setErr(r.error ?? "Failed"); });
    return () => { alive = false; };
  }, [fetchData]);

  const set = async (teamId: string, sharing: boolean) => {
    setBusy(teamId); setErr(null);
    const res = await authFetch("/api/admin/drill-share", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_id: teamId, sharing, consent_date: dates[teamId] ?? null, note: notes[teamId] ?? null }) });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!res.ok) { setErr(j.error ?? String(res.status)); return; }
    const r = await fetchData();
    if (r.data) setData(r.data); else setErr(r.error ?? "Failed");
  };

  if (!data) return <p className="text-sm text-muted-foreground">{err ?? T("Loading…", "Sæki…")}</p>;
  const byTeam = new Map(data.consent.map((c) => [c.team_id, c]));
  const name = (id: string) => data.teams.find((t) => t.id === id)?.name ?? id.slice(0, 8);
  const sharingCount = data.consent.filter((c) => c.sharing).length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{T("Drill sharing between clubs", "Drilludeiling milli félaga")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{T(`${sharingCount} club(s) share now. The pool opens for sharing clubs at 3. Switch a club on only after its written consent.`, `${sharingCount} félag/félög deila núna. Safnið opnast fyrir félög sem deila við 3. Kveiktu aðeins á félagi eftir skriflegt samþykki þess.`)}</p>
      </div>
      <details className="rounded-lg border p-3 text-sm">
        <summary className="cursor-pointer font-medium">{T("Terms", "Skilmálar")} · {data.termsVersion}</summary>
        <p className="mt-2 leading-relaxed">{is ? data.terms.is : data.terms.en}</p>
      </details>
      {err ? <p className="text-sm text-red-700">{err}</p> : null}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2" scope="col">{T("Club", "Félag")}</th>
              <th className="px-3 py-2" scope="col">{T("Sharing", "Deilir")}</th>
              <th className="px-3 py-2" scope="col">{T("Written consent (date)", "Skriflegt samþykki (dags.)")}</th>
              <th className="px-3 py-2" scope="col">{T("Note", "Athugasemd")}</th>
              <th className="px-3 py-2" scope="col"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.teams.map((t) => {
              const c = byTeam.get(t.id);
              const on = !!c?.sharing;
              return (
                <tr key={t.id}>
                  <td className="px-3 py-2 font-medium">{t.name ?? t.id.slice(0, 8)}</td>
                  <td className="px-3 py-2">{on ? T(`Yes · since consent ${c?.consent_date} · ${c?.terms_version}`, `Já · samþykki ${c?.consent_date} · ${c?.terms_version}`) : T("No", "Nei")}</td>
                  <td className="px-3 py-2">{on ? null : <input type="date" value={dates[t.id] ?? ""} onChange={(e) => setDates((d) => ({ ...d, [t.id]: e.target.value }))} className="rounded border px-2 py-1" aria-label={T("Consent date", "Dagsetning samþykkis")} />}</td>
                  <td className="px-3 py-2"><input value={notes[t.id] ?? ""} onChange={(e) => setNotes((d) => ({ ...d, [t.id]: e.target.value }))} placeholder={T("e.g. signed by the club's chair", "t.d. undirritað af formanni")} maxLength={500} className="w-full rounded border px-2 py-1" /></td>
                  <td className="px-3 py-2 text-right">
                    {on
                      ? <button type="button" disabled={busy === t.id} onClick={() => set(t.id, false)} className="rounded border px-3 py-1 font-medium disabled:opacity-50">{T("Stop sharing", "Hætta að deila")}</button>
                      : <button type="button" disabled={busy === t.id || !dates[t.id]} onClick={() => set(t.id, true)} className="rounded bg-[#2740e6] px-3 py-1 font-medium text-white disabled:opacity-50">{T("Switch on", "Kveikja")}</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.log.length ? (
        <div>
          <h2 className="text-sm font-semibold">{T("Log", "Saga")}</h2>
          <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
            {data.log.map((l, i) => <li key={i}>{l.set_at.slice(0, 16).replace("T", " ")} · {name(l.team_id)} · {l.sharing ? T("on", "kveikt") : T("off", "slökkt")}{l.consent_date ? ` · ${T("consent", "samþykki")} ${l.consent_date}` : ""}{l.consent_note ? ` · ${l.consent_note}` : ""}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
