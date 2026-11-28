"use client";

/**
 * Coach view — Movement profile (Load Intelligence tab; coach asked 2026-11-28).
 *
 * "How was the day, and how is the week going?" on Catapult's Football Movement Profile: fast running in a line,
 * moderate-pace running in a line, sharp and moderate speed changes / turns — each vs the player's own match.
 * Layered read: (0) one sentence for the day → (1) four bars for the day + four week rows (× a match, with the team's
 * own usual as a comparison) + the day strip → (2) per-player tables, previous weeks and the method behind "Show details".
 * Shown, never judged (no study gives a target for these bands); never the readiness colour.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import ShowDetails from "@/components/common/ShowDetails";
import { useLang } from "@/lib/lang";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { FMP_BANDS, FMP_LABEL, FMP_TECH, type FmpBand } from "@/lib/micropulse/sessionEnough";
import type { MovementPage } from "@/lib/micropulse/fmpWeek";

type Bi = { en: string; is: string };

const fmtDur = (s: number | null) => (s == null ? "—" : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`);
const fmtX = (x: number | null) => (x == null ? "—" : `${x.toFixed(1)}×`);

export default function MovementProfilePage() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const locale = IS ? "is-IS" : "en-GB";
  const dayName = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "short" }) => {
    const s = new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const [date, setDateRaw] = React.useState<string | null>(null);
  const [page, setPage] = React.useState<MovementPage | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const setDate = (next: string | null) => {
    if (next === date) return;
    setLoading(true);
    setError(null);
    setDateRaw(next);
  };

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: sess } = await sb.auth.getSession();
        const token = sess?.session?.access_token;
        if (!token) { if (alive) { setError(IS ? "Ekki innskráður." : "Not signed in."); setLoading(false); } return; }
        const res = await fetch(`/api/coach/movement-profile${date ? `?date=${date}` : ""}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) { setError(json.error ?? (IS ? "Tókst ekki að sækja gögn." : "Could not load data.")); setLoading(false); return; }
        setPage(json.page as MovementPage);
        setLoading(false);
      } catch {
        if (alive) { setError(IS ? "Tókst ekki að sækja gögn." : "Could not load data."); setLoading(false); }
      }
    })();
    return () => { alive = false; };
  }, [date, IS]);

  const title = L({ en: "Movement profile", is: "Hreyfiprófíll" });
  const sub = L({ en: "Catapult Football Movement Profile · each player vs own match · shown, not judged", is: "Catapult Football Movement Profile · hver leikmaður miðað við eigin leik · sýnt, ekki metið" });

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{sub}</p>
      </div>
      {page?.date && (
        <div className="flex items-center gap-1 text-sm">
          <button type="button" disabled={!page.nav.prev} onClick={() => page.nav.prev && setDate(page.nav.prev)} className="rounded-md border border-slate-300 px-2 py-1 text-slate-700 disabled:opacity-40" aria-label={L({ en: "Previous day with data", is: "Fyrri dagur með gögnum" })}>←</button>
          <input type="date" value={page.date} max={page.nav.latest ?? undefined} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1 text-slate-800" />
          <button type="button" disabled={!page.nav.next} onClick={() => page.nav.next && setDate(page.nav.next)} className="rounded-md border border-slate-300 px-2 py-1 text-slate-700 disabled:opacity-40" aria-label={L({ en: "Next day with data", is: "Næsti dagur með gögnum" })}>→</button>
          {page.nav.latest && page.nav.latest !== page.date && (
            <button type="button" onClick={() => setDate(page.nav.latest)} className="ml-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--primary,#2740e6)] hover:underline">{L({ en: "Latest", is: "Nýjast" })}</button>
          )}
        </div>
      )}
    </div>
  );

  const wrap = (body: React.ReactNode) => <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4 sm:px-6">{header}{body}</div>;

  if (loading && !page) return wrap(<p className="text-sm text-slate-500">{L({ en: "Loading…", is: "Hleð…" })}</p>);
  if (error) return wrap(<p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>);
  if (!page || page.state === "not_available") {
    return wrap(<p className="text-sm text-slate-600">{L({ en: "The movement profile comes from Catapult Vector Pro (football). This team doesn't have it.", is: "Hreyfiprófíllinn kemur frá Catapult Vector Pro (fótbolta). Þetta lið er ekki með hann." })}</p>);
  }
  if (page.state === "no_data" || !page.day || !page.week || !page.date) {
    return wrap(<p className="text-sm text-slate-600">{L({ en: "No movement-profile readings in this week yet.", is: "Engar hreyfiprófílsmælingar í þessari viku enn." })}</p>);
  }

  const { day, week } = page;
  const d = page.date;
  const weekday = dayName(d, { weekday: "long" }).replace(/^./, (c) => (IS ? c.toLowerCase() : c));

  // (0) One sentence for the day: where it came closest to a match, and where it was furthest.
  const dayBands = (day.profile?.bands ?? []).filter((b) => b.pctOfMatch != null);
  const hi = dayBands.length ? dayBands.reduce((a, b) => (b.pctOfMatch! > a.pctOfMatch! ? b : a)) : null;
  const lo = dayBands.length ? dayBands.reduce((a, b) => (b.pctOfMatch! < a.pctOfMatch! ? b : a)) : null;
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const headline = day.isMatch
    ? L({ en: `${dayName(d)} was a match day.`, is: `${dayName(d)} var leikdagur.` })
    : hi && lo
      ? L({
        en: `${dayName(d)}: closest to a match in ${lower(FMP_LABEL[hi.key].en)} (${hi.pctOfMatch}%), furthest in ${lower(FMP_LABEL[lo.key].en)} (${lo.pctOfMatch}%).`,
        is: `${dayName(d)}: næst leik í ${lower(FMP_LABEL[hi.key].is)} (${hi.pctOfMatch}%), fjærst í ${lower(FMP_LABEL[lo.key].is)} (${lo.pctOfMatch}%).`,
      })
      : L({ en: `${dayName(d)}: fewer than 3 players with a full session, so no squad picture.`, is: `${dayName(d)}: færri en 3 leikmenn með fulla æfingu, svo engin mynd af hópnum.` });

  const weekCount = L({
    en: `${week.sessions} ${week.sessions === 1 ? "session" : "sessions"}${week.matches ? ` and ${week.matches} ${week.matches === 1 ? "match" : "matches"}` : ""}`,
    is: `${week.sessions} ${week.sessions === 1 ? "æfing" : "æfingar"}${week.matches ? ` og ${week.matches} ${week.matches === 1 ? "leikur" : "leikir"}` : ""}`,
  });
  const scale = Math.max(2, Math.ceil(Math.max(...week.bands.flatMap((b) => [b.soFarX ?? 0, b.usualWeekX ?? 0, b.usualByNowX ?? 0]))));
  const hasUsual = week.bands.some((b) => b.usualByNowX != null);

  const bandBars = (bands: Array<{ key: FmpBand; actualS: number | null; pctOfMatch: number | null }>, compact = false) => (
    <div className={compact ? "space-y-1" : "space-y-1.5"}>
      {bands.map((b) => (
        <div key={b.key} className={compact ? "h-1.5 rounded-full bg-slate-200/70" : "grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-2 text-xs"} title={compact ? `${L(FMP_LABEL[b.key])}: ${b.pctOfMatch ?? "—"}%` : undefined}>
          {compact ? (
            <div className="h-1.5 rounded-full bg-slate-400" style={{ width: `${b.pctOfMatch == null ? 0 : Math.min(100, b.pctOfMatch)}%` }} />
          ) : (
            <>
              <span className="truncate text-slate-700" title={FMP_TECH[b.key]}>{L(FMP_LABEL[b.key])}</span>
              <div className="relative h-2.5 rounded-full bg-slate-200/70">
                <div className="absolute inset-y-0 left-0 rounded-full bg-slate-400" style={{ width: `${b.pctOfMatch == null ? 0 : Math.min(100, b.pctOfMatch)}%` }} />
              </div>
              <span className="w-[9rem] text-right tabular-nums text-slate-600">
                {fmtDur(b.actualS)}{b.pctOfMatch != null && <> · {b.pctOfMatch}% <span className="text-slate-400">{L({ en: "of a match", is: "af leik" })}</span></>}
              </span>
            </>
          )}
        </div>
      ))}
    </div>
  );

  return wrap(
    <>
      {/* (0) The day in one sentence */}
      <p className="text-base font-semibold text-slate-900">{headline}</p>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* (1a) The day */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">{L({ en: "The day", is: "Dagurinn" })}</h3>
            {day.profile && <span className="text-[11px] text-slate-400">{L({ en: `median of ${day.profile.players} players`, is: `miðgildi ${day.profile.players} leikmanna` })}</span>}
          </div>
          {day.profile ? bandBars(day.profile.bands) : <p className="text-xs text-slate-500">{L({ en: "Not enough players with a full session that day.", is: "Of fáir leikmenn með fulla æfingu þann dag." })}</p>}
          <p className="mt-2 text-[10.5px] text-slate-400">{L({ en: "Minutes:seconds in the session · % of the player's own match. Full bar = as much as in a match. Shortened sessions are left out of the median.", is: "Mínútur:sekúndur á æfingu · % af eigin leik leikmanns. Full stika = jafn mikið og í leik. Styttar æfingar eru ekki í miðgildinu." })}</p>
        </section>

        {/* (1b) The week so far */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">{L({ en: "The week so far", is: "Vikan hingað til" })}</h3>
            <span className="text-[11px] text-slate-400">{dayName(page.weekStart!, { weekday: "short", day: "numeric" })} – {dayName(d, { weekday: "short", day: "numeric", month: "short" })} · {weekCount}</span>
          </div>
          <div className="space-y-2">
            {week.bands.map((b) => (
              <div key={b.key} className="grid grid-cols-[minmax(0,11rem)_1fr] items-center gap-2 text-xs">
                <span className="truncate text-slate-700" title={FMP_TECH[b.key]}>{L(FMP_LABEL[b.key])}</span>
                <div>
                  <div className="relative h-2.5 rounded-full bg-slate-200/70">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-slate-500" style={{ width: `${Math.min(100, ((b.soFarX ?? 0) / scale) * 100)}%` }} />
                    {b.usualByNowX != null && <div className="absolute -inset-y-0.5 w-0.5 rounded bg-slate-800" style={{ left: `${Math.min(100, (b.usualByNowX / scale) * 100)}%` }} title={L({ en: `Usual by ${weekday}`, is: "Venjulega fram að þessum vikudegi" })} />}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 tabular-nums text-slate-600">
                    <span><b className="text-slate-800">{fmtX(b.soFarX)}</b> {L({ en: "a match", is: "leikur" })}</span>
                    {b.usualByNowX != null && <span className="text-slate-500">{L({ en: `usual by ${weekday}`, is: "venjulega fram að þessum degi" })} {fmtX(b.usualByNowX)}</span>}
                    {b.usualWeekX != null && <span className="text-slate-400">{L({ en: "usual full week", is: "venjuleg heil vika" })} {fmtX(b.usualWeekX)}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10.5px] text-slate-400">
            {L({ en: `× a match = each player's total this week (sessions and matches) ÷ the player's own match, median of ${week.players} players. Bar scale 0–${scale}×.`, is: `× leikur = samtala hvers leikmanns í vikunni (æfingar og leikir) ÷ eigin leikur, miðgildi ${week.players} leikmanna. Kvarði 0–${scale}×.` })}
            {hasUsual
              ? L({ en: ` Black tick = the team's usual by ${weekday} (median of the last ${week.prior.length} weeks): a comparison, not a target.`, is: ` Svart strik = það sem liðið gerir venjulega fram að þessum vikudegi (miðgildi síðustu ${week.prior.length} vikna): samanburður, ekki markmið.` })
              : L({ en: " Fewer than 2 previous weeks with data, so no usual-week comparison yet.", is: " Færri en 2 fyrri vikur með gögnum, svo enginn samanburður við venjulega viku enn." })}
          </p>
        </section>
      </div>

      {/* (1c) Day strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-800">{L({ en: "Day by day", is: "Dag fyrir dag" })}</h3>
        <div className="overflow-x-auto">
          <div className="grid min-w-[42rem] grid-cols-7 gap-2">
            {week.days.map((wd) => (
              <button
                type="button"
                key={wd.date}
                disabled={wd.after || !wd.players}
                onClick={() => setDate(wd.date)}
                className={`rounded-lg border p-2 text-left text-[11px] ${wd.date === d ? "border-[var(--primary,#2740e6)] ring-1 ring-[var(--primary,#2740e6)]" : "border-slate-200"} ${wd.after ? "opacity-40" : ""} disabled:cursor-default`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-medium capitalize text-slate-800">{dayName(wd.date, { weekday: "short", day: "numeric" })}</span>
                  {wd.isMatch && <span className="rounded bg-slate-800 px-1 text-[9px] font-semibold uppercase text-white">{L({ en: "Match", is: "Leikur" })}</span>}
                </div>
                <div className="mt-1.5">
                  {wd.profile ? bandBars(wd.profile.bands, true) : <span className="text-slate-400">{wd.after ? "" : wd.players ? L({ en: "too few", is: "of fáir" }) : L({ en: "no session", is: "engin æfing" })}</span>}
                </div>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[10.5px] text-slate-400">{L({ en: `Bars top to bottom: ${FMP_BANDS.map((b) => lower(FMP_LABEL[b].en)).join(", ")} (% of a match). Tap a day to open it.`, is: `Stikur ofan frá: ${FMP_BANDS.map((b) => lower(FMP_LABEL[b].is)).join(", ")} (% af leik). Smelltu á dag til að opna hann.` })}</p>
      </section>

      {/* (2) Behind the numbers */}
      <ShowDetails label={{ EN: "Show details — per player, previous weeks, how it's calculated", IS: "Sýna nánar — hver leikmaður, fyrri vikur, útreikningur" }}>
        <div className="space-y-5">
          <div className="overflow-x-auto">
            <div className="mb-1 text-xs font-semibold text-slate-700">{L({ en: `The day per player — ${dayName(d)}`, is: `Dagurinn á leikmann — ${dayName(d)}` })}</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-2 py-1 text-left">{L({ en: "Player", is: "Leikmaður" })}</th>
                  {FMP_BANDS.map((b) => <th key={b} className="px-2 py-1 text-right" title={FMP_TECH[b]}>{L(FMP_LABEL[b])}</th>)}
                </tr>
              </thead>
              <tbody>
                {day.players.map((p) => (
                  <tr key={p.playerId} className={`border-t border-slate-100 ${p.partial ? "opacity-60" : ""}`}>
                    <td className="whitespace-nowrap px-2 py-1 font-medium text-slate-800">{p.name}{p.refSource === "team" && <span className="ml-1 text-[10px] font-normal text-slate-400">{L({ en: "(team match)", is: "(leikur liðs)" })}</span>}</td>
                    {FMP_BANDS.map((b) => {
                      const c = p.bands.find((x) => x.key === b);
                      return <td key={b} className="whitespace-nowrap px-2 py-1 text-right tabular-nums text-slate-700">{fmtDur(c?.actualS ?? null)}<span className="text-[10px] text-slate-400"> · {c?.pctOfMatch == null ? "—" : `${c.pctOfMatch}%`}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-slate-400">{L({ en: "Each cell: time (min:sec) · % of the player's own match. Faded rows: shortened session (under 60% of the squad's usual length). \"Team match\": fewer than 3 own near-full matches, so the team's is used.", is: "Hver reitur: tími (mín:sek) · % af eigin leik leikmanns. Daufar raðir: stytt æfing (undir 60% af venjulegri lengd hópsins). „Leikur liðs“: færri en 3 eigin næstum-heilir leikir, svo leikur liðsins er notaður." })}</p>
          </div>

          <div className="overflow-x-auto">
            <div className="mb-1 text-xs font-semibold text-slate-700">{L({ en: "The week so far per player (× a match)", is: "Vikan hingað til á leikmann (× leikur)" })}</div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-2 py-1 text-left">{L({ en: "Player", is: "Leikmaður" })}</th>
                  <th className="px-2 py-1 text-right">{L({ en: "Sessions", is: "Æfingar" })}</th>
                  <th className="px-2 py-1 text-right">{L({ en: "Matches", is: "Leikir" })}</th>
                  {FMP_BANDS.map((b) => <th key={b} className="px-2 py-1 text-right" title={FMP_TECH[b]}>{L(FMP_LABEL[b])}</th>)}
                </tr>
              </thead>
              <tbody>
                {week.perPlayer.map((p) => (
                  <tr key={p.playerId} className="border-t border-slate-100">
                    <td className="whitespace-nowrap px-2 py-1 font-medium text-slate-800">{p.name}</td>
                    <td className="px-2 py-1 text-right tabular-nums text-slate-600">{p.sessions}</td>
                    <td className="px-2 py-1 text-right tabular-nums text-slate-600">{p.matches}</td>
                    {FMP_BANDS.map((b) => <td key={b} className="px-2 py-1 text-right tabular-nums text-slate-700">{fmtX(p.x[b])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {week.prior.length > 0 && (
            <div className="overflow-x-auto">
              <div className="mb-1 text-xs font-semibold text-slate-700">{L({ en: "Previous weeks (squad median, × a match)", is: "Fyrri vikur (miðgildi hóps, × leikur)" })}</div>
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2 py-1 text-left">{L({ en: "Week of", is: "Vika frá" })}</th>
                    <th className="px-2 py-1 text-right">{L({ en: "Sessions", is: "Æfingar" })}</th>
                    <th className="px-2 py-1 text-right">{L({ en: "Matches", is: "Leikir" })}</th>
                    {FMP_BANDS.map((b) => <th key={b} className="px-2 py-1 text-right" title={FMP_TECH[b]}>{L(FMP_LABEL[b])}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {week.prior.map((w) => (
                    <tr key={w.weekStart} className="border-t border-slate-100">
                      <td className="whitespace-nowrap px-2 py-1 text-slate-800">{dayName(w.weekStart, { day: "numeric", month: "short" })}</td>
                      <td className="px-2 py-1 text-right tabular-nums text-slate-600">{w.sessions}</td>
                      <td className="px-2 py-1 text-right tabular-nums text-slate-600">{w.matches}</td>
                      {FMP_BANDS.map((b) => (
                        <td key={b} className="whitespace-nowrap px-2 py-1 text-right tabular-nums text-slate-700">
                          {fmtX(w.weekX[b])}<span className="text-[10px] text-slate-400"> · {L({ en: "by", is: "á" })} {dayName(d, { weekday: "short" })} {fmtX(w.byNowX[b])}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[10px] text-slate-400">{L({ en: "Each cell: the full week · up to the same weekday. A week with two matches will read higher; check the match column before comparing.", is: "Hver reitur: heil vika · fram að sama vikudegi. Vika með tvo leiki verður hærri; skoðaðu leikjadálkinn áður en þú berð saman." })}</p>
            </div>
          )}

          <div className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-600">
            <div className="text-xs font-semibold text-slate-700">{L({ en: "How it's calculated", is: "Hvernig þetta er reiknað" })}</div>
            <p>{L({
              en: "Catapult's Football Movement Profile splits a session into the seconds the movement sensor classed as fast running in a line (Running High), moderate-pace running in a line (Running Medium), sharp speed changes and turns (Dynamic High) and moderate ones (Dynamic Medium). It works indoors too.",
              is: "Football Movement Profile frá Catapult skiptir æfingu í sekúndurnar sem hreyfiskynjarinn flokkaði sem hratt hlaup í beinni línu (Running High), miðlungshratt hlaup í beinni línu (Running Medium), snarpar hraðabreytingar og stefnubreytingar (Dynamic High) og miðlungs (Dynamic Medium). Mælist líka innanhúss.",
            })}</p>
            <p>{L({
              en: "Each player's match = the median of the player's own near-full matches (≥80 min, last ~11 weeks), the team's when there are fewer than 3 — the same matches the \"Did we do enough?\" card uses. The day: each player's time ÷ own match; the squad number is the median of players with a full session. The week: each player's total from Monday to the chosen day, sessions and matches together, ÷ own match.",
              is: "Leikur hvers leikmanns = miðgildi eigin næstum-heilu leikja leikmanns (≥80 mín, síðustu ~11 vikur), liðsins ef þeir eru færri en 3 — sömu leikir og spjaldið „Gerðum við nóg?“ notar. Dagurinn: tími hvers leikmanns ÷ eigin leikur; tala hópsins er miðgildi leikmanna með fulla æfingu. Vikan: samtala hvers leikmanns frá mánudegi til valins dags, æfingar og leikir saman, ÷ eigin leikur.",
            })}</p>
            <p>{L({
              en: "Shown, never judged: no study gives a share of a match per day or per week for these bands, so there is no target and no colour. The team's previous weeks are what the team usually does, not what it should do. It never changes the readiness colour.",
              is: "Sýnt, aldrei metið: engin rannsókn gefur hlutfall af leik á dag eða viku fyrir þessi bönd, svo það er hvorki markmið né litur. Fyrri vikur liðsins eru það sem liðið gerir venjulega, ekki það sem það á að gera. Breytir aldrei readiness-litnum.",
            })}</p>
            <p className="text-[10.5px] text-slate-400">{L({ en: "Source", is: "Heimild" })}: {page.citations.join("; ")}</p>
          </div>
        </div>
      </ShowDetails>
    </>,
  );
}
