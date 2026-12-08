"use client";

/**
 * Suggested weights from bar speed, coach view (2026-12-06): what each player's Today card suggests for the trap-bar
 * deadlift (and any lift the session gives a speed zone), where the number comes from, and what his newest measured day
 * changed. Verdict → plain facts → the per-player table behind "Show details". Read live from /api/coach/vbt-load
 * (the same maths as the player's card, loadFromSpeed.ts). Never the readiness colour.
 */
import { useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import type { CoachVbtLoadResponse } from "@/app/api/coach/vbt-load/route";
import { STALE_DAYS, VBT_LOAD_CITATION } from "@/lib/micropulse/vbtLoad/loadFromSpeed";
import { QUALITY_LABEL } from "@/lib/micropulse/goalPlan/common";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";

const zt = (z: { min: number; max: number | null }) => (z.max == null ? `≥ ${z.min.toFixed(2)}` : `${z.min.toFixed(2)}–${z.max.toFixed(2)}`);

export default function VbtLoadSuggestPanel({ lang }: { lang: "EN" | "IS" }) {
  const isIS = lang === "IS";
  const [data, setData] = useState<CoachVbtLoadResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? "";
        const res = await fetch("/api/coach/vbt-load", { headers: { Authorization: `Bearer ${tok}` }, cache: "no-store" });
        const j = (await res.json().catch(() => null)) as (CoachVbtLoadResponse & { error?: string }) | null;
        if (!alive) return;
        if (!res.ok || !j?.rows) setErr(j?.error ?? "Failed to load");
        else setData(j);
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Failed to load");
      }
    })();
    return () => { alive = false; };
  }, []);

  const read = useMemo(() => {
    if (!data) return null;
    const withKg = data.rows.filter((r) => r.byDay.some((d) => d.suggestion));
    const players = new Set(withKg.map((r) => r.playerId)).size;
    // Per lift: how many get a weight, and from what.
    const perLift = data.lifts.map((l) => {
      const rs = withKg.filter((r) => r.liftId === l.id);
      return { name: l.name, n: rs.length, own: rs.filter((r) => r.model?.method === "own_line").length, slope: rs.filter((r) => r.model?.method === "own_slope").length, last: rs.filter((r) => r.model?.method === "last_set").length };
    }).filter((x) => x.n > 0);
    const liftName = new Map(data.lifts.map((l) => [l.id, l.name]));
    const latest = data.rows.reduce<string | null>((a, r) => (r.model && (!a || r.model.latestDate > a) ? r.model.latestDate : a), null);
    const ageDays = latest ? Math.round((Date.parse(`${data.date}T12:00:00Z`) - Date.parse(`${latest}T12:00:00Z`)) / 86_400_000) : null;
    const changes = data.rows.flatMap((r) => r.byDay.filter((d) => d.md === "MD-4" && d.change).map((d) => ({ r, c: d.change!, lift: liftName.get(r.liftId) ?? r.liftId })));
    const noZone = data.lifts.filter((l) => !data.rows.some((r) => r.liftId === l.id && r.byDay.length) && l.players > 0);
    // Players whose 8-week goal plan sets the zone on at least one day (counted once, by goal).
    const goalOf = new Map<string, GoalQuality>();
    for (const r of data.rows) { const g = r.byDay.find((d) => d.goal)?.goal; if (g) goalOf.set(r.playerId, g); }
    const byGoal = new Map<GoalQuality, number>();
    for (const g of goalOf.values()) byGoal.set(g, (byGoal.get(g) ?? 0) + 1);
    return { withKg, players, perLift, latest, ageDays, changes, noZone, goalPlayers: goalOf.size, byGoal: [...byGoal.entries()] };
  }, [data]);

  if (err) return <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{isIS ? "Ráðlagðar þyngdir: tókst ekki að sækja." : "Suggested weights: couldn't load."} ({err})</div>;
  if (!data || !read) return <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-400">{isIS ? "Hleð ráðlögðum þyngdum…" : "Loading suggested weights…"}</div>;

  const stale = read.ageDays != null && read.ageDays > STALE_DAYS;
  const verdict = !read.withKg.length
    ? (isIS ? "Engin ráðlögð þyngd enn — engin mæld sett með stangarhraða" : "No suggested weights yet — no sets with a measured bar speed")
    : stale
      ? (isIS ? `${read.players} leikmenn fá upphafsþyngd — mælingarnar eru gamlar` : `${read.players} players get a start weight — the measurements are old`)
      : (isIS ? `${read.players} leikmenn fá ráðlagða þyngd úr eigin stangarhraða` : `${read.players} players get a suggested weight from their own bar speed`);
  const facts: string[] = [];
  if (read.perLift.length) facts.push(read.perLift.map((x) => isIS
    ? `${x.name}: ${x.n} (eigin lína ${x.own} · síðasta sett með eigin halla ${x.slope} · með halla hópsins ${x.last})`
    : `${x.name}: ${x.n} (own load–speed line ${x.own} · last set with his own slope ${x.slope} · with the squad's slope ${x.last})`).join(" · ") + ".");
  if (read.latest) facts.push(isIS
    ? `Nýjasta mælda settið: ${read.latest}${stale ? " — talan færist sjálf þegar ný GymAware-sett koma inn." : "."}`
    : `Newest measured set: ${read.latest}${stale ? " — the weights move by themselves when new GymAware sets come in." : "."}`);
  if (read.changes.length) facts.push(isIS
    ? `Breyttist eftir síðasta mælda dag: ${read.changes.slice(0, 3).map(({ r, c, lift }) => `${r.name} (${lift}) ${c.prevKg}→${c.nowKg} kg`).join(", ")}${read.changes.length > 3 ? ` +${read.changes.length - 3}` : ""}.`
    : `Changed after the newest measured day: ${read.changes.slice(0, 3).map(({ r, c, lift }) => `${r.name} (${lift}) ${c.prevKg}→${c.nowKg} kg`).join(", ")}${read.changes.length > 3 ? ` +${read.changes.length - 3}` : ""}.`);
  if (read.goalPlayers) facts.push(isIS
    ? `${read.goalPlayers} ${read.goalPlayers === 1 ? "leikmaður fylgir" : "leikmenn fylgja"} hraðasvæði síns 8 vikna markmiðs (${read.byGoal.map(([g, n]) => `${QUALITY_LABEL[g].is} ${n}`).join(", ")}) — sama tala og á Today hjá þeim.`
    : `${read.goalPlayers} ${read.goalPlayers === 1 ? "player follows" : "players follow"} the speed zone of their 8-week goal (${read.byGoal.map(([g, n]) => `${QUALITY_LABEL[g].en} ${n}`).join(", ")}) — the same number as on their Today.`);
  for (const l of read.noZone) facts.push(isIS
    ? `${l.name}: ${l.players} leikmenn eiga mælingar, en dagsreglurnar gefa ekkert hraðasvæði — engin þyngd ráðlögð nema æfingin sjálf hafi svæði.`
    : `${l.name}: ${l.players} players have sets, but the day rules give it no speed zone — no weight is suggested unless the session item has one.`);
  if (data.unread?.length) facts.push(isIS
    ? `Mældar æfingar sem engin regla les enn (engin þyngd ráðlögð): ${data.unread.slice(0, 4).map((u) => `${u.name} (${u.sets} sett, ${u.players} leikm.)`).join(", ")}${data.unread.length > 4 ? ` +${data.unread.length - 4}` : ""}.`
    : `Measured exercises no rule reads yet (no weight suggested): ${data.unread.slice(0, 4).map((u) => `${u.name} (${u.sets} sets, ${u.players} players)`).join(", ")}${data.unread.length > 4 ? ` +${data.unread.length - 4}` : ""}.`);

  const shown = data.rows.filter((r) => r.byDay.length);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isIS ? "Ráðlögð þyngd úr stangarhraða (reglur)" : "Suggested weight from bar speed (rules)"}</div>
      <p className="font-display mt-0.5 text-[16px] font-bold leading-snug text-slate-900">{verdict}</p>
      <ul className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">{facts.map((f) => <li key={f}>{f}</li>)}</ul>

      {shown.length ? (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 text-[12px] font-medium text-[#2740e6]">
            {open ? (isIS ? "Fela nánar ▴" : "Hide details ▴") : (isIS ? "Sýna nánar ▾" : "Show details ▾")}
          </button>
          {open ? (
            <div className="mt-2 space-y-3">
              {data.lifts.map((l) => {
                const rows = shown.filter((r) => r.liftId === l.id);
                if (!rows.length) return null;
                const days = rows[0].byDay;
                return (
                  <div key={l.id}>
                    <div className="mb-1 text-[11px] font-semibold text-slate-700">{l.name}</div>
                    <div className="overflow-x-auto rounded-lg border border-slate-100">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            <th className="px-3 py-1.5 text-left">{isIS ? "Leikmaður" : "Player"}</th>
                            <th className="px-3 py-1.5 text-left">{isIS ? "Út frá" : "From"}</th>
                            <th className="px-3 py-1.5 text-left">{isIS ? "Síðast mælt" : "Last measured"}</th>
                            {days.map((d) => (
                              <th key={d.md} className="px-3 py-1.5 text-right">{d.md}<span className="block font-normal normal-case tracking-normal">{zt(d.zone)} m/s</span></th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {rows.map((r) => (
                            <tr key={`${r.liftId}:${r.playerId}`}>
                              <td className="px-3 py-1.5 font-medium text-slate-700">
                                {r.name}
                                {r.byDay.some((d) => d.goal) ? (
                                  <span className="ml-1.5 rounded-full bg-[#2740e6]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#2740e6]" title={isIS ? "8 vikna markmið — hraðasvæði markmiðsins" : "8-week goal — the goal's speed zone"}>
                                    {QUALITY_LABEL[r.byDay.find((d) => d.goal)!.goal!][isIS ? "is" : "en"]}
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-3 py-1.5 text-slate-500">
                                {r.model?.method === "own_line" ? (isIS ? `eigin lína (${r.model.loads} þyngdir)` : `own line (${r.model.loads} weights)`) : r.model?.method === "own_slope" ? (isIS ? "síðasta sett, eigin halli" : "last set, own slope") : r.model ? (isIS ? "síðasta sett, halli hópsins" : "last set, squad slope") : "–"}
                              </td>
                              <td className="px-3 py-1.5 tabular-nums text-slate-500">
                                {r.model ? `${r.model.anchor.loadKg} kg @ ${r.model.anchor.meanV.toFixed(2)} m/s · ${r.model.latestDate}` : "–"}
                              </td>
                              {days.map((h) => {
                                const d = r.byDay.find((x) => x.md === h.md);
                                return (
                                  <td key={h.md} className="px-3 py-1.5 text-right tabular-nums text-slate-800" title={d?.change ? (isIS ? d.change.reason.is : d.change.reason.en) : undefined}>
                                    {d?.suggestion ? `${d.suggestion.kg} kg` : "–"}
                                    {d?.suggestion?.capped ? <span className="ml-1 text-[10px] text-slate-400">{d.suggestion.capped === "high" ? (isIS ? "þak" : "cap") : (isIS ? "gólf" : "floor")}</span> : null}
                                    {d?.change ? <span className={`ml-1 text-[10px] font-semibold ${d.change.nowKg > d.change.prevKg ? "text-[#1c7a4a]" : "text-[#a83e28]"}`}>{d.change.nowKg > d.change.prevKg ? "↑" : "↓"}{Math.abs(d.change.nowKg - d.change.prevKg)}</span> : null}
                                    {d?.goal ? <span className="block text-[10px] font-medium text-[#2740e6]">{isIS ? "markmið" : "goal"} {zt(d.zone)}</span> : null}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}

      <p className="mt-2 text-[10.5px] leading-snug text-slate-400">
        {isIS
          ? "Þyngd lesin af eigin þyngdar- og hraðalínu leikmanns (3+ þyngdir, r² ≥ 0,5, 90 dagar), annars síðasta mælda setti fært eftir hraða á kg hjá hópnum. Miðjan á lokuðu svæði, 0,06 m/s inn fyrir opið; aldrei meira en 10% yfir þyngstu mældu þyngd (þak) né undir 80% af léttustu (gólf); 2,5 kg skref — reglur MicroPulse. Hraðinn á deginum ræður: meira en 0,06 m/s frá → breyta um 4–5%. Leikmaður á 8 vikna markmiðsplani fær hraðasvæði markmiðsins þá daga sem þunga lyfta markmiðsins er þessi lyfta (svæði þjálfarans, raðað eftir Mann 2015); dálkhausinn sýnir svæði dagsreglunnar. Á degi án hraðasvæðis gefur skrifað % af hámarki hraðamarkið, lesið úr jöfnu lyftunnar (trap bar: Gantois 2023; split squat: Liao 2023); án % sést aðeins síðasta þyngd."
          : "Weight read off the player's own load–speed line (3+ weights, r² ≥ 0.5, 90 days), else his last measured set moved by the squad's speed-per-kg. Middle of a closed zone, 0.06 m/s inside an open one; never more than 10% above his heaviest measured weight (cap) nor below 80% of his lightest (floor); 2.5 kg steps — MicroPulse's rules. The speed on the day decides: more than 0.06 m/s off → change 4–5%. A player on an 8-week goal plan gets his goal's zone on the days his goal's heavy lift is this lift (the coach's goal zones, ordered by Mann 2015); the column header shows the day rule's. On a day with no speed zone a written % of max gives the speed target, read off the lift's own equation (trap bar: Gantois 2023; split squat: Liao 2023); with no % only the last weight is shown."}
        <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-slate-500">{VBT_LOAD_CITATION}</span>
      </p>
    </section>
  );
}
