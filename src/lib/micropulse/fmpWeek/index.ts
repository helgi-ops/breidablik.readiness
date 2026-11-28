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

const DAY = 86_400_000;
export const PRIOR_WEEKS = 4;
/** Fewer previous weeks with data than this = no "usual" comparison (one week is an anecdote). */
export const MIN_PRIOR_WEEKS = 2;

export type MpPlayerRef = { playerId: string; name: string; matchRef: FmpValues; refSource: "own" | "team" };
export type MpRow = { playerId: string; date: string; fmp: FmpValues; durationMin: number };
export type MovementInput = { date: string; players: MpPlayerRef[]; rows: MpRow[]; matchDates: string[]; priorWeeks?: number };

export type MpPlayerDay = { playerId: string; name: string; partial: boolean; refSource: "own" | "team"; bands: FmpCompare[] };
export type MpDay = { date: string; isMatch: boolean; after: boolean; players: number; profile: MovementProfile | null };
export type BandX = Record<FmpBand, number | null>;
export type MpWeekBand = { key: FmpBand; soFarX: number | null; usualByNowX: number | null; usualWeekX: number | null };
export type MpPlayerWeek = { playerId: string; name: string; sessions: number; matches: number; x: BandX };
export type MpPriorWeek = { weekStart: string; sessions: number; matches: number; byNowX: BandX; weekX: BandX };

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
    return { date: d, isMatch: matchSet.has(d), after: d > date, players: one.players.length, profile: one.profile };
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
  };
}
