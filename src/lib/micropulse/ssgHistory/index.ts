/**
 * Small-sided games, run by run (2026-12-10). Every time a small-sided game from the drill library is run with GPS,
 * its load is kept as its own run (player_drill_load: one row per player, period and day — never overwritten), and the
 * latest run is read against the one before.
 *
 * A run = one day's periods tied to the game. Numbers come from the drill report engine, so a run here reads the same
 * as that day's Post-Training report: a set = the mean per player who took part, the game = its sets added up (top
 * speed: the highest). Runs differ in sets and minutes, so they are compared per minute.
 *
 * Shown, never judged: no study gives a target for one club's own run of a format, so there is no colour and no
 * verdict on the players — and it is never the readiness colour. Rules, not AI. Pure; the loader reads the rows.
 */
import { parseNamedSet } from "@/lib/micropulse/drillCatalogue";
import type { PitchDoubt } from "@/lib/micropulse/pitchSession/ssgPitch";
import { isWarmupPeriod } from "@/lib/micropulse/drillActuals/unmatched";
import {
  buildDrillReport, metricsOf, perMinuteMetrics, PER_MIN_DIGITS, PER_MIN_METRICS, restingKeys, SET_CHANGE_PCT,
  type DrillLoadRow, type DrillSet, type LibDrill, type Metrics, type PerMinMetric, type ReportPlayer,
} from "@/lib/micropulse/drillReport";
import type { PlannedStimulus, StimulusHitRate, StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";
import type { DrillWhy } from "@/lib/micropulse/drillIntensity/why";
import type { PeakRead } from "@/lib/micropulse/drillIntensity";
import type { HrRead } from "@/lib/micropulse/drillReport/hr";
import { positionGroup } from "@/lib/micropulse/positionStyle";

export type Bi = { en: string; is: string };

/** A change in load per minute between two runs at or above this is called more / less intense. The same number as
 *  the change between sets in the Post-Training report (SET_CHANGE_PCT), so the two never disagree. */
export const RUN_CHANGE_PCT = SET_CHANGE_PCT;
/** How far back periods not yet tied to a game are offered on the page. */
export const CANDIDATE_DAYS = 90;
/** Diagrams of the SSG guide's formats live here (public/drills/ssg). */
export const SSG_GUIDE_DIAGRAM_PREFIX = "/drills/ssg/";

/** A small-sided game in the team's drill library. */
export type SsgFormat = {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  /** "10v10+GK", "6v6+1+GK" … as the library holds it. */
  format: string | null;
  /** "10v10", "6v6+1" — sides and floaters, keepers left out. Null when the format can't be read. */
  side: string | null;
  lengthM: number | null;
  widthM: number | null;
  areaPerPlayer: number | null;
  /** Areas of that size with a run across between them (null = one area). */
  transferAreas?: number | null;
  players: number | null;
  goalkeepers: number | null;
  stimulus: string | null;
  diagramUrl: string | null;
  /** Planned sets × minutes, as written in the library. */
  reps: string | null;
  /** One of the SSG guide's formats. */
  guide: boolean;
  /** Set when the listed pitch is estimated or not confirmed by a coach (pitchDoubt). */
  pitchDoubt?: PitchDoubt | null;
};

export type SsgFormatSummary = SsgFormat & { runs: number; lastDate: string | null };

/** One player's row for one period, with its day. */
export type SsgRow = DrillLoadRow & { session_date: string };
/** The light columns the overview reads. */
export type SsgLightRow = { session_date: string; drill_id: string | null; period_norm: string; period_name: string | null; player_id: string; duration_min: number | null };

export type SsgCandidatePeriod = { norm: string; name: string; minutes: number | null; players: number };
/** Periods of one day that look like one small-sided game and are not tied to a library game yet. */
export type SsgCandidate = {
  key: string;
  date: string;
  /** The period name without its set number: "SSG 10v10". */
  base: string;
  side: string | null;
  periods: SsgCandidatePeriod[];
  minutes: number | null;
  players: number;
  /** The game the same period name was tied to last time (a suggestion — the coach confirms it). */
  suggestedId: string | null;
  suggestedFrom: string | null;
};

export type SsgOverview = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  formats: SsgFormatSummary[];
  candidates: SsgCandidate[];
  method: Bi;
};

export type SsgRun = {
  date: string;
  sets: number;
  players: number;
  /** Per player, the sets added up (top speed: the highest). */
  m: Metrics;
  /** Each total per player per minute. */
  pm: Record<PerMinMetric, number | null>;
  setRows: DrillSet[];
  /** Load per minute of the last set against the first, in %. */
  setChangePct: number | null;
  hr: HrRead | null;
  /** How the periods were tied: code, name, manual, order. */
  how: string | null;
  /** The periods behind the run (to remove a run tied by mistake). */
  periods: Array<{ norm: string; name: string }>;
  /** Change per minute against the run before, in % (null on the first run or without both numbers). */
  vsPrev: Partial<Record<PerMinMetric, number | null>>;
  /** Against the players' own match peak (drillIntensity; the loader adds it, null = no match peaks). */
  peak?: PeakRead | null;
  /** What type the run played as, against the players' own match level (stimulus.ts; the loader adds it). */
  stimulus?: StimulusRead | null;
  /** The same per set, by the set's period (DrillSet.norm). */
  setStimulus?: Record<string, StimulusRead>;
  /** Why it played as that type, taken apart (drillIntensity/why.ts; the loader adds it). */
  why?: DrillWhy | null;
};

export type SsgPlayerCompare = {
  playerId: string;
  name: string;
  last: { min: number | null; plPerMin: number | null; distPerMin: number | null };
  prev: { min: number | null; plPerMin: number | null; distPerMin: number | null };
  plPct: number | null;
  distPct: number | null;
};

export type SsgCompare = {
  last: string;
  prev: string;
  direction: "more" | "less" | "same" | "unknown";
  /** The number the direction is read from: load per minute, else distance per minute. */
  basis: "pl" | "dist" | null;
  pct: number | null;
  /** Outfield players who ran both times (goalkeepers left out), biggest change first. */
  players: SsgPlayerCompare[];
  bothCount: number;
  movedCount: number;
};

export type SsgDetail = {
  format: SsgFormat;
  /** What the drill is meant to give and what its runs gave (the loader adds them). */
  planned?: PlannedStimulus | null;
  measured?: (StimulusRead & { runs: number }) | null;
  stimulusRead?: { text: Bi; asPlanned: boolean | null } | null;
  /** How often it gave the planned type, run by run (the loader adds it). */
  hitRate?: StimulusHitRate | null;
  /** When the runs missed the planned type: the pitch that would more likely give it (the loader adds it). */
  pitchFix?: Bi | null;
  /** Names for the per-player set reads (the loader adds them). */
  playerNames?: Record<string, string>;
  /** What the cited study measured, in the library's own words. */
  description: string | null;
  runs: SsgRun[]; // newest first
  compare: SsgCompare | null;
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  method: Bi;
};

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const pctChange = (last: number | null | undefined, prev: number | null | undefined): number | null =>
  last != null && prev != null && prev > 0 ? Math.round((last / prev - 1) * 1000) / 10 : null;

const MONTH = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  is: ["jan.", "feb.", "mars", "apr.", "maí", "júní", "júlí", "ág.", "sept.", "okt.", "nóv.", "des."],
};
/** "9 Dec" / "9. des." */
export function ssgDay(date: string, lang: "en" | "is"): string {
  const m = Number(date.slice(5, 7)) - 1, d = Number(date.slice(8, 10));
  if (!(m >= 0 && m < 12) || !d) return date;
  return lang === "is" ? `${d}. ${MONTH.is[m]}` : `${d} ${MONTH.en[m]}`;
}
const fmtN = (n: number, digits: number, lang: "en" | "is") => { const s = n.toFixed(digits); return lang === "is" ? s.replace(".", ",") : s; };
const signed = (p: number, lang: "en" | "is") => `${p > 0 ? "+" : p < 0 ? "−" : ""}${fmtN(Math.abs(Math.round(p)), 0, lang)}%`;

/**
 * Sides and floaters from a format or a period name: "10v10+GK" → "10v10", "SSG 6v6+1 3" → "6v6+1",
 * "9v9 + 3" → "9v9+3". Keepers are never part of it. Null when there is no "NvN".
 */
export function sideKey(s: string | null | undefined): string | null {
  const m = String(s ?? "").match(/(\d{1,2})\s*v\s*(\d{1,2})((?:\s*\+\s*\d{1,2}(?![\dv]))*)/i);
  if (!m) return null;
  const floaters = (m[3].match(/\d{1,2}/g) ?? []).reduce((a, x) => a + Number(x), 0);
  return `${Number(m[1])}v${Number(m[2])}${floaters > 0 ? `+${floaters}` : ""}`;
}
/** "10v10+1" → "10v10" (the sides without floaters). */
export const sidesOnly = (side: string | null): string | null => (side ? side.replace(/\+.*$/, "") : null);

const baseOf = (name: string) => (parseNamedSet(name)?.base ?? name).trim();
const normBase = (name: string) => baseOf(name).toLowerCase().replace(/\s+/g, " ");
/** A period that reads as a small-sided game: it says "SSG" or carries an "NvN" format. Warm-ups never. */
export function looksLikeSsg(name: string | null | undefined): boolean {
  const s = String(name ?? "");
  if (!s.trim() || isWarmupPeriod(s)) return false;
  return /\bssg\b/i.test(s) || sideKey(s) != null;
}

export const SSG_METHOD: Bi = {
  en: `A run is one day's Catapult periods tied to the game. Periods tie themselves when their name starts with the game's code (e.g. “M07 L1”, “M07 L2”), or when the session was built in Build Session and the period carries the drill's name; any other period is tied here by hand. Each run is kept on its own, and a new run never replaces an older one. A set is the mean per player who played it (a player far below the group in a set — the other half of a rotation, a sub waiting — rests in it and is left out of it); the run is its sets added up (top speed: the highest). Runs differ in sets and minutes, so they are compared per minute, per player. “More” or “less intense” = Player Load per minute moved ${RUN_CHANGE_PCT}% or more against the run before (the same number as between sets in the Post-Training report); below that the two runs read as about the same. The pitch and the rules are the game's own in the library: a game run on another pitch size is another game. The same standardised game varies a lot from run to run (high-speed running CV 51–103% in 11v11, 10v10 and 7v7+6; distance and Player Load vary a lot within a player, per minute too — Clubb, Towlson & Barrett 2022, PLoS One 17(1):e0262274), so one run says little and the trend over several runs says more. Shown, not judged: no study gives a target for a club's own run of a format, and the studies' numbers are their players', not ours.`,
  is: `Keyrsla er Catapult-kaflar eins dags sem eru tengdir spilinu. Kaflar tengjast sjálfir þegar heiti þeirra byrjar á kóða spilsins (t.d. „M07 L1“, „M07 L2“), eða þegar æfingin var sett upp í Build Session og kaflinn ber heiti æfingarinnar; aðra kafla tengir þú hér með einum smelli. Hver keyrsla er geymd sér og ný keyrsla kemur aldrei í stað eldri. Sett er meðaltal á hvern leikmann sem spilaði það (leikmaður langt undir hópnum í setti — hinn helmingur skiptingar, varamaður sem bíður — hvílir í því og er ekki með); keyrslan er summa settanna (hámarkshraði: hæsta gildið). Keyrslur eru mislangar og með mismörg sett, svo þær eru bornar saman á mínútu, á leikmann. „Ákafari“ eða „rólegri“ = Player Load á mínútu færðist um ${RUN_CHANGE_PCT}% eða meira miðað við keyrsluna á undan (sama tala og milli setta í æfingaskýrslunni); undir því teljast keyrslurnar álíka. Völlurinn og reglurnar eru þær sem spilið hefur í safninu: spil á annarri vallarstærð er annað spil. Sama staðlaða spilið sveiflast mikið milli keyrslna (háhraðahlaup CV 51–103% í 11v11, 10v10 og 7v7+6; vegalengd og Player Load sveiflast mikið hjá sama leikmanni, líka á mínútu — Clubb, Towlson og Barrett 2022, PLoS One 17(1):e0262274), svo ein keyrsla segir lítið og þróun yfir margar keyrslur segir meira. Sýnt, ekki dæmt: engin rannsókn gefur markmið fyrir eigin keyrslu félags á spili, og tölur rannsóknanna eiga við þeirra leikmenn, ekki okkar.`,
};

/** The overview: every small-sided game with how often it has been run, and the periods waiting to be tied. */
export function buildSsgOverview(args: {
  formats: SsgFormat[];
  /** Rows tied to one of the formats (any day). */
  tied: SsgLightRow[];
  /** Rows not tied to any drill, from the last CANDIDATE_DAYS days. */
  untied: SsgLightRow[];
}): SsgOverview {
  const ids = new Set(args.formats.map((f) => f.id));

  // Runs per format = the days it has rows.
  const days = new Map<string, Set<string>>();
  // The game each period name was last tied to (for the suggestion).
  const lastTie = new Map<string, { id: string; date: string }>();
  for (const r of args.tied) {
    if (!r.drill_id || !ids.has(r.drill_id)) continue;
    const s = days.get(r.drill_id) ?? new Set<string>();
    s.add(r.session_date);
    days.set(r.drill_id, s);
    const key = normBase(r.period_name ?? r.period_norm);
    const cur = lastTie.get(key);
    if (!cur || r.session_date > cur.date) lastTie.set(key, { id: r.drill_id, date: r.session_date });
  }
  const formats: SsgFormatSummary[] = args.formats.map((f) => {
    const d = [...(days.get(f.id) ?? [])].sort();
    return { ...f, runs: d.length, lastDate: d.length ? d[d.length - 1] : null };
  });

  // Candidates: untied periods that read as a small-sided game, one entry per day and base name.
  type Acc = { date: string; base: string; periods: Map<string, { name: string; durs: number[]; players: Set<string> }>; players: Set<string> };
  const cands = new Map<string, Acc>();
  for (const r of args.untied) {
    if (r.drill_id) continue;
    const name = r.period_name ?? r.period_norm;
    if (!looksLikeSsg(name)) continue;
    const key = `${r.session_date}::${normBase(name)}`;
    let c = cands.get(key);
    if (!c) { c = { date: r.session_date, base: baseOf(name), periods: new Map(), players: new Set() }; cands.set(key, c); }
    let p = c.periods.get(r.period_norm);
    if (!p) { p = { name, durs: [], players: new Set() }; c.periods.set(r.period_norm, p); }
    p.players.add(r.player_id);
    c.players.add(r.player_id);
    const d = num(r.duration_min);
    if (d != null && d > 0) p.durs.push(d);
  }
  const candidates: SsgCandidate[] = [...cands.entries()].map(([key, c]) => {
    const periods = [...c.periods.entries()].map(([norm, p]) => {
      const med = median(p.durs);
      return { norm, name: p.name, minutes: med == null ? null : r1(med), players: p.players.size };
    }).sort((a, b) => (parseNamedSet(a.name)?.set ?? 0) - (parseNamedSet(b.name)?.set ?? 0) || a.name.localeCompare(b.name));
    const mins = periods.map((p) => p.minutes).filter((v): v is number => v != null);
    const sug = lastTie.get(normBase(c.base));
    return {
      key, date: c.date, base: c.base, side: sideKey(c.base), periods,
      minutes: mins.length ? r1(mins.reduce((a, b) => a + b, 0)) : null, players: c.players.size,
      suggestedId: sug?.id ?? null, suggestedFrom: sug?.date ?? null,
    };
  }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.base.localeCompare(b.base)));

  const ran = formats.filter((f) => f.runs > 0);
  const totalRuns = ran.reduce((s, f) => s + f.runs, 0);
  const twice = ran.filter((f) => f.runs >= 2).length;
  const latest = [...ran].sort((a, b) => ((a.lastDate as string) < (b.lastDate as string) ? 1 : -1))[0];

  const verdict: Bi = !formats.length
    ? { en: "No small-sided games in the drill library yet.", is: "Engin lítil spil í æfingasafninu enn." }
    : !ran.length
      ? { en: "No small-sided game has GPS load tied to it yet.", is: "Ekkert lítið spil er komið með GPS-álag enn." }
      : {
          en: `${ran.length} ${ran.length === 1 ? "small-sided game has" : "small-sided games have"} GPS load, from ${totalRuns} ${totalRuns === 1 ? "run" : "runs"}. Latest: ${latest.name}, ${ssgDay(latest.lastDate as string, "en")}.`,
          is: `${ran.length} ${ran.length === 1 ? "lítið spil er" : "lítil spil eru"} með GPS-álag, úr ${totalRuns} ${totalRuns === 1 ? "keyrslu" : "keyrslum"}. Síðast: ${latest.name}, ${ssgDay(latest.lastDate as string, "is")}.`,
        };

  const facts: Bi[] = [];
  if (candidates.length) {
    facts.push({
      en: `${candidates.length} ${candidates.length === 1 ? "block of SSG periods" : "blocks of SSG periods"} from the last ${CANDIDATE_DAYS} days ${candidates.length === 1 ? "is" : "are"} not tied to a game yet — pick the game below and the load is kept as a run.`,
      is: `${candidates.length} ${candidates.length === 1 ? "SSG-lota" : "SSG-lotur"} frá síðustu ${CANDIDATE_DAYS} dögum ${candidates.length === 1 ? "er ótengd" : "eru ótengdar"} spili — veldu spilið hér fyrir neðan og álagið geymist sem keyrsla.`,
    });
  }
  if (ran.length) {
    facts.push(twice
      ? { en: `${twice} ${twice === 1 ? "game has" : "games have"} been run more than once, so the latest run reads against the one before.`, is: `${twice} ${twice === 1 ? "spil hefur" : "spil hafa"} verið keyrt oftar en einu sinni, svo síðasta keyrsla er borin saman við þá á undan.` }
      : { en: "No game has been run twice yet — the comparison starts with the second run.", is: "Ekkert spil hefur verið keyrt tvisvar enn — samanburðurinn byrjar með annarri keyrslu." });
  }
  facts.push({
    en: "Every run is kept on its own — a new run never replaces an older one.",
    is: "Hver keyrsla er geymd sér — ný keyrsla kemur aldrei í stað eldri.",
  });

  const coded = formats.filter((f) => f.code).length;
  const confidence: Bi = {
    en: `Built on ${totalRuns} ${totalRuns === 1 ? "run" : "runs"} tied to a game. Periods not tied are not counted. ${coded ? `${coded} of ${formats.length} games have a code, so their periods can tie themselves.` : "No game has a code yet, so periods are tied by hand."}`,
    is: `Byggt á ${totalRuns} ${totalRuns === 1 ? "keyrslu" : "keyrslum"} sem eru tengdar spili. Ótengdir kaflar teljast ekki með. ${coded ? `${coded} af ${formats.length} spilum eru með kóða, svo kaflar þeirra geta tengst sjálfir.` : "Ekkert spil er með kóða enn, svo kaflar eru tengdir handvirkt."}`,
  };

  return { verdict, facts, confidence, formats, candidates, method: SSG_METHOD };
}

/** One small-sided game: every run, and the latest against the one before. */
export function buildSsgDetail(args: {
  format: SsgFormat;
  description: string | null;
  /** The library row, as the drill report reads it. */
  lib: LibDrill;
  /** Every row tied to the game (any day). */
  rows: SsgRow[];
  players: ReportPlayer[];
  sport?: string | null;
}): SsgDetail {
  const { format } = args;
  const who = new Map(args.players.map((p) => [p.id, p]));
  const isGk = (id: string) => positionGroup(who.get(id)?.position ?? null, args.sport ?? null) === "GK";

  const byDate = new Map<string, SsgRow[]>();
  for (const r of args.rows) {
    if (r.drill_id !== format.id) continue;
    const xs = byDate.get(r.session_date) ?? [];
    xs.push(r);
    byDate.set(r.session_date, xs);
  }
  const dates = [...byDate.keys()].sort().reverse();

  // Per player and day: the sets added up, then per minute.
  const perPlayer = (date: string) => {
    const acc = new Map<string, { pl: number | null; dist: number | null; min: number | null }>();
    const dayRows = byDate.get(date) ?? [];
    // Only the sets he played: a set he rested in (restingKeys) would thin his rate.
    const resting = restingKeys(dayRows);
    for (const r of dayRows) {
      if (resting.has(`${r.period_norm}|${r.player_id}`)) continue;
      const m = metricsOf(r);
      const a = acc.get(r.player_id) ?? { pl: null, dist: null, min: null };
      // Only minutes that carry a load count, so a set without a reading doesn't thin the rate.
      if (m.min != null && m.min > 0) {
        a.min = (a.min ?? 0) + m.min;
        if (m.pl != null) a.pl = (a.pl ?? 0) + m.pl;
        if (m.dist != null) a.dist = (a.dist ?? 0) + m.dist;
      }
      acc.set(r.player_id, a);
    }
    const out = new Map<string, { min: number | null; plPerMin: number | null; distPerMin: number | null }>();
    for (const [p, a] of acc) {
      const rate = (v: number | null) => (v != null && a.min != null && a.min > 0 ? v / a.min : null);
      out.set(p, { min: a.min == null ? null : r1(a.min), plPerMin: rate(a.pl), distPerMin: rate(a.dist) });
    }
    return out;
  };

  const runs: SsgRun[] = [];
  for (const date of dates) {
    const rows = byDate.get(date) as SsgRow[];
    const rep = buildDrillReport({ sessionDate: date, rows, drills: [args.lib], plan: null, players: args.players, sport: args.sport ?? null });
    const u = rep.units.find((x) => x.drillId === format.id);
    if (!u) continue;
    const periods = new Map<string, string>();
    for (const r of rows) if (!periods.has(r.period_norm)) periods.set(r.period_norm, r.period_name ?? r.period_norm);
    runs.push({
      date, sets: u.sets.length, players: u.players, m: u.m, pm: u.pm ?? perMinuteMetrics(u.m), setRows: u.sets, setChangePct: u.setChangePct, hr: u.hr,
      how: rows.find((r) => r.matched_by)?.matched_by ?? null,
      periods: [...periods.entries()].map(([norm, name]) => ({ norm, name })),
      vsPrev: {},
    });
  }
  for (let i = 0; i < runs.length - 1; i++) {
    for (const k of PER_MIN_METRICS) runs[i].vsPrev[k] = pctChange(runs[i].pm[k], runs[i + 1].pm[k]);
  }

  // ── The latest run against the one before.
  let compare: SsgCompare | null = null;
  if (runs.length >= 2) {
    const [last, prev] = runs;
    const basis: SsgCompare["basis"] = last.pm.pl != null && prev.pm.pl != null ? "pl" : last.pm.dist != null && prev.pm.dist != null ? "dist" : null;
    const pct = basis ? pctChange(last.pm[basis], prev.pm[basis]) : null;
    const a = perPlayer(last.date), b = perPlayer(prev.date);
    const players: SsgPlayerCompare[] = [];
    for (const [p, la] of a) {
      const pr = b.get(p);
      const name = who.get(p)?.name?.trim();
      if (!pr || !name || isGk(p)) continue;
      players.push({
        playerId: p, name,
        last: { min: la.min, plPerMin: la.plPerMin == null ? null : Math.round(la.plPerMin * 100) / 100, distPerMin: la.distPerMin == null ? null : Math.round(la.distPerMin) },
        prev: { min: pr.min, plPerMin: pr.plPerMin == null ? null : Math.round(pr.plPerMin * 100) / 100, distPerMin: pr.distPerMin == null ? null : Math.round(pr.distPerMin) },
        plPct: pctChange(la.plPerMin, pr.plPerMin), distPct: pctChange(la.distPerMin, pr.distPerMin),
      });
    }
    const moveOf = (x: SsgPlayerCompare) => (basis === "dist" ? x.distPct : x.plPct);
    players.sort((x, y) => Math.abs(moveOf(y) ?? 0) - Math.abs(moveOf(x) ?? 0));
    compare = {
      last: last.date, prev: prev.date, basis, pct,
      direction: pct == null ? "unknown" : pct >= RUN_CHANGE_PCT ? "more" : pct <= -RUN_CHANGE_PCT ? "less" : "same",
      players, bothCount: players.length,
      movedCount: players.filter((x) => Math.abs(moveOf(x) ?? 0) >= RUN_CHANGE_PCT).length,
    };
  }

  // ── Verdict and facts.
  const minTxt = (r: SsgRun, lang: "en" | "is") => (r.m.min == null ? "" : lang === "en" ? `, ${fmtN(r.m.min, 1, "en")} min per player` : `, ${fmtN(r.m.min, 1, "is")} mín á leikmann`);
  const setsTxt = (r: SsgRun, lang: "en" | "is") => (lang === "en" ? `${r.sets} ${r.sets === 1 ? "set" : "sets"}` : `${r.sets} sett`);
  let verdict: Bi;
  const facts: Bi[] = [];
  if (!runs.length) {
    verdict = { en: "Not run with GPS yet.", is: "Ekki keyrt með GPS enn." };
    facts.push(format.code
      ? { en: `Name the periods in OpenField “${format.code} L1”, “${format.code} L2” … and the load comes in by itself after training.`, is: `Nefndu kaflana í OpenField „${format.code} L1“, „${format.code} L2“ … og álagið kemur sjálft inn eftir æfingu.` }
      : { en: "After training, tie the day's SSG periods to this game on the SSG page and the load is kept as a run.", is: "Eftir æfingu tengir þú SSG-kafla dagsins við þetta spil á SSG-síðunni og álagið geymist sem keyrsla." });
    facts.push({ en: "The next time it is run, that run is kept too and read against this one.", is: "Næst þegar það er keyrt geymist sú keyrsla líka og er borin saman við þessa." });
  } else if (!compare) {
    const r = runs[0];
    verdict = {
      en: `Run once: ${ssgDay(r.date, "en")}, ${setsTxt(r, "en")}${minTxt(r, "en")}. The next run will be read against this one.`,
      is: `Keyrt einu sinni: ${ssgDay(r.date, "is")}, ${setsTxt(r, "is")}${minTxt(r, "is")}. Næsta keyrsla verður borin saman við þessa.`,
    };
    const parts = rateParts(r, null);
    if (parts.en.length) facts.push({ en: `Per player per minute: ${parts.en.join(", ")}.`, is: `Á leikmann á mínútu: ${parts.is.join(", ")}.` });
    facts.push({ en: `${r.players} players measured.`, is: `${r.players} leikmenn mældir.` });
  } else {
    const [last, prev] = runs;
    const label = compare.basis === "dist" ? { en: "distance per minute", is: "vegalengd á mínútu" } : { en: "load per minute", is: "álag á mínútu" };
    const labelDative = compare.basis === "dist" ? "vegalengd á mínútu" : "álagi á mínútu";
    const nums = compare.basis
      ? {
          en: `${label.en} ${fmtN(last.pm[compare.basis] as number, PER_MIN_DIGITS[compare.basis], "en")} against ${fmtN(prev.pm[compare.basis] as number, PER_MIN_DIGITS[compare.basis], "en")} (${signed(compare.pct as number, "en")})`,
          is: `${label.is} ${fmtN(last.pm[compare.basis] as number, PER_MIN_DIGITS[compare.basis], "is")} á móti ${fmtN(prev.pm[compare.basis] as number, PER_MIN_DIGITS[compare.basis], "is")} (${signed(compare.pct as number, "is")})`,
        }
      : null;
    const dl = { en: ssgDay(last.date, "en"), is: ssgDay(last.date, "is") }, dp = { en: ssgDay(prev.date, "en"), is: ssgDay(prev.date, "is") };
    verdict = compare.direction === "more"
      ? { en: `The last run (${dl.en}) was more intense than the one before (${dp.en}): ${nums!.en}.`, is: `Síðasta keyrsla (${dl.is}) var ákafari en sú á undan (${dp.is}): ${nums!.is}.` }
      : compare.direction === "less"
        ? { en: `The last run (${dl.en}) was less intense than the one before (${dp.en}): ${nums!.en}.`, is: `Síðasta keyrsla (${dl.is}) var rólegri en sú á undan (${dp.is}): ${nums!.is}.` }
        : compare.direction === "same"
          ? { en: `The last run (${dl.en}) was about as intense as the one before (${dp.en}): ${nums!.en}.`, is: `Síðasta keyrsla (${dl.is}) var álíka áköf og sú á undan (${dp.is}): ${nums!.is}.` }
          : { en: `Run ${runs.length} times, last ${dl.en}. The two latest runs can't be compared per minute (minutes or load missing).`, is: `Keyrt ${runs.length} sinnum, síðast ${dl.is}. Ekki er hægt að bera tvær síðustu keyrslur saman á mínútu (mínútur eða álag vantar).` };
    const parts = rateParts(last, prev);
    if (parts.en.length) facts.push({ en: `Per player per minute, against the run before: ${parts.en.join(", ")}.`, is: `Á leikmann á mínútu, miðað við keyrsluna á undan: ${parts.is.join(", ")}.` });
    facts.push({
      en: `${dl.en}: ${setsTxt(last, "en")}${minTxt(last, "en")}. ${dp.en}: ${setsTxt(prev, "en")}${minTxt(prev, "en")}.`,
      is: `${dl.is}: ${setsTxt(last, "is")}${minTxt(last, "is")}. ${dp.is}: ${setsTxt(prev, "is")}${minTxt(prev, "is")}.`,
    });
    if (compare.bothCount) {
      facts.push(compare.movedCount
        ? { en: `${compare.bothCount} outfield players ran both times; for ${compare.movedCount} of them the ${label.en} moved ${RUN_CHANGE_PCT}% or more (player table under “Show details”).`, is: `${compare.bothCount} útileikmenn voru með í bæði skiptin; hjá ${compare.movedCount} þeirra færðist ${label.is} um ${RUN_CHANGE_PCT}% eða meira (leikmannatafla undir „Sýna gögn“).` }
        : { en: `${compare.bothCount} outfield players ran both times; none of them moved ${RUN_CHANGE_PCT}% or more in ${label.en}.`, is: `${compare.bothCount} útileikmenn voru með í bæði skiptin; enginn þeirra færðist um ${RUN_CHANGE_PCT}% eða meira í ${labelDative}.` });
    }
  }

  const confidence: Bi = !runs.length
    ? { en: "No runs yet.", is: "Engar keyrslur enn." }
    : !compare
      ? { en: `One run, ${runs[0].players} players. One run says what happened that day, not what the game usually gives.`, is: `Ein keyrsla, ${runs[0].players} leikmenn. Ein keyrsla segir hvað gerðist þann dag, ekki hvað spilið gefur að jafnaði.` }
      : {
          en: `${runs.length} runs · ${runs[0].players} and ${runs[1].players} players in the two latest, ${compare.bothCount} outfield players in both. Two runs can differ for reasons the numbers don't show (day of the week, opposition in training, weather). The same standardised game varies a lot from run to run — high-speed running most, distance and Player Load too, per minute as well (Clubb 2022) — so read the trend over several runs, not one change.`,
          is: `${runs.length} keyrslur · ${runs[0].players} og ${runs[1].players} leikmenn í þeim tveimur síðustu, ${compare.bothCount} útileikmenn í báðum. Tvær keyrslur geta verið ólíkar af ástæðum sem tölurnar sýna ekki (vikudagur, mótstaða á æfingu, veður). Sama staðlaða spilið sveiflast mikið milli keyrslna — háhraðahlaup mest, vegalengd og Player Load líka, einnig á mínútu (Clubb 2022) — svo lestu þróun yfir margar keyrslur, ekki eina breytingu.`,
        };

  return { format, description: args.description, runs, compare, verdict, facts, confidence, method: SSG_METHOD };
}

/** "distance 142 m (+13%), high-speed running 13.2 m (+38%) …" — the per-minute numbers of a run, with the change
 *  against the run before when there is one. Only the numbers that are there. */
const RATE_FACT: Array<{ k: PerMinMetric; en: string; is: string; unit: string }> = [
  { k: "dist", en: "distance", is: "vegalengd", unit: " m" },
  { k: "hsr", en: "high-speed running", is: "háhraðahlaup", unit: " m" },
  { k: "accel", en: "accelerations", is: "hraðaaukningar", unit: "" },
  { k: "decel", en: "braking", is: "hemlanir", unit: "" },
  { k: "cod", en: "changes of direction", is: "stefnubreytingar", unit: "" },
];
function rateParts(run: SsgRun, prev: SsgRun | null): { en: string[]; is: string[] } {
  const en: string[] = [], is: string[] = [];
  for (const f of RATE_FACT) {
    const v = run.pm[f.k];
    if (v == null) continue;
    const p = prev ? pctChange(v, prev.pm[f.k]) : null;
    en.push(`${f.en} ${fmtN(v, PER_MIN_DIGITS[f.k], "en")}${f.unit}${p != null ? ` (${signed(p, "en")})` : ""}`);
    is.push(`${f.is} ${fmtN(v, PER_MIN_DIGITS[f.k], "is")}${f.unit}${p != null ? ` (${signed(p, "is")})` : ""}`);
  }
  return { en, is };
}

/**
 * The games in reading order: the smallest sides first (3v3 … 10v10), then floaters, then the smallest pitch, then
 * the name — the order a coach looks a game up in. A game whose format can't be read goes last.
 */
export function sortFormats<T extends SsgFormat>(formats: T[]): T[] {
  const key = (f: SsgFormat) => {
    const m = (f.side ?? "").match(/^(\d+)v(\d+)(?:\+(\d+))?$/);
    const area = f.lengthM != null && f.widthM != null ? f.lengthM * f.widthM : Number.MAX_SAFE_INTEGER;
    return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0), area] : [999, 999, 0, area];
  };
  return [...formats].sort((a, b) => {
    const ka = key(a), kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return a.name.localeCompare(b.name);
  });
}

/** The games to offer for a candidate: the same sides and floaters first, then the same sides, then the rest. */
export function rankFormatsFor(side: string | null, formats: SsgFormat[]): { same: SsgFormat[]; near: SsgFormat[]; rest: SsgFormat[] } {
  const same: SsgFormat[] = [], near: SsgFormat[] = [], rest: SsgFormat[] = [];
  const sides = sidesOnly(side);
  for (const f of formats) {
    if (side && f.side === side) same.push(f);
    else if (sides && sidesOnly(f.side) === sides) near.push(f);
    else rest.push(f);
  }
  return { same, near, rest };
}
