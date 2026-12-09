/**
 * Explosive Efforts page (Load Intelligence → Explosive): Catapult's Explosive Efforts count over the last weeks,
 * read three ways — the last training session against the squad's usual training day, each player against his own
 * usual day (and his matches, once matches carry the count), and the drills that produced them (SSG / possession /
 * other). Pure; `loadExplosiveReport` reads the rows.
 *
 * Shown, never judged: no study gives a target number of explosive efforts. "Usual" = the median of the training
 * days in the 28 days before (match days left out); it needs MIN_USUAL_SESSIONS days, otherwise the read says the
 * baseline is still building. Never the readiness colour.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { positionGroup } from "@/lib/micropulse/positionStyle";
import { loadMatchDays } from "@/lib/micropulse/strengthProgramming/cmjDoseLoader";
import type { Bi } from "@/lib/micropulse/sessionEnough";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { MIN_USUAL_SESSIONS } from "./session";
import { drillExplosive, drillKind, KIND_LABEL, type DrillKind } from "./index";
import { oneRowPerDate } from "@/lib/micropulse/load/oneRowPerDate";
import { computeExplosiveTrend, explosiveFromRow, EXPLOSIVE_DAY_COLS, SERIES_DAYS, TREND_METHOD, type ExplosiveSourceRow, type ExplosiveTrend } from "./acwr";

/** A daily row: Catapult's count, or (before 1 Dec 2026) its four IMA-high parts — see `explosiveFromRow`. */
export type ExplDayRow = { player_id: string; date: string; source?: string | null; explosive_efforts_b2_b3_per_min?: number | string | null } & ExplosiveSourceRow;
export type ExplDrillRow = {
  player_id: string; session_date: string; period_name: string | null; period_norm: string; drill_id: string | null;
  duration_min: number | string | null; explosive_efforts: number | string | null; explosive_efforts_b2?: number | string | null;
};
export type ExplPlayer = { id: string; name: string; position: string | null };

export type Band = "above" | "usual" | "below" | null;
export const BAND_ABOVE_PCT = 115;
export const BAND_BELOW_PCT = 85;
/** A player is named when his last training day is at or beyond these shares of his own usual day. */
export const PLAYER_HIGH_PCT = 140;
export const PLAYER_LOW_PCT = 60;

export type ExplosiveReport = {
  state: "ok" | "no_data";
  windowDays: number;
  /** The last training session with the count. */
  last: {
    date: string; mean: number; players: number; usual: number | null; usualSessions: number; pct: number | null; band: Band;
    /** Squad mean per band (B2 = medium, B3 = high) and Catapult's B2-B3 per minute, when the day has them. */
    b2: number | null; b3: number | null; perMin: number | null;
  } | null;
  verdict: Bi;
  facts: Bi[];
  confidence: { level: "high" | "moderate" | "low"; note: Bi };
  sessions: Array<{ date: string; isMatch: boolean; mean: number; players: number }>;
  players: Array<{
    id: string; name: string; position: string | null;
    last: number | null; lastDate: string | null; usual: number | null; usualSessions: number; pct: number | null;
    /** His last training day by band. */
    lastB2: number | null; lastB3: number | null;
    week: number; weekSessions: number; matchRef: number | null; matchCount: number; pctOfMatch: number | null;
    flag: "high" | "low" | null;
    /** Recent vs usual weeks (EWMA 7:28) and this week vs last week. */
    trend: ExplosiveTrend;
  }>;
  kinds: Array<{ kind: DrillKind; perMin: number | null; perPlayer: number; share: number | null; drills: number }>;
  drills: Array<{ date: string; label: string; kind: DrillKind; minutes: number | null; perPlayer: number; perMin: number | null; players: number }>;
  firstDate: string | null;
  method: Bi;
};

const n = (v: unknown): number | null => { if (v == null || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const bandOf = (pct: number | null): Band => (pct == null ? null : pct >= BAND_ABOVE_PCT ? "above" : pct < BAND_BELOW_PCT ? "below" : "usual");
const daysBefore = (iso: string, d: number) => { const x = new Date(`${iso}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
/** A drill's sets share its name: "SSG 10v10+1 3" and "S04 4v4+2 L2" → "SSG 10v10+1", "S04 4v4+2". */
export const drillBaseName = (s: string) => s.replace(/\s+L?\d{1,2}\s*$/i, "").trim() || s;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2 Dec" in English, "2.12." in Icelandic. */
const fmtDE = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]}`; };
const fmtD = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${d}.${m}.`; };
const isWarmup = (s: string) => /warm|upphit|cool|niðurlag|teygj|activation|virkjun/i.test(s);

export function buildExplosiveReport(args: {
  today: string; windowDays: number; days: ExplDayRow[]; drills: ExplDrillRow[]; players: ExplPlayer[];
  matchDays: string[]; categories: Map<string, { category: string | null; name: string | null; code: string | null }>; sport?: string | null;
}): ExplosiveReport {
  const method: Bi = {
    en: "Catapult's own Explosive Efforts count (OpenField), per player per session; a day with two sessions is added up. Usual day = the median of the training days in the 28 days before (match days left out; at least 3 days), for the squad (its mean per player) and for each player. About usual = 85–114% of it. A player is named at 140% or more, or 60% or less, of his own usual day; goalkeepers are never named. Match reference = the median of the player's match days that carry the count. Drills: per player per minute in each drill; SSG / possession from the drill library, else from the period name. Shown, not judged: no study gives a target number of explosive efforts.",
    is: "Talning Catapult sjálfs á Explosive Efforts (OpenField), á leikmann á æfingu; dagur með tveimur æfingum er lagður saman. Venjulegur dagur = miðgildi æfingadaganna 28 dögum á undan (leikdagar ekki taldir; minnst 3 dagar), fyrir hópinn (meðaltal á leikmann) og fyrir hvern leikmann. Eins og venjulega = 85–114% af því. Leikmaður er nefndur við 140% eða meira, eða 60% eða minna, af eigin venjulegum degi; markmenn aldrei. Leikviðmið = miðgildi leikdaga leikmannsins sem bera talninguna. Æfingar: á leikmann á mínútu í hverri æfingu; SSG / halda bolta úr æfingasafninu, annars úr heiti kaflans. Sýnt, ekki dæmt: engin rannsókn gefur markmið um fjölda sprengiátaka.",
  };
  const empty = (verdict: Bi): ExplosiveReport => ({
    state: "no_data", windowDays: args.windowDays, last: null, verdict, facts: [], confidence: { level: "low", note: { en: "No sessions with the count yet.", is: "Engar æfingar með talningunni enn." } },
    sessions: [], players: [], kinds: [], drills: [], firstDate: null, method,
  });

  const match = new Set(args.matchDays);
  const who = new Map(args.players.map((p) => [p.id, p]));
  const isGk = (id: string) => positionGroup(who.get(id)?.position ?? null, args.sport ?? null) === "GK";

  // Player × day totals.
  // `allDay` spans the trend's longer history; `byDay` is the report window.
  const windowFrom = daysBefore(args.today, args.windowDays);
  const allDay = new Map<string, Map<string, number>>();
  const bandDay = { b2: new Map<string, Map<string, number>>(), b3: new Map<string, Map<string, number>>(), pm: new Map<string, Map<string, number>>() };
  const addTo = (mm: Map<string, Map<string, number>>, d: string, id: string, v: number) => {
    const m = mm.get(d) ?? new Map<string, number>(); m.set(id, (m.get(id) ?? 0) + v); mm.set(d, m);
  };
  const rebuiltBy = new Map<string, Set<string>>();
  // One row per player-date (a coach's manual correction wins over the pod) — summing sources double-counted a
  // corrected day.
  const perPlayer = new Map<string, ExplDayRow[]>();
  for (const r of args.days) { const a = perPlayer.get(r.player_id) ?? []; a.push(r); perPlayer.set(r.player_id, a); }
  const deduped = [...perPlayer.values()].flatMap((rows) => oneRowPerDate(rows));
  // Every day a player had a load row (any source) — the spike engine's session days.
  const sessionDatesBy = new Map<string, Set<string>>();
  for (const r of deduped) { if (r.date > args.today) continue; const s = sessionDatesBy.get(r.player_id) ?? new Set<string>(); s.add(r.date); sessionDatesBy.set(r.player_id, s); }
  for (const r of deduped) {
    const e = explosiveFromRow(r); if (e == null || !who.has(r.player_id) || r.date > args.today) continue;
    addTo(allDay, r.date, r.player_id, e.value);
    if (e.b2 != null) addTo(bandDay.b2, r.date, r.player_id, e.b2);
    if (e.b3 != null) addTo(bandDay.b3, r.date, r.player_id, e.b3);
    // A rate: one per player per day (the first source), never summed.
    const pm = n(r.explosive_efforts_b2_b3_per_min);
    if (pm != null && !bandDay.pm.get(r.date)?.has(r.player_id)) addTo(bandDay.pm, r.date, r.player_id, pm);
    if (e.rebuilt) { const s = rebuiltBy.get(r.player_id) ?? new Set<string>(); s.add(r.date); rebuiltBy.set(r.player_id, s); }
  }
  const byDay = new Map([...allDay].filter(([d]) => d >= windowFrom));
  const dates = [...byDay.keys()].sort();
  if (!dates.length) return empty({ en: "No explosive efforts yet — Catapult's Explosive Efforts arrives with each synced session from now on.", is: "Engin sprengiátök enn — Explosive Efforts frá Catapult kemur með hverri samstilltri æfingu héðan í frá." });

  const meanOf = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0) / m.size;
  const sessions = dates.map((date) => ({ date, isMatch: match.has(date), mean: r1(meanOf(byDay.get(date)!)), players: byDay.get(date)!.size }));
  const trainingDates = dates.filter((d) => !match.has(d) && byDay.get(d)!.size >= 3);
  const lastDate = trainingDates[trainingDates.length - 1] ?? null;

  let last: ExplosiveReport["last"] = null;
  if (lastDate) {
    const prior = trainingDates.filter((d) => d < lastDate && d >= daysBefore(lastDate, 28)).map((d) => meanOf(byDay.get(d)!));
    const usual = prior.length >= MIN_USUAL_SESSIONS ? median(prior) : null;
    const mean = meanOf(byDay.get(lastDate)!);
    const pct = usual != null && usual > 0 ? Math.round((mean / usual) * 100) : null;
    const bandMean = (mm: Map<string, Map<string, number>>, rnd: (x: number) => number) => { const m = mm.get(lastDate); return m && m.size ? rnd(meanOf(m)) : null; };
    last = {
      date: lastDate, mean: r1(mean), players: byDay.get(lastDate)!.size, usual: usual == null ? null : r1(usual), usualSessions: prior.length, pct, band: bandOf(pct),
      b2: bandMean(bandDay.b2, r1), b3: bandMean(bandDay.b3, r1), perMin: bandMean(bandDay.pm, r2),
    };
  }

  // Per player.
  const weekFrom = daysBefore(args.today, 6);
  const players: ExplosiveReport["players"] = args.players.flatMap((p) => {
    const mine = dates.filter((d) => byDay.get(d)!.has(p.id));
    if (!mine.length) return [];
    const train = mine.filter((d) => !match.has(d));
    const lastD = train[train.length - 1] ?? null;
    const lastV = lastD ? byDay.get(lastD)!.get(p.id)! : null;
    const prior = lastD ? train.filter((d) => d < lastD && d >= daysBefore(lastD, 28)).map((d) => byDay.get(d)!.get(p.id)!) : [];
    const usual = prior.length >= MIN_USUAL_SESSIONS ? median(prior) : null;
    const pct = usual != null && usual > 0 && lastV != null ? Math.round((lastV / usual) * 100) : null;
    const matches = mine.filter((d) => match.has(d)).map((d) => byDay.get(d)!.get(p.id)!);
    const matchRef = median(matches);
    const weekDays = mine.filter((d) => d >= weekFrom && d <= args.today);
    const flag: "high" | "low" | null = isGk(p.id) || pct == null ? null : pct >= PLAYER_HIGH_PCT ? "high" : pct <= PLAYER_LOW_PCT ? "low" : null;
    const series = new Map<string, number>();
    for (const [d, m] of allDay) { const v = m.get(p.id); if (v != null) series.set(d, v); }
    const trend = computeExplosiveTrend(series, args.today, rebuiltBy.get(p.id), sessionDatesBy.get(p.id));
    return [{
      id: p.id, name: p.name, position: p.position, last: lastV, lastDate: lastD, usual: usual == null ? null : r1(usual), usualSessions: prior.length, pct,
      lastB2: lastD ? bandDay.b2.get(lastD)?.get(p.id) ?? null : null, lastB3: lastD ? bandDay.b3.get(lastD)?.get(p.id) ?? null : null,
      week: weekDays.reduce((s, d) => s + byDay.get(d)!.get(p.id)!, 0), weekSessions: weekDays.length,
      matchRef: matchRef == null ? null : r1(matchRef), matchCount: matches.length,
      pctOfMatch: matchRef != null && matchRef > 0 && lastV != null ? Math.round((lastV / matchRef) * 100) : null, flag, trend,
    }];
  }).sort((a, b) => (b.last ?? -1) - (a.last ?? -1) || a.name.localeCompare(b.name));

  // Drills: per date, a drill (library id, else the base period name) → per player sums over its sets.
  type Acc = { date: string; label: string; kind: DrillKind; expl: Map<string, number>; min: Map<string, number> };
  const units = new Map<string, Acc>();
  for (const r of args.drills) {
    const v = drillExplosive(r.explosive_efforts, r.explosive_efforts_b2); if (v == null || match.has(r.session_date)) continue;
    const lib = r.drill_id ? args.categories.get(r.drill_id) : undefined;
    const name = lib ? `${lib.code ? `${lib.code} ` : ""}${lib.name ?? ""}`.trim() : drillBaseName(r.period_name ?? r.period_norm);
    if (isWarmup(name) || (lib?.category ?? "") === "warmup") continue;
    const key = `${r.session_date}|${r.drill_id ?? name.toLowerCase()}`;
    const u = units.get(key) ?? { date: r.session_date, label: name, kind: drillKind(lib?.category ?? null, name), expl: new Map(), min: new Map() };
    u.expl.set(r.player_id, (u.expl.get(r.player_id) ?? 0) + v);
    const mn = n(r.duration_min); if (mn != null) u.min.set(r.player_id, (u.min.get(r.player_id) ?? 0) + mn);
    units.set(key, u);
  }
  const drills: ExplosiveReport["drills"] = [...units.values()].map((u) => {
    const perPlayer = [...u.expl.values()].reduce((a, b) => a + b, 0) / u.expl.size;
    const mins = [...u.min.values()];
    const minutes = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : null;
    return { date: u.date, label: u.label, kind: u.kind, minutes: minutes == null ? null : r1(minutes), perPlayer: r1(perPlayer), perMin: minutes && minutes > 0 ? r2(perPlayer / minutes) : null, players: u.expl.size };
  }).sort((a, b) => (b.perMin ?? -1) - (a.perMin ?? -1));
  const totalExpl = drills.reduce((s, d) => s + d.perPlayer, 0);
  const kinds: ExplosiveReport["kinds"] = (["ssg", "possession", "other"] as DrillKind[]).map((kind) => {
    const ds = drills.filter((d) => d.kind === kind);
    const e = ds.reduce((s, d) => s + d.perPlayer, 0);
    const m = ds.reduce((s, d) => s + (d.minutes ?? 0), 0);
    return { kind, perMin: m > 0 ? r2(e / m) : null, perPlayer: r1(e), share: totalExpl > 0 ? Math.round((e / totalExpl) * 100) : null, drills: ds.length };
  }).filter((k) => k.drills > 0);

  // Verdict + facts.
  let verdict: Bi;
  if (!last) verdict = { en: "No training session with explosive efforts yet — only match days so far.", is: "Engin æfing með sprengiátökum enn — bara leikdagar hingað til." };
  else if (last.band == null) verdict = {
    en: `Last session (${fmtDE(last.date)}): ${last.mean} explosive efforts per player. The usual day builds from ${MIN_USUAL_SESSIONS} sessions (${last.usualSessions} so far), so it isn't compared yet.`,
    is: `Síðasta æfing (${fmtD(last.date)}): ${String(last.mean).replace(".", ",")} sprengiátök á leikmann. Venjulegur dagur myndast eftir ${MIN_USUAL_SESSIONS} æfingar (${last.usualSessions} komnar), svo hún er ekki borin saman enn.`,
  };
  else {
    const word: Record<Exclude<Band, null>, Bi> = { above: { en: "above the usual training day", is: "yfir venjulegum æfingadegi" }, usual: { en: "about a usual training day", is: "eins og venjulegur æfingadagur" }, below: { en: "below the usual training day", is: "undir venjulegum æfingadegi" } };
    verdict = {
      en: `Last session (${fmtDE(last.date)}): ${last.mean} explosive efforts per player — ${word[last.band].en} (${last.pct}% of ${last.usual}).`,
      is: `Síðasta æfing (${fmtD(last.date)}): ${String(last.mean).replace(".", ",")} sprengiátök á leikmann — ${word[last.band].is} (${last.pct}% af ${String(last.usual).replace(".", ",")}).`,
    };
  }
  const facts: Bi[] = [];
  const games = kinds.filter((k) => k.kind !== "other");
  if (games.length) {
    const share = games.reduce((s, k) => s + (k.share ?? 0), 0);
    const rates = games.filter((k) => k.perMin != null).map((k) => ({ en: `${KIND_LABEL[k.kind].en} ${k.perMin} per min`, is: `${KIND_LABEL[k.kind].is} ${String(k.perMin).replace(".", ",")} á mín` }));
    const other = kinds.find((k) => k.kind === "other");
    facts.push({
      en: `${share}% of the drills' explosive efforts came from SSG and possession${rates.length ? ` (${rates.map((r) => r.en).join(", ")}${other?.perMin != null ? `; other drills ${other.perMin}` : ""}, per player)` : ""}.`,
      is: `${share}% af sprengiátökum æfinganna kom úr SSG og halda bolta${rates.length ? ` (${rates.map((r) => r.is).join(", ")}${other?.perMin != null ? `; aðrar æfingar ${String(other.perMin).replace(".", ",")}` : ""}, á leikmann)` : ""}.`,
    });
  }
  const top = drills.find((d) => d.perMin != null && (d.minutes ?? 0) >= 3);
  if (top) facts.push({
    en: `Most per minute: ${top.label} on ${fmtDE(top.date)} (${top.perMin} per player per min, ${top.perPlayer} in ${top.minutes} min).`,
    is: `Flest á mínútu: ${top.label} ${fmtD(top.date)} (${String(top.perMin).replace(".", ",")} á leikmann á mín, ${String(top.perPlayer).replace(".", ",")} á ${String(top.minutes).replace(".", ",")} mín).`,
  });
  const high = players.filter((p) => p.flag === "high"), low = players.filter((p) => p.flag === "low");
  if (high.length || low.length) facts.push({
    en: [high.length ? `Well above his usual day: ${high.map((p) => `${p.name} (${p.pct}%)`).join(", ")}` : "", low.length ? `well below: ${low.map((p) => `${p.name} (${p.pct}%)`).join(", ")}` : ""].filter(Boolean).join("; ").replace(/^w/, "W") + ".",
    is: [high.length ? `Langt yfir eigin venjulegum degi: ${high.map((p) => `${p.name} (${p.pct}%)`).join(", ")}` : "", low.length ? `langt undir: ${low.map((p) => `${p.name} (${p.pct}%)`).join(", ")}` : ""].filter(Boolean).join("; ").replace(/^l/, "L") + ".",
  });
  const jumps = players.filter((p) => !isGk(p.id) && (p.trend.band === "spike" || p.trend.band === "rising")).sort((a, b) => (b.trend.ratio ?? 0) - (a.trend.ratio ?? 0));
  const withTrend = players.filter((p) => p.trend.state === "ok").length;
  if (jumps.length) facts.push({
    en: `Recent weeks well above his usual weeks: ${jumps.map((p) => `${p.name} (${p.trend.ratio?.toFixed(2)}×)`).join(", ")}.`,
    is: `Síðustu vikur vel yfir venjulegum vikum: ${jumps.map((p) => `${p.name} (${p.trend.ratio?.toFixed(2).replace(".", ",")}×)`).join(", ")}.`,
  });
  else if (players.length && !withTrend) {
    const building = players.filter((p) => p.trend.state === "building").length;
    if (building) facts.push({
      en: `Recent vs usual weeks is still building for ${building} players — it needs 8 session days in the last 28.`,
      is: `Nýlegar vs venjulegar vikur er enn að myndast hjá ${building} leikmönnum — þarf 8 æfingadaga á síðustu 28.`,
    });
  }
  const withMatch = players.filter((p) => p.matchRef != null).length;
  if (!withMatch && dates.length) facts.push({ en: "No match with the count yet — the match comparison appears after the first synced match.", is: "Enginn leikur með talningunni enn — samanburður við leik birtist eftir fyrsta samstillta leikinn." });

  const usualN = last?.usualSessions ?? 0;
  const level: "high" | "moderate" | "low" = usualN >= 8 ? "high" : usualN >= MIN_USUAL_SESSIONS ? "moderate" : "low";
  const confidence = {
    level,
    note: { en: `${usualN} earlier training days in the baseline · ${last?.players ?? 0} players in the last session · count since ${fmtDE(dates[0])}`, is: `${usualN} fyrri æfingadagar í viðmiðinu · ${last?.players ?? 0} leikmenn á síðustu æfingu · talning frá ${fmtD(dates[0])}` },
  };
  const fullMethod: Bi = { en: `${method.en} ${TREND_METHOD.en}`, is: `${method.is} ${TREND_METHOD.is}` };
  return { state: "ok", windowDays: args.windowDays, last, verdict, facts, confidence, sessions, players, kinds, drills: drills.slice(0, 20), firstDate: dates[0], method: fullMethod };
}

/** Reads the window for one team and builds the report. */
export async function loadExplosiveReport(sb: SupabaseClient, teamId: string, today: string, windowDays = 42): Promise<ExplosiveReport> {
  const from = daysBefore(today, windowDays);
  // The trend needs SERIES_DAYS of history even when the window is shorter.
  const histFrom = daysBefore(today, Math.max(windowDays, SERIES_DAYS - 1));
  const [{ data: pl }, { data: dayRows }, { data: drillRows }, matchDays, { data: team }] = await Promise.all([
    sb.from("players").select("id, full_name, position").eq("team_id", teamId),
    // Paged: up to ~120 days × squad can pass PostgREST's 1000-row cap.
    fetchAllPages<ExplDayRow>((f, t) => sb.from("player_external_load_daily").select(`player_id, date, source, explosive_efforts_b2_b3_per_min, ${EXPLOSIVE_DAY_COLS}`).eq("team_id", teamId).gte("date", histFrom).lte("date", today).order("date").order("player_id").order("source").range(f, t)).then((data) => ({ data })),
    sb.from("player_drill_load").select("player_id, session_date, period_name, period_norm, drill_id, duration_min, explosive_efforts, explosive_efforts_b2").eq("team_id", teamId).gte("session_date", from).lte("session_date", today).not("explosive_efforts", "is", null).limit(10000),
    loadMatchDays(sb, teamId, from, today).catch(() => [] as string[]),
    sb.from("teams").select("sport").eq("id", teamId).maybeSingle(),
  ]);
  const drills = (drillRows ?? []) as ExplDrillRow[];
  const ids = [...new Set(drills.map((r) => r.drill_id).filter((x): x is string => !!x))];
  const categories = new Map<string, { category: string | null; name: string | null; code: string | null }>();
  if (ids.length) {
    const { data } = await sb.from("drill_library").select("id, category, drill_name, drill_code").in("id", ids);
    for (const d of (data ?? []) as Array<{ id: string; category: string | null; drill_name: string | null; drill_code: string | null }>) categories.set(d.id, { category: d.category, name: d.drill_name, code: d.drill_code });
  }
  const players = ((pl ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>).map((p) => ({ id: p.id, name: (p.full_name ?? "").trim() || "—", position: p.position }));
  return buildExplosiveReport({
    today, windowDays, days: (dayRows ?? []) as ExplDayRow[], drills, players, matchDays, categories,
    sport: (team as { sport?: string | null } | null)?.sport ?? null,
  });
}
