"use client";

/**
 * URU (coach.uru.zone) connection, coach view (2026-12-06). URU measures bar speed; its sets land in the same velocity
 * table as GymAware, so the suggested weight and the load–velocity profile below use them. Verdict → plain facts →
 * the client list (link a URU client to a player by hand) behind "Show details". The key is checked against URU,
 * stored encrypted, and never shown again.
 */
import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import type { UruStatus, UruSyncSummary } from "@/lib/integrations/uru/sync";

async function call(path: string, init?: RequestInit) {
  const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
  const res = await fetch(path, { ...init, headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, cache: "no-store" });
  const j = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) throw new Error((j?.error as string) ?? `Error ${res.status}`);
  return j;
}

const fmtDate = (iso: string | null, isIS: boolean) =>
  iso ? new Date(iso).toLocaleString(isIS ? "is-IS" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export default function UruConnectPanel({ lang }: { lang: "EN" | "IS" }) {
  const isIS = lang === "IS";
  const [st, setSt] = useState<UruStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState<null | "connect" | "sync" | "remove">(null);
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const load = useCallback(async () => {
    try {
      setSt((await call("/api/integrations/uru")) as unknown as UruStatus);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const j = (await call("/api/integrations/uru")) as unknown as UruStatus;
        if (alive) setSt(j);
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { alive = false; };
  }, []);

  const connect = async () => {
    setBusy("connect"); setErr(null);
    try {
      await call("/api/integrations/uru", { method: "POST", body: JSON.stringify({ apiKey: key }) });
      setKey("");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  };
  const sync = async () => {
    setBusy("sync"); setErr(null);
    try { await call("/api/integrations/uru/sync", { method: "POST", body: "{}" }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  };
  const remove = async () => {
    setBusy("remove"); setErr(null);
    try { await call("/api/integrations/uru", { method: "DELETE" }); setConfirmRemove(false); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  };
  const link = async (linkId: string, playerId: string) => {
    setErr(null);
    try { await call("/api/integrations/uru/map", { method: "POST", body: JSON.stringify({ linkId, playerId: playerId || null }) }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  const label = <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isIS ? "URU stangarhraði" : "URU bar speed"}</div>;
  const errBox = err ? <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{err}</div> : null;

  if (!st) return <section className="rounded-xl border border-slate-200 bg-white p-4">{label}<p className="mt-1 text-sm text-slate-500">{isIS ? "Hleð…" : "Loading…"}</p>{errBox}</section>;

  if (!st.connected) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        {label}
        <p className="font-display mt-0.5 text-[16px] font-bold leading-snug text-slate-900">{isIS ? "URU er ekki tengt." : "URU is not connected."}</p>
        <ul className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">
          <li>{isIS ? "Á coach.uru.zone: Settings → API, samþykktu skilmálana og búðu til lykil (URU þarf fyrst að opna API-aðgang fyrir þjálfaraaðganginn)." : "On coach.uru.zone: Settings → API, accept the terms and create a key (URU must first enable API access for the coach account)."}</li>
          <li>{isIS ? "Límdu lykilinn hér. Hann er prófaður hjá URU, geymdur dulkóðaður og aldrei sýndur aftur." : "Paste the key here. It is checked with URU, stored encrypted and never shown again."}</li>
          <li>{isIS ? "Aðeins leikmenn sem kveikja á deilingu í URU-appinu sjást." : "Only players who turn sharing on in the URU app are visible."}</li>
        </ul>
        <div className="mt-2 flex flex-wrap gap-2">
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="uru_ck_…"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2740e6]" />
          <button type="button" disabled={!key.trim() || busy != null} onClick={connect}
            className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy === "connect" ? (isIS ? "Prófa…" : "Checking…") : (isIS ? "Tengja URU" : "Connect URU")}
          </button>
        </div>
        {errBox}
      </section>
    );
  }

  const active = st.clients.filter((c) => c.consent);
  const matched = active.filter((c) => c.playerId);
  const unmatched = active.filter((c) => !c.playerId);
  const s: UruSyncSummary | null = st.lastSyncSummary;
  const verdict = !st.lastSyncAt
    ? (isIS ? "URU tengt — ekkert sótt enn." : "URU connected — nothing synced yet.")
    : isIS ? `URU tengt: ${matched.length} af ${active.length} leikmönnum paraðir.` : `URU connected: ${matched.length} of ${active.length} players linked.`;
  const facts: string[] = [];
  if (st.lastSyncAt && s) {
    facts.push(isIS
      ? `Síðast sótt ${fmtDate(st.lastSyncAt, true)}: ${s.setsStored} sett úr ${s.sessions} æfingum, ${s.withSpeed} með hraða.`
      : `Last sync ${fmtDate(st.lastSyncAt, false)}: ${s.setsStored} sets from ${s.sessions} sessions, ${s.withSpeed} with speed.`);
  }
  if (unmatched.length) facts.push(isIS ? `${unmatched.length} ekki paraðir við leikmann — veldu leikmann í „Sýna nánar“; gögn þeirra eru ekki sótt fyrr.` : `${unmatched.length} not linked to a player — pick one under "Show details"; their data is not synced until then.`);
  if (s?.consentWithdrawn) facts.push(isIS ? `${s.consentWithdrawn} slökktu á deilingu: URU-sett þeirra (${s.rowsRemoved}) voru fjarlægð.` : `${s.consentWithdrawn} turned sharing off: their URU sets (${s.rowsRemoved}) were removed.`);
  facts.push(isIS ? "Sett fara í sömu hraðatöflu og GymAware: ráðlögð þyngd og hraðaprófíll nota þau. Sótt sjálfkrafa kl. 04:30." : "Sets go into the same velocity table as GymAware: the suggested weight and the load–velocity profile use them. Synced automatically at 04:30.");

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      {label}
      <p className="font-display mt-0.5 text-[16px] font-bold leading-snug text-slate-900">{verdict}</p>
      <ul className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy != null} onClick={sync} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy === "sync" ? (isIS ? "Sæki frá URU… (allt að mínútu)" : "Syncing URU… (up to a minute)") : (isIS ? "Sækja URU gögn" : "Sync URU")}
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-[12px] font-medium text-[#2740e6]">
          {open ? (isIS ? "Fela nánar ▴" : "Hide details ▴") : (isIS ? "Sýna nánar ▾" : "Show details ▾")}
        </button>
      </div>
      {errBox}
      {open ? (
        <div className="mt-3 space-y-3">
          {s?.warnings?.length ? (
            <ul className="space-y-0.5 text-[11.5px] text-amber-700">{s.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-1 pr-3">{isIS ? "URU notandi" : "URU client"}</th><th className="py-1 pr-3">{isIS ? "Leikmaður" : "Player"}</th><th className="py-1">{isIS ? "Pörun" : "Link"}</th>
              </tr></thead>
              <tbody>
                {st.clients.map((c) => (
                  <tr key={c.linkId} className="border-t border-slate-100">
                    <td className="py-1 pr-3 text-slate-800">{c.uruName ?? "—"}{!c.consent ? <span className="ml-1 text-[11px] text-slate-400">({isIS ? "deilir ekki" : "not sharing"})</span> : null}</td>
                    <td className="py-1 pr-3">
                      <select value={c.playerId ?? ""} disabled={!c.consent} onChange={(e) => void link(c.linkId, e.target.value)}
                        className="max-w-[14rem] rounded border border-slate-300 px-1.5 py-0.5 text-[12.5px]">
                        <option value="">{isIS ? "— enginn —" : "— none —"}</option>
                        {st.players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </td>
                    <td className="py-1 text-[11.5px] text-slate-500">{c.method === "manual" ? (isIS ? "handvirkt" : "by hand") : c.method === "name" ? (isIS ? "nafn" : "name") : c.method === "name_initial" ? (isIS ? "nafn + upphafsstafur" : "name + initial") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11.5px] text-slate-500">
            {isIS
              ? `Lykill ${st.keyHint ?? ""}${st.coachName ? ` · þjálfari í URU: ${st.coachName}` : ""}. URU gefur meðalhraða í lyftunni (mean concentric speed) í hverju setti; engan topphraða og ekki hverja endurtekningu. Þyngd á handlóðum er á hvert lóð.`
              : `Key ${st.keyHint ?? ""}${st.coachName ? ` · URU coach: ${st.coachName}` : ""}. URU gives each set's mean concentric speed; no peak speed and no per-rep series. Dumbbell weights are per dumbbell.`}
          </p>
          {confirmRemove ? (
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="text-slate-700">{isIS ? "Fjarlægja lykilinn? Sett sem þegar eru sótt haldast." : "Remove the key? Sets already synced stay."}</span>
              <button type="button" disabled={busy != null} onClick={remove} className="rounded-lg bg-[#a83e28] px-2.5 py-1 font-semibold text-white">{isIS ? "Já, aftengja" : "Yes, disconnect"}</button>
              <button type="button" onClick={() => setConfirmRemove(false)} className="text-slate-500">{isIS ? "Hætta við" : "Cancel"}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmRemove(true)} className="text-[12px] text-[#a83e28]">{isIS ? "Aftengja URU" : "Disconnect URU"}</button>
          )}
        </div>
      ) : null}
    </section>
  );
}
