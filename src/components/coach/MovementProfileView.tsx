"use client";

/**
 * Movement Profile — the page's look (Load Intelligence tab), in the Meso tabs' design (MESO_CARD, MesoHeadline,
 * Archivo numbers, cobalt). Presentation only: every number comes from the fmpWeek engine and every sentence from
 * fmpWeek/text, the same ones the PDF prints.
 *
 * Layered read: (0) the day in one sentence → (1) the day's four bands as big rows, each with a tick for what the team
 * usually does on this MD-day; the week so far; the day strip; the by-match-day table with the related research beside
 * it → (2) per-player tables, previous weeks and the method behind "Show details".
 * Shown, never judged: each band has its own colour only to tell the bands apart (BAND_COLOR: running in a line = cobalt,
 * speed changes and turns = cyan; dark = high, light = moderate). No green/amber/red, so no colour reads as good or bad;
 * the ticks are a comparison, not a target.
 */

import * as React from "react";
import ShowDetails from "@/components/common/ShowDetails";
import { MESO_CARD, MesoHeadline } from "@/components/coach/meso/MesoPrimitives";
import { ARCHIVO, VariableGroupHeader } from "@/components/coach/meso/VariableTrack";
import { FMP_BANDS, FMP_LABEL, FMP_TECH, type FmpBand } from "@/lib/micropulse/sessionEnough";
import type { MovementPage } from "@/lib/micropulse/fmpWeek";
import { dayHeadline, dayLabel, mdName, mdResearchParts, weekCountText, type MpLang } from "@/lib/micropulse/fmpWeek/text";

type Bi = { en: string; is: string };

export const MP_TITLE = "Movement Profile";
const INK = "#14181c";
/** One colour per band, only to tell them apart — never a judgement (no traffic-light green/amber/red, and not the
 *  purple kept for return-to-training). Pairs by movement: running in a line = cobalt, speed changes and turns =
 *  cyan; dark = high, light = moderate. */
const BAND_COLOR: Record<FmpBand, string> = {
  runHigh: "#2740e6",
  runMed: "#8693ec",
  dynHigh: "#0e7490",
  dynMed: "#5fb0c4",
};
/** The empty part of every bar — neutral, so it doesn't tint toward one band. */
const TRACK = "#ecebe6";
/** A small colour key next to a band's name. */
function Swatch({ k }: { k: FmpBand }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full align-middle" style={{ background: BAND_COLOR[k] }} aria-hidden="true" />;
}
const fmtDur = (s: number | null) => (s == null ? "—" : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`);
const fmtX = (x: number | null) => (x == null ? "—" : `${x.toFixed(1)}×`);
const TABLE_HEAD = "border-b border-[#ebe9e3] text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500";

/** The title row: the page name and the day controls (date, latest, PDF). Also used by the loading / empty states. */
export function MovementProfileHeader({ lang, page, onPickDate, onPdf, pdfBusy }: {
  lang: MpLang;
  page: MovementPage | null;
  onPickDate: (d: string) => void;
  onPdf?: () => void;
  pdfBusy?: boolean;
}) {
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const btn = "h-9 rounded-lg border border-[#d6d3cc] bg-white px-2.5 text-[14px] text-slate-700 hover:bg-[#f7f6f3] disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[22px] font-bold leading-tight tracking-[-0.01em] text-[#14181c]" style={ARCHIVO}>{MP_TITLE}</h2>
        <p className="mt-0.5 text-[12px] text-slate-600">{L({ en: "Catapult Football Movement Profile · each player vs own match · shown, not judged", is: "Catapult Football Movement Profile · hver leikmaður miðað við eigin leik · sýnt, ekki metið" })}</p>
      </div>
      {page?.date && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={!page.nav.prev} onClick={() => page.nav.prev && onPickDate(page.nav.prev)} className={btn} aria-label={L({ en: "Previous day with data", is: "Fyrri dagur með gögnum" })}>←</button>
          <input type="date" value={page.date} max={page.nav.latest ?? undefined} onChange={(e) => e.target.value && onPickDate(e.target.value)} className="h-9 rounded-lg border border-[#d6d3cc] bg-white px-2.5 text-[14px] tabular-nums text-slate-800" />
          <button type="button" disabled={!page.nav.next} onClick={() => page.nav.next && onPickDate(page.nav.next)} className={btn} aria-label={L({ en: "Next day with data", is: "Næsti dagur með gögnum" })}>→</button>
          {page.nav.latest && page.nav.latest !== page.date && (
            <button type="button" onClick={() => onPickDate(page.nav.latest!)} className="h-9 rounded-lg px-2 text-[13px] font-semibold text-[#2740e6] hover:underline">{L({ en: "Latest", is: "Nýjast" })}</button>
          )}
          {page.state === "ok" && onPdf && (
            <button type="button" onClick={onPdf} disabled={pdfBusy} className="h-9 rounded-lg bg-[#2740e6] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1f35c4] disabled:opacity-50">
              {pdfBusy ? "…" : L({ en: "Download PDF", is: "Sækja PDF" })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** One band: name, a wide bar in the band's colour with an optional "usual" tick, and the big number. */
function BandRow({ k, label, tech, fill, scaleMax, value, sub, tick, tickLabel }: {
  k: FmpBand; label: string; tech: string; fill: number | null; scaleMax: number; value: string; sub: string;
  tick: number | null; tickLabel: string | null;
}) {
  const pos = (v: number) => `${Math.max(0, Math.min(100, (v / scaleMax) * 100))}%`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3 md:grid-cols-[minmax(160px,220px)_minmax(0,1fr)_130px] md:gap-5">
      <span className="flex min-w-0 items-center gap-2 text-[14px] font-medium text-[#14181c]" title={tech}><Swatch k={k} />{label}</span>
      <div className="order-3 col-span-2 md:order-none md:col-span-1">
        <div className="relative h-3.5 rounded-full" style={{ background: TRACK }}>
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: fill == null ? 0 : pos(fill), background: BAND_COLOR[k] }} />
          {tick != null && <div className="absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded" style={{ left: pos(tick), background: INK }} aria-hidden="true" />}
        </div>
        {tickLabel && <div className="mt-1 text-[11.5px] tabular-nums text-slate-600">▏{tickLabel}</div>}
      </div>
      <div className="flex flex-col items-end">
        <span className="text-[22px] font-bold leading-none tabular-nums text-[#14181c]" style={ARCHIVO}>{value}</span>
        <span className="mt-1 text-[11.5px] tabular-nums text-slate-600">{sub}</span>
      </div>
    </div>
  );
}

export default function MovementProfileView({ page, lang, onPickDate }: {
  page: MovementPage;
  lang: MpLang;
  onPickDate: (d: string) => void;
}) {
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const day = page.day!, week = page.week!, d = page.date!;
  const name = (iso: string, opts?: Intl.DateTimeFormatOptions) => dayLabel(iso, lang, opts);
  const band = (k: FmpBand) => L(FMP_LABEL[k]);
  const weekday = name(d, { weekday: "long" }).replace(/^./, (c) => (IS ? c.toLowerCase() : c));

  const mdT = page.md ?? null;
  const selMd = mdT?.selectedMd ?? null;
  const usualRow = selMd != null ? mdT?.rows.find((r) => r.md === selMd) ?? null : null;
  const usualMd = (k: FmpBand) => usualRow?.pct[k] ?? null;

  // Day bars: 0–100% of a match, wider when a value or a tick passes a match.
  const dayVals = [...(day.profile?.bands.map((b) => b.pctOfMatch ?? 0) ?? []), ...FMP_BANDS.map((k) => usualMd(k) ?? 0)];
  const dayScale = Math.max(100, Math.ceil(Math.max(0, ...dayVals) / 25) * 25);
  const weekScale = Math.max(2, Math.ceil(Math.max(0, ...week.bands.flatMap((b) => [b.soFarX ?? 0, b.usualWeekX ?? 0, b.usualByNowX ?? 0]))));
  const hasUsualWeek = week.bands.some((b) => b.usualByNowX != null);
  const hasUsualMd = !!usualRow && FMP_BANDS.some((k) => usualMd(k) != null);

  const eyebrow = [MP_TITLE.toUpperCase(), day.isMatch ? L({ en: "MATCH DAY", is: "LEIKDAGUR" }) : selMd != null ? mdName(selMd) : null, L({ en: "SHOWN, NOT JUDGED", is: "SÝNT, EKKI METIÐ" })].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-4">
      {/* (0) The day in one sentence + (1a) the day's four bands */}
      <section className={MESO_CARD}>
        <div className="flex flex-col gap-3 px-5 pb-2 pt-5 sm:px-7">
          <MesoHeadline eyebrow={eyebrow} title={dayHeadline(page, lang)}>
            <p className="text-[13px] text-slate-600">
              {day.profile
                ? L({ en: `Median of ${day.profile.players} players with a full session · % of each player's own match.`, is: `Miðgildi ${day.profile.players} leikmanna með fulla æfingu · % af eigin leik hvers leikmanns.` })
                : L({ en: "Fewer than 3 players with a full session that day.", is: "Færri en 3 leikmenn með fulla æfingu þann dag." })}
            </p>
          </MesoHeadline>
        </div>
        {day.profile && (
          <div className="divide-y divide-[#f0eee8] px-5 pb-3 sm:px-7">
            {day.profile.bands.map((b) => {
              const u = usualMd(b.key);
              return (
                <BandRow
                  key={b.key}
                  k={b.key}
                  label={band(b.key)}
                  tech={FMP_TECH[b.key]}
                  fill={b.pctOfMatch}
                  scaleMax={dayScale}
                  value={b.pctOfMatch == null ? "—" : `${b.pctOfMatch}%`}
                  sub={L({ en: `${fmtDur(b.actualS)} in the session`, is: `${fmtDur(b.actualS)} á æfingu` })}
                  tick={u}
                  tickLabel={u != null && selMd != null ? L({ en: `usual on ${mdName(selMd)}: ${u}%`, is: `venjulega á ${mdName(selMd)}: ${u}%` }) : null}
                />
              );
            })}
          </div>
        )}
        <p className="border-t border-[#ebe9e3] bg-[#f7f6f3] px-5 py-2.5 text-[12px] text-slate-600 sm:px-7">
          {hasUsualMd && selMd != null
            ? L({ en: `Full bar = ${dayScale}% of a match. Black tick = what the team usually does on ${mdName(selMd)}: a comparison, not a target.`, is: `Full stika = ${dayScale}% af leik. Svart strik = það sem liðið gerir venjulega á ${mdName(selMd)}: samanburður, ekki markmið.` })
            : L({ en: `Full bar = ${dayScale}% of a match. No usual-MD tick: ${day.isMatch ? "a match day" : "this day has no lead-in MD or too few days to compare"}.`, is: `Full stika = ${dayScale}% af leik. Ekkert MD-strik: ${day.isMatch ? "leikdagur" : "dagurinn hefur ekkert MD fyrir leik eða of fáa daga til samanburðar"}.` })}
        </p>
      </section>

      {/* (1b) The week so far */}
      <section className={MESO_CARD}>
        <div className="px-5 pt-5 sm:px-7">
          <VariableGroupHeader
            title={L({ en: "The week so far", is: "Vikan hingað til" })}
            sub={`${name(page.weekStart!, { weekday: "short", day: "numeric" })} – ${name(d, { weekday: "short", day: "numeric", month: "short" })} · ${weekCountText(week.sessions, week.matches, lang)}`}
          />
        </div>
        <div className="divide-y divide-[#f0eee8] px-5 pb-3 sm:px-7">
          {week.bands.map((b) => (
            <BandRow
              key={b.key}
              k={b.key}
              label={band(b.key)}
              tech={FMP_TECH[b.key]}
              fill={b.soFarX}
              scaleMax={weekScale}
              value={fmtX(b.soFarX)}
              sub={b.usualWeekX != null ? L({ en: `usual full week ${fmtX(b.usualWeekX)}`, is: `venjuleg heil vika ${fmtX(b.usualWeekX)}` }) : L({ en: "a match", is: "leikur" })}
              tick={b.usualByNowX}
              tickLabel={b.usualByNowX != null ? L({ en: `usual by ${weekday}: ${fmtX(b.usualByNowX)}`, is: `venjulega fram að þessum degi: ${fmtX(b.usualByNowX)}` }) : null}
            />
          ))}
        </div>
        <p className="border-t border-[#ebe9e3] bg-[#f7f6f3] px-5 py-2.5 text-[12px] text-slate-600 sm:px-7">
          {L({ en: `× a match = each player's total from Monday (sessions and matches) ÷ own match, median of ${week.players} players. Full bar = ${weekScale}×.`, is: `× leikur = samtala hvers leikmanns frá mánudegi (æfingar og leikir) ÷ eigin leikur, miðgildi ${week.players} leikmanna. Full stika = ${weekScale}×.` })}
          {hasUsualWeek
            ? L({ en: ` Black tick = the team's usual by ${weekday} (last ${week.prior.length} weeks).`, is: ` Svart strik = það sem liðið gerir venjulega fram að þessum degi (síðustu ${week.prior.length} vikur).` })
            : L({ en: " Fewer than 2 previous weeks with data, so no usual week yet.", is: " Færri en 2 fyrri vikur með gögnum, svo engin venjuleg vika enn." })}
        </p>
      </section>

      {/* (1c) Day by day */}
      <section className={MESO_CARD}>
        <div className="px-5 pt-5 sm:px-7">
          <VariableGroupHeader title={L({ en: "Day by day", is: "Dag fyrir dag" })} sub={L({ en: "% of a match · tap a day to open it", is: "% af leik · smelltu á dag til að opna hann" })} />
        </div>
        <div className="overflow-x-auto px-5 pb-5 pt-3 sm:px-7">
          <div className="grid min-w-[46rem] grid-cols-7 gap-2">
            {week.days.map((wd) => {
              const on = wd.date === d;
              const tag = wd.isMatch ? L({ en: "Match", is: "Leikur" }) : wd.md != null ? mdName(wd.md) : null;
              return (
                <button
                  type="button"
                  key={wd.date}
                  disabled={wd.after || !wd.players}
                  onClick={() => onPickDate(wd.date)}
                  className={`flex flex-col gap-2 rounded-xl border bg-white p-2.5 text-left transition ${on ? "border-[#2740e6] ring-1 ring-[#2740e6]" : "border-[#e3e0d8] hover:border-[#aeb9f4]"} ${wd.after ? "opacity-40" : ""} disabled:cursor-default`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold capitalize text-[#14181c]">{name(wd.date, { weekday: "short", day: "numeric" })}</span>
                    {tag && <span className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${wd.isMatch ? "bg-[#14181c] text-white" : "bg-[#eef0fd] text-[#1b2da8]"}`}>{tag}</span>}
                  </div>
                  {wd.profile ? (
                    <div className="flex flex-col gap-1.5">
                      {wd.profile.bands.map((b) => (
                        <div key={b.key} className="h-2 rounded-full" style={{ background: TRACK }} title={`${band(b.key)}: ${b.pctOfMatch ?? "—"}%`}>
                          <div className="h-2 rounded-full" style={{ width: `${b.pctOfMatch == null ? 0 : Math.min(100, b.pctOfMatch)}%`, background: BAND_COLOR[b.key] }} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">{wd.after ? "" : wd.players ? L({ en: "too few", is: "of fáir" }) : L({ en: "no session", is: "engin æfing" })}</span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11.5px] text-slate-600">{L({ en: `Bars top to bottom: ${FMP_BANDS.map((b) => FMP_LABEL[b].en.toLowerCase()).join(", ")}.`, is: `Stikur ofan frá: ${FMP_BANDS.map((b) => FMP_LABEL[b].is.toLowerCase()).join(", ")}.` })}</p>
        </div>
      </section>

      {/* (1d) By match day — the team's usual per lead-in day, the related research beside it */}
      {mdT && mdT.rows.some((r) => r.days > 0) && (
        <section className={MESO_CARD}>
          <div className="px-5 pt-5 sm:px-7">
            <VariableGroupHeader
              title={L({ en: "By match day", is: "Eftir leikdegi" })}
              sub={L({ en: `what the team usually does · ${name(mdT.from, { day: "numeric", month: "short" })} – ${name(mdT.to, { day: "numeric", month: "short" })} · % of own match`, is: `það sem liðið gerir venjulega · ${name(mdT.from, { day: "numeric", month: "short" })} – ${name(mdT.to, { day: "numeric", month: "short" })} · % af eigin leik` })}
            />
          </div>
          <div className="overflow-x-auto px-5 pt-2 sm:px-7">
            <table className="w-full min-w-[40rem] text-[13px]">
              <thead>
                <tr className={TABLE_HEAD}>
                  <th className="py-2 pr-2 text-left">MD</th>
                  {FMP_BANDS.map((b) => <th key={b} className="px-2 py-2 text-right" title={FMP_TECH[b]}><span className="inline-flex items-center justify-end gap-1.5"><Swatch k={b} />{band(b)}</span></th>)}
                  <th className="py-2 pl-2 text-right">{L({ en: "Days", is: "Dagar" })}</th>
                </tr>
              </thead>
              <tbody>
                {mdT.rows.map((r) => {
                  const sel = r.md === selMd;
                  return (
                    <tr key={r.md} className={`border-b border-[#f0eee8] ${sel ? "bg-[#eef0fd]" : ""}`}>
                      <td className="whitespace-nowrap py-2 pl-2 pr-2 font-semibold text-[#14181c]" style={ARCHIVO}>
                        {mdName(r.md)}
                        {sel && <span className="ml-1.5 rounded bg-[#2740e6] px-1.5 py-0.5 text-[10px] font-semibold text-white">{L({ en: "this day", is: "þessi dagur" })}</span>}
                      </td>
                      {FMP_BANDS.map((b) => {
                        const today = sel ? day.profile?.bands.find((x) => x.key === b)?.pctOfMatch ?? null : null;
                        return (
                          <td key={b} className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-[#14181c]">
                            <span className="text-[15px] font-semibold" style={ARCHIVO}>{r.pct[b] == null ? "—" : `${r.pct[b]}%`}</span>
                            {today != null && <div className="text-[11px] font-semibold text-[#2740e6]">{L({ en: "this day", is: "þessi dagur" })} {today}%</div>}
                          </td>
                        );
                      })}
                      <td className="py-2 pl-2 pr-2 text-right tabular-nums text-slate-600">{r.days}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-5 pt-2 text-[12px] text-slate-600 sm:px-7">{L({ en: "Median of every full session on that MD-day. \"—\" = fewer than 3 days. A comparison, not a target.", is: "Miðgildi allra fullra æfinga á þeim MD-degi. „—“ = færri en 3 dagar. Samanburður, ekki markmið." })}</p>

          {mdT.rows.some((r) => r.research) && (
            <div className="mt-4 border-t border-[#ebe9e3] bg-[#f7f6f3] px-5 pb-5 pt-4 sm:px-7">
              <p className="text-[12.5px] text-slate-700">
                <b className="font-semibold text-[#14181c]">{L({ en: "Research on related GPS measures.", is: "Rannsóknir á skyldum GPS-mælingum." })}</b>{" "}
                {L({ en: "A different measure from the bands (counts and metres, not seconds in a movement class), so the numbers don't carry over. The verdict on accelerations and braking is on the \"Did we do enough?\" card.", is: "Önnur mæling en böndin (fjöldi og metrar, ekki sekúndur í hreyfiflokki), svo tölurnar flytjast ekki beint yfir. Dómurinn um hraðanir og hemlanir er á spjaldinu „Gerðum við nóg?“." })}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {mdT.rows.filter((r) => r.research).map((r) => {
                  const rp = mdResearchParts(r.research!, lang);
                  return (
                    <div key={r.md} className={`flex flex-col gap-2 rounded-xl border bg-white p-3.5 ${r.md === selMd ? "border-[#2740e6]" : "border-[#e3e0d8]"}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[15px] font-bold text-[#14181c]" style={ARCHIVO}>{mdName(r.md)}</span>
                        <span className="text-[12px] text-slate-600">{rp.dayType}</span>
                      </div>
                      {rp.lines.map((ln) => (
                        <div key={ln.label} className="flex flex-col">
                          <span className="text-[12px] text-slate-600">{ln.label}</span>
                          <span className="tabular-nums text-[#14181c]">
                            <b className="text-[18px] font-bold" style={ARCHIVO}>{ln.pct}%</b>
                            <span className="ml-1.5 text-[12px] text-slate-600">{ln.range} · {ln.tag}</span>
                          </span>
                        </div>
                      ))}
                      {rp.source && <span className="text-[11px] text-slate-500">{rp.source}</span>}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[11.5px] text-slate-600">{L({ en: "MD-2, MD-5 and MD-6 carry no session in the calendar's one-game week, so there is no day type to read a reference from.", is: "MD-2, MD-5 og MD-6 bera enga æfingu í viku með einum leik í dagatalinu, svo engin dagsgerð er til að sækja viðmið fyrir." })}</p>
            </div>
          )}
        </section>
      )}

      {/* (2) Behind the numbers */}
      <ShowDetails className="!mt-0 !rounded-2xl !border-[#e3e0d8]" label={{ EN: "Show details: per player, previous weeks, how it's calculated", IS: "Sýna nánar: hver leikmaður, fyrri vikur, útreikningur" }}>
        <div className="space-y-6">
          <div className="overflow-x-auto">
            <VariableGroupHeader title={L({ en: "The day per player", is: "Dagurinn á leikmann" })} sub={name(d)} />
            <table className="mt-1 w-full text-[12.5px]">
              <thead>
                <tr className={TABLE_HEAD}>
                  <th className="py-2 pr-2 text-left">{L({ en: "Player", is: "Leikmaður" })}</th>
                  {FMP_BANDS.map((b) => <th key={b} className="px-2 py-2 text-right" title={FMP_TECH[b]}><span className="inline-flex items-center justify-end gap-1.5"><Swatch k={b} />{band(b)}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {day.players.map((p) => (
                  <tr key={p.playerId} className={`border-b border-[#f0eee8] ${p.partial ? "opacity-60" : ""}`}>
                    <td className="whitespace-nowrap py-1.5 pr-2 font-medium text-[#14181c]">{p.name}{p.refSource === "team" && <span className="ml-1 text-[11px] font-normal text-slate-500">{L({ en: "(team match)", is: "(leikur liðs)" })}</span>}</td>
                    {FMP_BANDS.map((b) => {
                      const c = p.bands.find((x) => x.key === b);
                      return <td key={b} className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums text-slate-700">{fmtDur(c?.actualS ?? null)}<span className="text-[11px] text-slate-500"> · {c?.pctOfMatch == null ? "—" : `${c.pctOfMatch}%`}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11.5px] text-slate-600">{L({ en: "Each cell: time (min:sec) · % of the player's own match. Faded rows: shortened session (under 60% of the squad's usual length), not in the median. \"Team match\": fewer than 3 own near-full matches, so the team's is used.", is: "Hver reitur: tími (mín:sek) · % af eigin leik leikmanns. Daufar raðir: stytt æfing (undir 60% af venjulegri lengd hópsins), ekki í miðgildinu. „Leikur liðs“: færri en 3 eigin næstum-heilir leikir, svo leikur liðsins er notaður." })}</p>
          </div>

          <div className="overflow-x-auto">
            <VariableGroupHeader title={L({ en: "The week so far per player", is: "Vikan hingað til á leikmann" })} sub={L({ en: "× a match", is: "× leikur" })} />
            <table className="mt-1 w-full text-[12.5px]">
              <thead>
                <tr className={TABLE_HEAD}>
                  <th className="py-2 pr-2 text-left">{L({ en: "Player", is: "Leikmaður" })}</th>
                  <th className="px-2 py-2 text-right">{L({ en: "Sessions", is: "Æfingar" })}</th>
                  <th className="px-2 py-2 text-right">{L({ en: "Matches", is: "Leikir" })}</th>
                  {FMP_BANDS.map((b) => <th key={b} className="px-2 py-2 text-right" title={FMP_TECH[b]}><span className="inline-flex items-center justify-end gap-1.5"><Swatch k={b} />{band(b)}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {week.perPlayer.map((p) => (
                  <tr key={p.playerId} className="border-b border-[#f0eee8]">
                    <td className="whitespace-nowrap py-1.5 pr-2 font-medium text-[#14181c]">{p.name}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{p.sessions}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{p.matches}</td>
                    {FMP_BANDS.map((b) => <td key={b} className="px-2 py-1.5 text-right tabular-nums text-slate-700">{fmtX(p.x[b])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {week.prior.length > 0 && (
            <div className="overflow-x-auto">
              <VariableGroupHeader title={L({ en: "Previous weeks", is: "Fyrri vikur" })} sub={L({ en: "squad median, × a match · full week · up to the same weekday", is: "miðgildi hóps, × leikur · heil vika · fram að sama vikudegi" })} />
              <table className="mt-1 w-full text-[12.5px]">
                <thead>
                  <tr className={TABLE_HEAD}>
                    <th className="py-2 pr-2 text-left">{L({ en: "Week of", is: "Vika frá" })}</th>
                    <th className="px-2 py-2 text-right">{L({ en: "Sessions", is: "Æfingar" })}</th>
                    <th className="px-2 py-2 text-right">{L({ en: "Matches", is: "Leikir" })}</th>
                    {FMP_BANDS.map((b) => <th key={b} className="px-2 py-2 text-right" title={FMP_TECH[b]}><span className="inline-flex items-center justify-end gap-1.5"><Swatch k={b} />{band(b)}</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {week.prior.map((w) => (
                    <tr key={w.weekStart} className="border-b border-[#f0eee8]">
                      <td className="whitespace-nowrap py-1.5 pr-2 text-[#14181c]">{name(w.weekStart, { day: "numeric", month: "short" })}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{w.sessions}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{w.matches}</td>
                      {FMP_BANDS.map((b) => (
                        <td key={b} className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums text-slate-700">
                          {fmtX(w.weekX[b])}<span className="text-[11px] text-slate-500"> · {fmtX(w.byNowX[b])}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1.5 text-[11.5px] text-slate-600">{L({ en: "A week with two matches reads higher; check the match column before comparing.", is: "Vika með tvo leiki verður hærri; skoðaðu leikjadálkinn áður en þú berð saman." })}</p>
            </div>
          )}

          <div className="space-y-2 text-[12.5px] leading-relaxed text-slate-700">
            <VariableGroupHeader title={L({ en: "How it's calculated", is: "Hvernig þetta er reiknað" })} sub="" />
            <p>{L({
              en: "Catapult's Football Movement Profile splits a session into the seconds the movement sensor classed as fast running in a line (Running High), moderate-pace running in a line (Running Medium), sharp speed changes and turns (Dynamic High) and moderate ones (Dynamic Medium). It works indoors too.",
              is: "Football Movement Profile frá Catapult skiptir æfingu í sekúndurnar sem hreyfiskynjarinn flokkaði sem hratt hlaup í beinni línu (Running High), miðlungshratt hlaup í beinni línu (Running Medium), snarpar hraðabreytingar og stefnubreytingar (Dynamic High) og miðlungs (Dynamic Medium). Mælist líka innanhúss.",
            })}</p>
            <p>{L({
              en: "Each player's match = the median of the player's own near-full matches (≥80 min, last ~11 weeks), the team's when there are fewer than 3, the same matches the \"Did we do enough?\" card uses. The day: each player's time ÷ own match; the squad number is the median of players with a full session. The week: each player's total from Monday to the chosen day, sessions and matches together, ÷ own match.",
              is: "Leikur hvers leikmanns = miðgildi eigin næstum-heilu leikja leikmanns (≥80 mín, síðustu ~11 vikur), liðsins ef þeir eru færri en 3, sömu leikir og spjaldið „Gerðum við nóg?“ notar. Dagurinn: tími hvers leikmanns ÷ eigin leikur; tala hópsins er miðgildi leikmanna með fulla æfingu. Vikan: samtala hvers leikmanns frá mánudegi til valins dags, æfingar og leikir saman, ÷ eigin leikur.",
            })}</p>
            <p>{L({
              en: "By match day: each training day in the last 200 days gets its MD from the fixtures (a day right after a game is MD+1 or MD+2 and is left out). Each player's match is the one as of the chosen day. The research cards are the system's reference for related GPS measures on the day type the calendar plans (MD-4 Mechanical, MD-3 Locomotive, MD-1 Activation).",
              is: "Eftir leikdegi: hver æfingadagur síðustu 200 daga fær MD út frá leikjum (dagur strax eftir leik er MD+1 eða MD+2 og er ekki með). Leikur hvers leikmanns er sá sem gildir á völdum degi. Rannsóknarkortin eru viðmið kerfisins fyrir skyldar GPS-mælingar á þeirri dagsgerð sem dagatalið setur (MD-4 Mechanical, MD-3 Locomotive, MD-1 Virkjun).",
            })}</p>
            <p>{L({
              en: "Shown, never judged: no study gives a share of a match per day or per week for these bands, so there is no target and no colour. The team's usual is what the team does, not what it should do. It never changes the readiness colour.",
              is: "Sýnt, aldrei metið: engin rannsókn gefur hlutfall af leik á dag eða viku fyrir þessi bönd, svo það er hvorki markmið né litur. Það sem liðið gerir venjulega er ekki það sem það á að gera. Breytir aldrei readiness-litnum.",
            })}</p>
            <p className="text-[11.5px] text-slate-500">{L({ en: "Sources", is: "Heimildir" })}: {[...page.citations, ...(mdT?.citations ?? [])].join("; ")}</p>
          </div>
        </div>
      </ShowDetails>
    </div>
  );
}
