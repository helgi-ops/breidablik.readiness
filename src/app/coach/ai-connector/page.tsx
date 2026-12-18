"use client";

/**
 * Coach view — the team AI connector (roadmap 2027 item 6, 2026-12-18): let the coach's own AI (Claude, Cursor, …)
 * read MicroPulse through MCP with a read key for this team.
 *
 * Layered read: (0) one sentence — can the team's AI read MicroPulse, and are names shared → (1) what it can read,
 * what never goes out, the names rule → actions (make a key, revoke, names switch) → (2) setup snippets, the player
 * code list and the latest use behind "Show details". The key is shown once; only its hash is stored.
 */
import * as React from "react";
import Link from "next/link";
import ShowDetails from "@/components/common/ShowDetails";
import { useLang } from "@/lib/lang";
import { authFetch } from "@/lib/client/authFetch";
import { useInBrowser } from "@/lib/client/useInBrowser";

type Key = { id: string; label: string; token_hint: string; created_at: string; expires_at: string; last_used_at: string | null; revoked_at: string | null };
type Audit = { action: string; ok: boolean; at: string; token_id: string | null };
type Data = { readAt: number; teamName: string | null; shareNames: boolean; keys: Key[]; audit: Audit[]; codes: Array<{ name: string; code: string }> };

const CARD = "rounded-2xl bg-white shadow-card";

export default function AiConnectorPage() {
  return useInBrowser() ? <Connector /> : null;
}

function Connector() {
  const [langRaw] = useLang();
  const is = langRaw === "IS";
  const T = (en: string, isText: string) => (is ? isText : en);
  const [d, setD] = React.useState<Data | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [label, setLabel] = React.useState("");
  const [days, setDays] = React.useState(90);
  const [fresh, setFresh] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);
  const [reload, setReload] = React.useState(0);
  const endpoint = typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "/api/mcp";

  React.useEffect(() => {
    let off = false;
    (async () => {
      try {
        const res = await authFetch("/api/coach/ai-connector", { cache: "no-store" });
        const json = await res.json();
        if (off) return;
        if (!res.ok || !json.ok) { setErr(json.error ?? "Could not read the connector."); return; }
        setErr(null);
        setD({ ...(json as Omit<Data, "readAt">), readAt: Date.now() });
      } catch { if (!off) setErr("Could not read the connector."); }
    })();
    return () => { off = true; };
  }, [reload]);

  const post = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await authFetch("/api/coach/ai-connector", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok || !json.ok) { setErr(json.error ?? T("That did not work.", "Það tókst ekki.")); return null; }
      setErr(null);
      setReload((n) => n + 1);
      return json as { key?: string };
    } finally { setBusy(false); }
  };
  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 2000); } catch { setCopied(null); }
  };

  const now = d?.readAt ?? 0;
  const active = (d?.keys ?? []).filter((k) => !k.revoked_at && Date.parse(k.expires_at) > now);
  const lastUse = active.map((k) => k.last_used_at).filter((x): x is string => !!x).sort().pop() ?? null;
  const date = (s: string) => new Date(s).toLocaleDateString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  const when = (s: string) => new Date(s).toLocaleString(is ? "is-IS" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const keyText = fresh ?? "mpk_…";
  const snippets = [
    { id: "code", title: "Claude Code", text: `claude mcp add --transport http micropulse ${endpoint} --header "Authorization: Bearer ${keyText}"` },
    { id: "cursor", title: T("Cursor and other apps with remote MCP (JSON)", "Cursor og önnur forrit með fjartengt MCP (JSON)"), text: JSON.stringify({ mcpServers: { micropulse: { url: endpoint, headers: { Authorization: `Bearer ${keyText}` } } } }, null, 2) },
    { id: "desktop", title: T("Claude Desktop (claude_desktop_config.json, needs Node)", "Claude Desktop (claude_desktop_config.json, þarf Node)"), text: JSON.stringify({ mcpServers: { micropulse: { command: "npx", args: ["-y", "mcp-remote", endpoint, "--header", "Authorization:${MICROPULSE_AUTH}"], env: { MICROPULSE_AUTH: `Bearer ${keyText}` } } } }, null, 2) },
  ];
  const ACTION: Record<string, [string, string]> = {
    "key.create": ["Key made", "Lykill búinn til"], "key.revoke": ["Key revoked", "Lykill afturkallaður"],
    "names.on": ["Names switched on", "Kveikt á nöfnum"], "names.off": ["Names switched off", "Slökkt á nöfnum"],
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
      <div>
        <Link href="/coach/settings" className="text-[12px] text-slate-500 hover:text-slate-800">← {T("Settings", "Stillingar")}</Link>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-slate-900">{T("AI connector", "Gervigreindartenging")}</h1>
        <p className="mt-1 max-w-3xl text-[13.5px] text-slate-600">
          {T("Let your own AI assistant read MicroPulse — ask it \"who is short on running before Saturday?\" and it answers from MicroPulse's rules, with the numbers and the method.",
            "Leyfðu þinni eigin gervigreind að lesa MicroPulse — spurðu hana „hver er stuttur á hlaupum fyrir laugardag?“ og hún svarar úr reglum MicroPulse, með tölunum og aðferðinni.")}
        </p>
      </div>

      {err ? <p className="text-[13px] text-[#a83e28]">{err}</p> : null}
      {!d && !err ? <p className="text-[13px] text-slate-500">{T("Reading…", "Les…")}</p> : null}

      {d ? (
        <>
          <section className={`${CARD} p-4 md:p-5`}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{d.teamName ?? ""} · {T("read-only · this team only", "aðeins lestur · aðeins þetta lið")}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[19px] font-semibold leading-snug text-slate-900">
              {active.length
                ? T(`Your team's AI can read MicroPulse: ${active.length} active key${active.length === 1 ? "" : "s"}${lastUse ? `, last used ${when(lastUse)}` : ", not used yet"}. Player names are ${d.shareNames ? "shared" : "not shared (codes)"}.`,
                  `Gervigreind liðsins getur lesið MicroPulse: ${active.length} ${active.length === 1 ? "virkur lykill" : "virkir lyklar"}${lastUse ? `, síðast notaður ${when(lastUse)}` : ", ekki notaður enn"}. Nöfn leikmanna ${d.shareNames ? "fara með" : "fara ekki með (kóðar)"}.`)
                : T("No AI reads MicroPulse yet. Make a read key below to connect yours.", "Engin gervigreind les MicroPulse enn. Búðu til lestrarlykil hér fyrir neðan til að tengja þína.")}
            </p>
            <ul className="mt-2 space-y-1.5 text-[13.5px] text-slate-700">
              <li>• {T("It can read: the training week against the match, this week's drill suggestion, the team's drills by type, and planned against played. Each answer is MicroPulse's rules with its method and sources — the AI explains, the rules decide.", "Hún getur lesið: æfingavikuna á móti leiknum, drillutillögu vikunnar, drillur liðsins eftir gerð og áætlað á móti spiluðu. Hvert svar eru reglur MicroPulse með aðferð og heimildum — gervigreindin útskýrir, reglurnar ákveða.")}</li>
              <li>• {T("It never gets: wellness answers, the readiness colour, injuries or anything medical. It cannot change anything.", "Hún fær aldrei: svör úr innritun, lit dagsins, meiðsli eða neitt læknisfræðilegt. Hún getur engu breytt.")}</li>
              <li>• {d.shareNames
                ? T("Names are on: player names go to the company that runs your AI.", "Kveikt er á nöfnum: nöfn leikmanna fara til fyrirtækisins sem rekur gervigreindina þína.")
                : T("Names are off: each player goes out as a code (P-xxxx); the code list is under Show details.", "Slökkt er á nöfnum: hver leikmaður fer út sem kóði (P-xxxx); kóðalistinn er undir Sýna nánar.")}</li>
            </ul>
          </section>

          {fresh ? (
            <section className={`${CARD} border border-[#2740e6]/40 p-4 md:p-5`}>
              <p className="text-[13.5px] font-semibold text-slate-900">{T("Your new key — copy it now. It is shown only this once.", "Nýi lykillinn þinn — afritaðu hann núna. Hann birtist aðeins þetta eina sinn.")}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded bg-slate-100 px-2 py-1.5 text-[12.5px] text-slate-900 select-all">{fresh}</code>
                <button type="button" onClick={() => copy(fresh, "key")} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1f33c0]">{copied === "key" ? T("Copied", "Afritað") : T("Copy", "Afrita")}</button>
              </div>
              <p className="mt-2 text-[12.5px] text-slate-600">{T("Paste it into your AI app with one of the setups under \"How to connect\" below. Treat it like a password: anyone with it can read this team's load and drills.", "Settu hann inn í gervigreindarforritið með einni af uppsetningunum undir „Hvernig á að tengja“ hér fyrir neðan. Farðu með hann eins og lykilorð: hver sem hefur hann getur lesið álag og drillur liðsins.")}</p>
            </section>
          ) : null}

          <section className={`${CARD} p-4 md:p-5`}>
            <h2 className="text-[16px] font-semibold text-slate-900">{T("Read keys", "Lestrarlyklar")}</h2>
            <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={async (e) => {
              e.preventDefault();
              const out = await post({ action: "create", label, days });
              if (out?.key) { setFresh(out.key); setLabel(""); }
            }}>
              <label className="flex min-w-0 flex-1 flex-col text-[12px] text-slate-500">{T("Name (e.g. the AI it is for)", "Heiti (t.d. hvaða gervigreind)")}
                <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder={T("Helgi's Claude", "Claude hjá Helga")} className="mt-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[13.5px] text-slate-900" />
              </label>
              <label className="flex flex-col text-[12px] text-slate-500">{T("Works for", "Gildir í")}
                <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[13.5px] text-slate-900">
                  {[30, 90, 180].map((n) => <option key={n} value={n}>{n} {T("days", "daga")}</option>)}
                </select>
              </label>
              <button type="submit" disabled={busy || !label.trim()} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1f33c0] disabled:opacity-60">{T("Make a key", "Búa til lykil")}</button>
            </form>
            {d.keys.length ? (
              <ul className="mt-3 divide-y divide-slate-100 text-[13px]">
                {d.keys.map((k) => {
                  const dead = !!k.revoked_at || Date.parse(k.expires_at) <= now;
                  return (
                    <li key={k.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
                      <span className={`min-w-0 flex-1 font-medium ${dead ? "text-slate-400 line-through" : "text-slate-900"}`}>{k.label} <span className="font-mono text-[12px] font-normal text-slate-500">…{k.token_hint}</span></span>
                      <span className="text-[12px] text-slate-500">
                        {k.revoked_at ? T(`revoked ${date(k.revoked_at)}`, `afturkallaður ${date(k.revoked_at)}`) : dead ? T(`expired ${date(k.expires_at)}`, `rann út ${date(k.expires_at)}`) : T(`until ${date(k.expires_at)}`, `til ${date(k.expires_at)}`)}
                        {" · "}{k.last_used_at ? T(`last used ${when(k.last_used_at)}`, `síðast notaður ${when(k.last_used_at)}`) : T("never used", "aldrei notaður")}
                      </span>
                      {!dead ? <button type="button" disabled={busy} onClick={() => post({ action: "revoke", id: k.id })} className="rounded border border-slate-200 px-2 py-0.5 text-[12px] font-medium text-[#a83e28] hover:bg-slate-50">{T("Revoke", "Afturkalla")}</button> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>

          <section className={`${CARD} p-4 md:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold text-slate-900">{T("Player names", "Nöfn leikmanna")}</h2>
                <p className="mt-1 text-[13px] text-slate-600">{T("Off by default. When on, names go to the company that runs your AI (e.g. Anthropic or OpenAI) — switch it on only if the club has agreed. Every change is logged.", "Sjálfgefið slökkt. Þegar kveikt er fara nöfn til fyrirtækisins sem rekur gervigreindina (t.d. Anthropic eða OpenAI) — kveiktu aðeins ef félagið hefur samþykkt það. Hver breyting er skráð.")}</p>
              </div>
              <button type="button" role="switch" aria-checked={d.shareNames} disabled={busy} onClick={() => post({ action: "share_names", value: !d.shareNames })}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${d.shareNames ? "bg-[#2740e6] text-white" : "bg-slate-100 text-slate-700"}`}>
                {d.shareNames ? T("Names on", "Kveikt á nöfnum") : T("Names off (codes)", "Slökkt á nöfnum (kóðar)")}
              </button>
            </div>
          </section>

          <section className={`${CARD} p-4 md:p-5`}>
            <ShowDetails label={{ EN: "How to connect, the code list and the latest use", IS: "Hvernig á að tengja, kóðalistinn og síðasta notkun" }}>
              <div className="space-y-4">
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900">{T("How to connect", "Hvernig á að tengja")}</h3>
                  <p className="mt-1 text-[12.5px] text-slate-600">{T(`The address is ${endpoint}. ${fresh ? "Your new key is already in the setups below." : "Put your key where it says mpk_…."} Connectors in the claude.ai web app and in ChatGPT need a sign-in flow (OAuth) that comes in a later step.`, `Slóðin er ${endpoint}. ${fresh ? "Nýi lykillinn er þegar kominn í uppsetningarnar hér fyrir neðan." : "Settu lykilinn þinn þar sem stendur mpk_…."} Tenglar í vefútgáfu claude.ai og í ChatGPT þurfa innskráningarflæði (OAuth) sem kemur í seinna skrefi.`)}</p>
                  {snippets.map((s) => (
                    <div key={s.id} className="mt-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12.5px] font-medium text-slate-700">{s.title}</p>
                        <button type="button" onClick={() => copy(s.text, s.id)} className="text-[12px] font-medium text-[#2740e6] hover:underline">{copied === s.id ? T("Copied", "Afritað") : T("Copy", "Afrita")}</button>
                      </div>
                      <pre className="mt-1 overflow-x-auto rounded bg-slate-100 p-2 text-[11.5px] text-slate-800">{s.text}</pre>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900">{T("Player codes", "Kóðar leikmanna")}</h3>
                  <p className="mt-1 text-[12.5px] text-slate-600">{T("With names off, your AI sees these codes. They stay the same for each player.", "Þegar slökkt er á nöfnum sér gervigreindin þessa kóða. Þeir haldast þeir sömu fyrir hvern leikmann.")}</p>
                  <div className="mt-1 grid grid-cols-1 gap-x-6 text-[12.5px] sm:grid-cols-2">
                    {d.codes.map((c) => <div key={c.code} className="flex justify-between gap-3 border-b border-slate-100 py-1"><span className="text-slate-800">{c.name}</span><span className="font-mono text-slate-600">{c.code}</span></div>)}
                  </div>
                </div>
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900">{T("Latest use and changes", "Síðasta notkun og breytingar")}</h3>
                  {d.audit.length ? (
                    <ul className="mt-1 divide-y divide-slate-100 text-[12.5px]">
                      {d.audit.map((a, i) => (
                        <li key={i} className="flex gap-3 py-1">
                          <span className="w-32 shrink-0 text-slate-500">{when(a.at)}</span>
                          <span className="min-w-0 flex-1 text-slate-700">{a.action.startsWith("tool:") ? T(`AI read: ${a.action.slice(5)}`, `Gervigreind las: ${a.action.slice(5)}`) : T(...(ACTION[a.action] ?? [a.action, a.action]))}{a.ok ? "" : T(" (failed)", " (mistókst)")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-[12.5px] text-slate-500">{T("Nothing yet.", "Ekkert enn.")}</p>}
                </div>
              </div>
            </ShowDetails>
          </section>
        </>
      ) : null}
    </div>
  );
}
