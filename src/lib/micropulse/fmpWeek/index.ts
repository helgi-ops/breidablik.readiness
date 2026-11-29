/**
 * Movement profile page (Load Intelligence) — pure engine.
 *
 * Catapult Football Movement Profile (FMP): seconds the movement sensor classed as fast running in a line, moderate-pace
 * running in a line, sharp and moderate speed changes / turns. Coach asked 2026-11-28 for a page that shows "how the day
 * was and how the week is going" on these bands.
 *
 *  - Day: each player's time per band vs the player's own near-full match median (% of a match); squad = median of the
 *    players with a full session (same rule as the "Did we do enough?" card, `squadMovementProfile`).
 *  - Week (Mon–Sun, up to the chosen day): each player's SUM over the week's sessions AND matches ÷ own match = "× a match";
 *    squad = median of those. Compared with the team's own previous weeks (same days, and the full week).
 *
 * SHOWN, NEVER JUDGED: no study gives a share of a match per day-type or per week for these bands, so there is no target,
 * no colour, no verdict. The team's own previous weeks are a comparison, never a target (they are what the team usually
 * does, not what it should do). Descriptive only — never the readiness colour.
 */

import {
  compareFmp, FMP_BANDS, FMP_SOURCE, MIN_FMP_PLAYERS, squadMovementProfile,
  type FmpBand, type FmpCompare, type FmpValues, type MovementProfile,
} from "@/lib/micropulse/sessionEnough";
import { median, MIN_TRAIN_MIN, PARTIAL_SHARE } from "@/lib/micropulse/sessionEnough/dayRows";
import { mdOffsetForDate } from "@/lib/micropulse/readinessOutlook/assemble";
import { CAL_SHARE_HI, CAL_SHARE_HI_REF, CAL_SHARE_IMA, CAL_SHARE_IMA_REF, type HiEvidence } from "@/lib/micropulse/periodization/imaStandard";

const DAY = 86_400_000;
export const PRIOR_WEEKS = 4;
/** Fewer previous weeks with data than this = no "usual" comparison (one week is an anecdote). */
export const MIN_PRIOR_WEEKS = 2;
/** The MD table looks back this far (the same window the match reference is drawn from). */
export const MD_LOOKBACK_DAYS = 200;
/** The lead-in days the MD table shows. */
export const MD_ROWS = [-6, -5, -4, -3, -2, -1] as const;
/** Fewer training days than this on an MD-day = no "usual" value for it (too few to call usual). */
export const MIN_MD_DAYS = 3;

/**
 * The day type the calendar plans on each lead-in day of a one-game in-season week (buildCalendarBlock: MD-4 Mechanical,
 * MD-3 Locomotive, MD-1 Activation; MD-2, MD-5 and MD-6 carry no session there, MD-6 being the last game's MD+1). A test
 * pins this to the calendar so the two cannot drift. Only these MD-days get a research line in the MD table.
 */
export const MD_CALENDAR_TYPE: Partial<Record<number, "mechanical" | "locomotive" | "activation">> = { [-4]: "mechanical", [-3]: "locomotive", [-1]: "activation" };

export type MpPlayerRef = { playerId: string; name: string; matchRef: FmpValues; refSource: "own" | "team" };
export type MpRow = { playerId: string; date: string; fmp: FmpValues; durationMin: number };
export type MovementInput = { date: string; players: MpPlayerRef[]; rows: MpRow[]; matchDates: string[]; priorWeeks?: number };

export type MpPlayerDay = { playerId: string; name: string; partial: boolean; refSource: "own" | "team"; bands: FmpCompare[] };
export type MpDay = { date: string; isMatch: boolean; after: boolean; players: number; profile: MovementProfile | null; /** Lead-in MD (−1 … −6) or null (match day, MD+1/MD+2, no game near). */ md: number | null };
export type BandX = Record<FmpBand, number | null>;
export type MpWeekBand = { key: FmpBand; soFarX: number | null; usualByNowX: number | null; usualWeekX: number | null };
export type MpPlayerWeek = { playerId: string; name: string; sessions: number; matches: number; x: BandX };
export type MpPriorWeek = { weekStart: string; sessions: number; matches: number; byNowX: BandX; weekX: BandX };

/** A related GPS measure's research share of a match for one day type — a DIFFERENT measure from the bands (counts and
 *  distance, not seconds in a movement class), shown beside the team's numbers as the nearest research, never as their target. */
export type MdResearchLine = { pct: number; range: [number, number]; evidence: HiEvidence | "measured" | "framework"; source: string };
export type MdResearch = { dayType: "mechanical" | "locomotive" | "activation"; accDec: MdResearchLine; hsr: MdResearchLine };
export type MpMdRow = {
  md: number;
  /** Training days on this MD-day with at least MIN_FMP_PLAYERS full sessions. */
  days: number;
  playerDays: number;
  /** The team's usual: median % of own match over those player-days; null under MIN_MD_DAYS days. */
  pct: Record<FmpBand, number | null>;
  research: MdResearch | null;
};
export type MpMdTable = { from: string; to: string; rows: MpMdRow[]; selectedMd: number | null; citations: string[] };

export type MovementPage = {
  state: "ok" | "no_data" | "not_available";
  date: string | null;
  weekStart: string | null;
  weekEnd: string | null;
  nav: { prev: string | null; next: string | null; latest: string | null };
  day: { isMatch: boolean; profile: MovementProfile | null; players: MpPlayerDay[] } | null;
  week: {
    days: MpDay[]; sessions: number; matches: number; players: number;
    bands: MpWeekBand[]; perPlayer: MpPlayerWeek[]; prior: MpPriorWeek[];
  } | null;
  /** The team's usual per lead-in day (MD-6 … MD-1) over the last MD_LOOKBACK_DAYS, with the related research beside it. */
  md?: MpMdTable | null;
  citations: string[];
};

export const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * DAY).toISOString().slice(0, 10);
/** Monday-based weekday 0..6. */
export const dowOf = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
export const mondayOf = (iso: string) => addDays(iso, -dowOf(iso));

const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);
const emptyX = (): BandX => Object.fromEntries(FMP_BANDS.map((b) => [b, null])) as BandX;

export function emptyMovementPage(state: MovementPage["state"], extra: Partial<MovementPage> = {}): MovementPage {
  return { state, date: null, weekStart: null, weekEnd: null, nav: { prev: null, next: null, latest: null }, day: null, week: null, citations: [FMP_SOURCE], ...extra };
}

/** One day: per-player bands vs own match, squad median over full sessions (shortened sessions shown, not counted). */
function dayOf(date: string, rows: MpRow[], refs: Map<string, MpPlayerRef>): { players: MpPlayerDay[]; profile: MovementProfile | null } {
  const mine = rows.filter((r) => r.date === date && refs.has(r.playerId) && (r.durationMin === 0 || r.durationMin >= MIN_TRAIN_MIN));
  const medDur = median(mine.map((r) => r.durationMin).filter((d) => d > 0));
  const players = mine.map((r): MpPlayerDay => {
    const ref = refs.get(r.playerId)!;
    return {
      playerId: r.playerId, name: ref.name, refSource: ref.refSource,
      partial: medDur != null && r.durationMin > 0 && r.durationMin < PARTIAL_SHARE * medDur,
      bands: FMP_BANDS.map((b) => compareFmp(b, r.fmp[b], ref.matchRef[b])),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "is"));
  return { players, profile: squadMovementProfile(players.filter((p) => !p.partial).map((p) => p.bands)) };
}

/** Player sums over [from, to] ÷ own match, squad median per band (≥ MIN_FMP_PLAYERS players). */
function weekX(from: string, to: string, rows: MpRow[], refs: Map<string, MpPlayerRef>, matchSet: Set<string>) {
  const inRange = rows.filter((r) => r.date >= from && r.date <= to && refs.has(r.playerId));
  const byPlayer = new Map<string, MpRow[]>();
  for (const r of inRange) { if (!byPlayer.has(r.playerId)) byPlayer.set(r.playerId, []); byPlayer.get(r.playerId)!.push(r); }
  const perPlayer: MpPlayerWeek[] = [];
  for (const [pid, rs] of byPlayer) {
    const ref = refs.get(pid)!;
    const x = emptyX();
    for (const b of FMP_BANDS) {
      const vals = rs.map((r) => r.fmp[b]).filter((v): v is number => v != null);
      const m = ref.matchRef[b];
      x[b] = vals.length && m != null && m > 0 ? r1(vals.reduce((s, v) => s + v, 0) / m) : null;
    }
    perPlayer.push({ playerId: pid, name: ref.name, sessions: rs.filter((r) => !matchSet.has(r.date)).length, matches: rs.filter((r) => matchSet.has(r.date)).length, x });
  }
  perPlayer.sort((a, b) => a.name.localeCompare(b.name, "is"));
  const squad = emptyX();
  for (const b of FMP_BANDS) {
    const xs = perPlayer.map((p) => p.x[b]).filter((v): v is number => v != null);
    squad[b] = xs.length >= MIN_FMP_PLAYERS ? r1(median(xs)) : null;
  }
  // A "session" / "match" day = a date at least MIN_FMP_PLAYERS players have a reading on.
  const count = new Map<string, number>();
  for (const r of inRange) count.set(r.date, (count.get(r.date) ?? 0) + 1);
  const teamDays = [...count].filter(([, n]) => n >= MIN_FMP_PLAYERS).map(([d]) => d);
  return {
    perPlayer, squad,
    sessions: teamDays.filter((d) => !matchSet.has(d)).length,
    matches: teamDays.filter((d) => matchSet.has(d)).length,
  };
}

/** A training day's lead-in MD (−1 … −6) from the fixtures, the same rule as the rest of the app (mdOffsetForDate: a day
 *  just after a match reads MD+1 / MD+2 and is left out). Null for match days, MD+ days and days with no game within 6 days. */
export function leadInMd(date: string, matchDates: string[]): number | null {
  const off = mdOffsetForDate(date, matchDates);
  if (off >= 0 || off < -6) return null;
  // mdOffsetForDate falls back to −5 when no game is near; keep only a real next game exactly −off days ahead.
  return matchDates.includes(addDays(date, -off)) ? off : null;
}

const r0 = (n: number) => Math.round(n);

function researchFor(md: number): MdResearch | null {
  const t = MD_CALENDAR_TYPE[md];
  if (!t) return null;
  const ima = CAL_SHARE_IMA_REF[t], hi = CAL_SHARE_HI_REF[t].hsr;
  const pctR = (r: [number, number]): [number, number] => [r0(r[0] * 100), r0(r[1] * 100)];
  return {
    dayType: t,
    // A framework value is not a study, so it names no source (the evidence tag says what it is).
    accDec: { pct: r0(CAL_SHARE_IMA[t].accel * 100), range: pctR(ima.range), evidence: ima.evidence, source: ima.evidence === "framework" ? "" : ima.source },
    // HSR (>19.8 km/h) per day type: Stevens 2017 + Martín-García 2018's MD-day figures; Activation = Stevens' MD-1;
    // the Mechanical value is derived (tight small-sided games give little HSR — Lacome 2018). See imaStandard.ts.
    hsr: { pct: r0(CAL_SHARE_HI[t].hsr * 100), range: pctR(hi.range), evidence: hi.evidence, source: t === "activation" ? "Stevens 2017" : t === "mechanical" ? "Stevens 2017; Martín-García 2018; Lacome 2018" : "Stevens 2017; Martín-García 2018" },
  };
}

/**
 * The team's usual per lead-in day: every training day in [date − MD_LOOKBACK_DAYS, date] labelled MD-1 … MD-6, full
 * sessions only (≥ MIN_TRAIN_MIN and not under PARTIAL_SHARE of that day's median length), each player's time ÷ own match,
 * median over the player-days. Each player's match is the one as of the chosen day (the same one the page uses). A
 * comparison of what the team does, not a target. Pure.
 */
export function buildMdTable(date: string, rows: MpRow[], refs: Map<string, MpPlayerRef>, matchDates: string[]): MpMdTable {
  const from = addDays(date, -MD_LOOKBACK_DAYS);
  const matchSet = new Set(matchDates);
  const byDate = new Map<string, MpRow[]>();
  for (const r of rows) {
    if (r.date < from || r.date > date || matchSet.has(r.date) || !refs.has(r.playerId) || !FMP_BANDS.some((b) => r.fmp[b] != null)) continue;
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date)!.push(r);
  }
  const acc = new Map<number, { days: number; playerDays: number; vals: Record<FmpBand, number[]> }>();
  for (const md of MD_ROWS) acc.set(md, { days: 0, playerDays: 0, vals: Object.fromEntries(FMP_BANDS.map((b) => [b, []])) as unknown as Record<FmpBand, number[]> });
  for (const [d, rs] of byDate) {
    const md = leadInMd(d, matchDates);
    if (md == null) continue;
    const timed = rs.filter((r) => r.durationMin === 0 || r.durationMin >= MIN_TRAIN_MIN);
    const medDur = median(timed.map((r) => r.durationMin).filter((x) => x > 0));
    const full = timed.filter((r) => !(medDur != null && r.durationMin > 0 && r.durationMin < PARTIAL_SHARE * medDur));
    if (full.length < MIN_FMP_PLAYERS) continue;
    const a = acc.get(md)!;
    a.days += 1;
    for (const r of full) {
      const ref = refs.get(r.playerId)!;
      let any = false;
      for (const b of FMP_BANDS) {
        const v = r.fmp[b], m = ref.matchRef[b];
        if (v == null || m == null || m <= 0) continue;
        a.vals[b].push((v / m) * 100);
        any = true;
      }
      if (any) a.playerDays += 1;
    }
  }
  const selectedMd = matchSet.has(date) ? null : leadInMd(date, matchDates);
  const rowsOut: MpMdRow[] = MD_ROWS.map((md) => {
    const a = acc.get(md)!;
    const pct = Object.fromEntries(FMP_BANDS.map((b) => {
      const m = a.days >= MIN_MD_DAYS ? median(a.vals[b]) : null;
      return [b, m == null ? null : r0(m)];
    })) as Record<FmpBand, number | null>;
    return { md, days: a.days, playerDays: a.playerDays, pct, research: researchFor(md) };
  });
  const cites = new Set<string>();
  for (const r of rowsOut) if (r.research) { for (const s of `${r.research.accDec.source}; ${r.research.hsr.source}`.split(";")) { const c = s.trim(); if (c) cites.add(c); } }
  return { from, to: date, rows: rowsOut, selectedMd, citations: [...cites].sort() };
}

export function buildMovementPage(input: MovementInput, nav: MovementPage["nav"] = { prev: null, next: null, latest: null }): MovementPage {
  const { date } = input;
  const refs = new Map(input.players.map((p) => [p.playerId, p]));
  const rows = input.rows.filter((r) => r.date <= date && FMP_BANDS.some((b) => r.fmp[b] != null));
  const matchSet = new Set(input.matchDates);
  const weekStart = mondayOf(date), weekEnd = addDays(weekStart, 6);
  const base = { date, weekStart, weekEnd, nav, citations: [FMP_SOURCE] };
  if (!rows.some((r) => r.date >= weekStart)) return emptyMovementPage("no_data", base);

  const day = dayOf(date, rows, refs);
  const days: MpDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    const one = d <= date ? dayOf(d, rows, refs) : { players: [], profile: null };
    return { date: d, isMatch: matchSet.has(d), after: d > date, players: one.players.length, profile: one.profile, md: matchSet.has(d) ? null : leadInMd(d, input.matchDates) };
  });

  const now = weekX(weekStart, date, rows, refs, matchSet);
  const prior: MpPriorWeek[] = [];
  for (let k = 1; k <= (input.priorWeeks ?? PRIOR_WEEKS); k++) {
    const ws = addDays(weekStart, -7 * k);
    const byNow = weekX(ws, addDays(ws, dowOf(date)), rows, refs, matchSet);
    const full = weekX(ws, addDays(ws, 6), rows, refs, matchSet);
    if (full.sessions + full.matches === 0) continue;
    prior.push({ weekStart: ws, sessions: full.sessions, matches: full.matches, byNowX: byNow.squad, weekX: full.squad });
  }
  const usual = (sel: (w: MpPriorWeek) => number | null) => {
    const xs = prior.map(sel).filter((v): v is number => v != null);
    return xs.length >= MIN_PRIOR_WEEKS ? r1(median(xs)) : null;
  };

  return {
    state: "ok", ...base,
    day: { isMatch: matchSet.has(date), profile: day.profile, players: day.players },
    week: {
      days, sessions: now.sessions, matches: now.matches, players: now.perPlayer.length,
      bands: FMP_BANDS.map((key) => ({ key, soFarX: now.squad[key], usualByNowX: usual((w) => w.byNowX[key]), usualWeekX: usual((w) => w.weekX[key]) })),
      perPlayer: now.perPlayer, prior,
    },
    md: buildMdTable(date, input.rows, refs, input.matchDates),
  };
}
