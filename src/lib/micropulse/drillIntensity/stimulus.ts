/**
 * What a drill actually gave — mechanical, mixed or locomotive — against what it was planned to give (2026-12-14,
 * the coach: "þjálfari þarf að vita hvort að drillan sé að ná því fram sem áætlað var"). Pure; the loader reads.
 *
 * Read per player against his OWN match minutes, per minute, because a drill's raw numbers mean little on their own:
 *   - running side   = high-speed running (speed bands 5 + 6) per minute ÷ his match high-speed running per minute
 *   - mechanical side = accelerations + braking (Catapult IMA counts) per minute ÷ his match's
 * then the mean of the players. Only the sets he played (restingKeys), only matches of 45+ minutes in the year before
 * the run, at least RATE_MIN_MATCHES of them. Same columns on both sides (checked 2026-12-14: a day's drill rows add up
 * to its whole-day row within ~10%).
 *
 * The type (MicroPulse's cut-offs — not a number from a study; calibrated 2026-12-14 with the coach's approval on
 * Breiðablik's drills with a known pitch, anchored on the literature's space per player: under ~100 m² per player
 * small games load starts and stops and miss high-speed running, from ~160 m² they reach match running — Riboli 2020,
 * de Dios-Álvarez 2024, and the SSG systematic review on task constraints):
 *   - LOCOMOTIVE: high-speed running ≥ 55% of match level per minute. Big games (≥160 m²/player) read 55–93% at
 *     Breiðablik; at the first cut-off of 80% only 1 of 5 counted (SSG 10v10 89×68 59%, 11v11 72×68 63%).
 *   - MIXED: high-speed running 35–55% (Build-up, 8v8 58×41, 6v4 possession 60×30, 10v10 on a narrow 90×45).
 *   - MECHANICAL: high-speed running under 35% AND accelerations + braking ≥ 150% of match level (tight space: many
 *     starts and stops, little high-speed running — S12 5v5 25×30 28% / 352%, P08 9v9+3 38×38 8% / 233%).
 *   - LIGHT: under 35% and under 150% — neither (rondos and boxes read 128–142%: technical, a walk-through, a big
 *     overload). First cut-offs (80 / 40 / 150) were set the same day before the calibration.
 * Breiðablik, autumn 2026 (players in play): S12 5v5 25×30 HSR 25% / acc+brk 567% → mechanical; L11 10v10 85×61 HSR
 * 88% / 232% → locomotive; P08 possession 9v9+3 HSR 7% / 404% → mechanical. Every drill is far above the match on
 * accelerations (a match has long quiet spells), which is why the running side decides first.
 *
 * Shown, never judged: no colour, never the readiness colour, the load target or the daily decision. Rules, not AI.
 */
import { restingKeys, type DrillLoadRow } from "@/lib/micropulse/drillReport";
import {
  MATCH_AREA, OPEN_AREA_GOALS, POSSESSION_TIGHT_AREA, SHAPE, TIGHT_AREA,
  isPossession, parseDrillFormat, pitchDims, suggestStimulusFromArea, type SsgStimulus, transferAreasOf,
} from "@/lib/micropulse/pitchSession/ssgPitch";

export type Bi = { en: string; is: string };
export type MeasuredStimulus = "mechanical" | "mixed" | "locomotive" | "light";

/** High-speed running per minute at or above this % of the match → locomotive. */
export const LOCO_HSR_PCT = 55;
/** High-speed running per minute at or above this % (and under LOCO_HSR_PCT) → mixed. */
export const MIXED_HSR_PCT = 35;
/** Under MIXED_HSR_PCT, accelerations + braking per minute at or above this % of the match → mechanical, else light. */
export const MECH_AD_PCT = 150;
/** A player's match rate needs at least this many matches of 45+ min in the year before. */
export const RATE_MIN_MATCHES = 3;
export const RATE_MIN_MATCH_MINUTES = 45;
export const RATE_LOOKBACK_DAYS = 365;
/** A set shorter than this (median minutes of its players) still gets its type (the coach wants every set read,
 *  2026-12-14), flagged short: in a 1-minute set a few metres of high-speed running move the % by tens (S12 on
 *  11 Dec 2026: sets of ~1.2 min read 6–130%). */
export const SHORT_SET_MINUTES = 3;

export const STIMULUS_LABEL: Record<MeasuredStimulus | "technical", Bi> = {
  mechanical: { en: "Mechanical", is: "Vélrænt" },
  mixed: { en: "Mixed", is: "Blandað" },
  locomotive: { en: "Locomotive", is: "Hlaupaálag" },
  light: { en: "Light / technical", is: "Létt / tæknilegt" },
  technical: { en: "Technical", is: "Tæknilegt" },
};

/** The type from the two numbers (null without the running side). */
export function classifyStimulus(hsrPct: number | null, adPct: number | null): MeasuredStimulus | null {
  if (hsrPct == null) return null;
  if (hsrPct >= LOCO_HSR_PCT) return "locomotive";
  if (hsrPct >= MIXED_HSR_PCT) return "mixed";
  if (adPct == null) return null;
  return adPct >= MECH_AD_PCT ? "mechanical" : "light";
}

/** One player's match: his minutes and that day's totals (player_external_load_daily). */
export type MatchRateRow = { player_id: string; date: string; minutes: number; hsr: number | null; ad: number | null;
  /** The day's distance (m), for the drill's pace against a match (why.ts). Never used for the type. */
  dist?: number | null;
  /** The day's seconds of fast running in a line and of sharp speed changes and turns (Catapult FMP), for the movement
   *  line (fmp.ts). Never used for the type. */
  fmpRun?: number | null; fmpDyn?: number | null };

export type MatchRateIndex = Map<string, MatchRateRow[]>;
export function indexMatchRates(rows: MatchRateRow[]): MatchRateIndex {
  const out: MatchRateIndex = new Map();
  for (const r of rows) {
    if (!(r.minutes >= RATE_MIN_MATCH_MINUTES)) continue;
    const xs = out.get(r.player_id) ?? [];
    xs.push(r);
    out.set(r.player_id, xs);
  }
  return out;
}

const daysBefore = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

/** A player's match level per minute as known before `date` (summed totals ÷ summed minutes); null under the minimum. */
export function ownMatchRate(rows: ReadonlyArray<MatchRateRow> | undefined, date: string): { hsr: number | null; ad: number | null; dist: number | null; n: number } | null {
  if (!rows?.length) return null;
  const from = daysBefore(date, RATE_LOOKBACK_DAYS);
  const xs = rows.filter((r) => r.date < date && r.date >= from);
  if (xs.length < RATE_MIN_MATCHES) return null;
  const rate = (k: "hsr" | "ad" | "dist") => {
    const has = xs.filter((r) => r[k] != null);
    const min = has.reduce((s, r) => s + r.minutes, 0);
    return has.length >= RATE_MIN_MATCHES && min > 0 ? has.reduce((s, r) => s + (r[k] as number), 0) / min : null;
  };
  return { hsr: rate("hsr"), ad: rate("ad"), dist: rate("dist"), n: xs.length };
}

/** One player in a set (or a run): his own numbers per minute and against his own match level. */
export type StimulusPlayer = {
  playerId: string;
  /** Rested in the set (restingKeys): shown, never counted. */
  resting: boolean;
  min: number | null;
  plPerMin: number | null;
  distPerMin: number | null;
  /** High-speed running, m per minute. */
  hsrPerMin: number | null;
  /** Accelerations + braking per minute. */
  adPerMin: number | null;
  /** The same as % of his own match level per minute (null = no match level). */
  hsrPct: number | null;
  adPct: number | null;
  /** His match level per minute (what the % is of). */
  matchHsrPerMin: number | null;
  matchAdPerMin: number | null;
  /** His match distance per minute (why.ts; never part of the type). */
  matchDistPerMin?: number | null;
  /** Whose match level: his own, or the squad's (he has fewer than RATE_MIN_MATCHES matches of 45+ min). */
  matchRef: "own" | "squad" | null;
  type: MeasuredStimulus | null;
};

/**
 * The squad's match level per minute before `date`: the median of the players who have their own. A player without
 * his own (fewer than RATE_MIN_MATCHES matches of 45+ min — a new signing, a young player) is read against this, and
 * it is said so, rather than dropped: otherwise a set of 7 players was typed from 2 (S12, 11 Dec 2026).
 */
export function squadMatchRate(idx: MatchRateIndex, date: string): { hsr: number | null; ad: number | null; dist: number | null; n: number } | null {
  const hs: number[] = [], as: number[] = [], ds: number[] = [];
  for (const rows of idx.values()) {
    const own = ownMatchRate(rows, date);
    if (own?.hsr != null) hs.push(own.hsr);
    if (own?.ad != null) as.push(own.ad);
    if (own?.dist != null) ds.push(own.dist);
  }
  const med = (xs: number[]) => { if (!xs.length) return null; const v = [...xs].sort((a, b) => a - b); const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  if (hs.length < RATE_MIN_MATCHES && as.length < RATE_MIN_MATCHES) return null;
  return { hsr: hs.length >= RATE_MIN_MATCHES ? med(hs) : null, ad: as.length >= RATE_MIN_MATCHES ? med(as) : null, dist: ds.length >= RATE_MIN_MATCHES ? med(ds) : null, n: Math.max(hs.length, as.length) };
}

export type StimulusRead = {
  type: MeasuredStimulus | null;
  /** Mean of the players: high-speed running per minute as % of their own match level. */
  hsrPct: number | null;
  /** Mean of the players: accelerations + braking per minute as % of their own match level. */
  adPct: number | null;
  /** Players read (played and have a match level). */
  players: number;
  /** Players who played but have no match level at all (no own and no squad level). */
  missing: number;
  /** Of the players read, those read against the squad's match level (no own: fewer than RATE_MIN_MATCHES matches). */
  squadRef?: number;
  /** A short set (SHORT_SET_MINUTES): typed, but read with care. */
  short?: boolean;
  /** Minutes of the set (median of the players who played it). */
  min?: number | null;
  /** Each player, players first, resting last (sets only). */
  perPlayer?: StimulusPlayer[];
  /** How many players are of each type (sets only, players with a match level). */
  mix?: Partial<Record<MeasuredStimulus, number>>;
};

type Row = Pick<DrillLoadRow, "player_id" | "period_norm" | "duration_min" | "distance_m" | "player_load" | "vel_b5" | "vel_b6" | "ima_accel" | "ima_decel">;
const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const r1 = (n: number | null, d = 1) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

type Acc = { min: number; pl: number; plMin: number; dist: number; distMin: number; hsr: number; hsrMin: number; ad: number; adMin: number };
function accumulate(rows: ReadonlyArray<Row>, keep: (r: Row) => boolean): Map<string, Acc> {
  const per = new Map<string, Acc>();
  for (const r of rows) {
    if (!keep(r)) continue;
    const min = num(r.duration_min);
    if (min == null || !(min > 0)) continue;
    const a = per.get(r.player_id) ?? { min: 0, pl: 0, plMin: 0, dist: 0, distMin: 0, hsr: 0, hsrMin: 0, ad: 0, adMin: 0 };
    a.min += min;
    const pl = num(r.player_load); if (pl != null) { a.pl += pl; a.plMin += min; }
    const di = num(r.distance_m); if (di != null) { a.dist += di; a.distMin += min; }
    const b5 = num(r.vel_b5), b6 = num(r.vel_b6);
    if (b5 != null || b6 != null) { a.hsr += (b5 ?? 0) + (b6 ?? 0); a.hsrMin += min; }
    const ac = num(r.ima_accel), de = num(r.ima_decel);
    if (ac != null || de != null) { a.ad += (ac ?? 0) + (de ?? 0); a.adMin += min; }
    per.set(r.player_id, a);
  }
  return per;
}

type Ref = { hsr: number | null; ad: number | null; dist?: number | null } | null;
/** His own match level, else the squad's. */
function refFor(idx: MatchRateIndex, p: string, date: string, squad: Ref): { ref: Ref; by: "own" | "squad" | null } {
  const own = ownMatchRate(idx.get(p), date);
  if (own) return { ref: own, by: "own" };
  return squad ? { ref: squad, by: "squad" } : { ref: null, by: null };
}

function playerRead(playerId: string, a: Acc, own: Ref, by: "own" | "squad" | null, resting: boolean): StimulusPlayer {
  const rate = (v: number, m: number) => (m > 0 ? v / m : null);
  const hsrPerMin = rate(a.hsr, a.hsrMin), adPerMin = rate(a.ad, a.adMin);
  const hsrPct = hsrPerMin != null && own?.hsr ? Math.round((hsrPerMin / own.hsr) * 100) : null;
  const adPct = adPerMin != null && own?.ad ? Math.round((adPerMin / own.ad) * 100) : null;
  return {
    playerId, resting, min: r1(a.min),
    plPerMin: r1(rate(a.pl, a.plMin)), distPerMin: r1(rate(a.dist, a.distMin), 0),
    hsrPerMin: r1(hsrPerMin), adPerMin: r1(adPerMin, 2), hsrPct, adPct,
    matchHsrPerMin: r1(own?.hsr ?? null), matchAdPerMin: r1(own?.ad ?? null, 2), matchDistPerMin: r1(own?.dist ?? null, 0), matchRef: by,
    type: resting ? null : classifyStimulus(hsrPct, adPct),
  };
}

/**
 * One run (or one set: pass its rows) against each player's own match level. `resting` = restingKeys of the whole
 * day's rows for the drill (so a set is read with the same players as the drill report shows).
 */
export function stimulusOfRows(rows: ReadonlyArray<Row>, date: string, idx: MatchRateIndex, resting?: Set<string>, squad?: Ref): StimulusRead | null {
  const rest = resting ?? restingKeys(rows);
  const per = accumulate(rows, (r) => !rest.has(`${r.period_norm}|${r.player_id}`));
  if (!per.size) return null;
  const sq = squad === undefined ? squadMatchRate(idx, date) : squad;
  const hsrPcts: number[] = [], adPcts: number[] = [];
  let read = 0, missing = 0, squadRef = 0;
  for (const [p, a] of per) {
    const { ref, by } = refFor(idx, p, date, sq);
    if (!ref) { missing++; continue; }
    let any = false;
    if (a.hsrMin > 0 && ref.hsr != null && ref.hsr > 0) { hsrPcts.push(((a.hsr / a.hsrMin) / ref.hsr) * 100); any = true; }
    if (a.adMin > 0 && ref.ad != null && ref.ad > 0) { adPcts.push(((a.ad / a.adMin) / ref.ad) * 100); any = true; }
    if (any) { read++; if (by === "squad") squadRef++; } else missing++;
  }
  const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
  const hsrPct = mean(hsrPcts), adPct = mean(adPcts);
  return { type: classifyStimulus(hsrPct, adPct), hsrPct, adPct, players: read, missing, squadRef };
}

/** Each set of a run, by its period (period_norm). */
export function stimulusBySet(rows: ReadonlyArray<Row>, date: string, idx: MatchRateIndex): Map<string, StimulusRead> {
  const resting = restingKeys(rows);
  const squad = squadMatchRate(idx, date);
  const bySet = new Map<string, Row[]>();
  for (const r of rows) { const xs = bySet.get(r.period_norm) ?? []; xs.push(r); bySet.set(r.period_norm, xs); }
  const out = new Map<string, StimulusRead>();
  for (const [norm, xs] of bySet) {
    const s = stimulusOfRows(xs, date, idx, resting, squad);
    if (!s) continue;
    const isRest = (r: Row) => resting.has(`${r.period_norm}|${r.player_id}`);
    const mins = xs.filter((r) => !isRest(r)).map((r) => num(r.duration_min)).filter((v): v is number => v != null && v > 0).sort((a, b) => a - b);
    const med = mins.length ? mins[Math.floor(mins.length / 2)] : null;
    // Every player in the set: those who played (hardest high-speed running first), then those who rested.
    const read = (rest: boolean) => ([p, acc]: [string, Acc]) => { const { ref, by } = refFor(idx, p, date, squad); return playerRead(p, acc, ref, by, rest); };
    const played = [...accumulate(xs, (r) => !isRest(r))].map(read(false));
    const rested = [...accumulate(xs, isRest)].map(read(true));
    played.sort((a, b) => (b.hsrPct ?? -1) - (a.hsrPct ?? -1) || (b.hsrPerMin ?? -1) - (a.hsrPerMin ?? -1));
    const mix: Partial<Record<MeasuredStimulus, number>> = {};
    for (const x of played) if (x.type) mix[x.type] = (mix[x.type] ?? 0) + 1;
    out.set(norm, { ...s, min: r1(med), short: med != null && med < SHORT_SET_MINUTES, perPlayer: [...played, ...rested], mix });
  }
  return out;
}

/** Every player of a run (all his sets added up, only the ones he played) against his match level, hardest
 *  high-speed running first. */
export function stimulusPlayers(rows: ReadonlyArray<Row>, date: string, idx: MatchRateIndex): StimulusPlayer[] {
  const resting = restingKeys(rows), squad = squadMatchRate(idx, date);
  return [...accumulate(rows, (r) => !resting.has(`${r.period_norm}|${r.player_id}`))]
    .map(([p, a]) => { const { ref, by } = refFor(idx, p, date, squad); return playerRead(p, a, ref, by, false); })
    .sort((a, b) => (b.hsrPct ?? -1) - (a.hsrPct ?? -1) || (b.hsrPerMin ?? -1) - (a.hsrPerMin ?? -1));
}

/** The mean of several runs' reads (each run weighs the same), classified again. */
export function meanStimulus(reads: ReadonlyArray<StimulusRead | null | undefined>): (StimulusRead & { runs: number }) | null {
  const xs = reads.filter((r): r is StimulusRead => !!r && (r.hsrPct != null || r.adPct != null));
  if (!xs.length) return null;
  const m = (k: "hsrPct" | "adPct") => { const v = xs.map((r) => r[k]).filter((y): y is number => y != null); return v.length ? Math.round(v.reduce((s, y) => s + y, 0) / v.length) : null; };
  const hsrPct = m("hsrPct"), adPct = m("adPct");
  return { type: classifyStimulus(hsrPct, adPct), hsrPct, adPct, players: Math.max(...xs.map((r) => r.players)), missing: Math.max(...xs.map((r) => r.missing)), squadRef: Math.max(...xs.map((r) => r.squadRef ?? 0)), runs: xs.length };
}

// ── Planned ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type PlannedStimulus = { type: SsgStimulus; source: "library" | "pitch"; why: Bi | null };

/** What the drill is meant to give: the library's stimulus, else read from its pitch size per player (ssgPitch). */
export function plannedStimulus(d: { stimulus_type?: string | null; category?: string | null; area_per_player_m2?: number | string | null; drill_format?: string | null }): PlannedStimulus | null {
  const s = (d.stimulus_type ?? "").toLowerCase();
  if (s === "mechanical" || s === "mixed" || s === "locomotive" || s === "technical") return { type: s, source: "library", why: null };
  const sug = suggestStimulusFromArea({ category: d.category ?? null, areaPerPlayer: num(d.area_per_player_m2), format: d.drill_format ?? null });
  return sug ? { type: sug.type, source: "pitch", why: sug.why } : null;
}

/** Planned and measured are the same kind ("technical" planned = "light" measured). */
export function samePlan(planned: SsgStimulus, measured: MeasuredStimulus): boolean {
  return planned === measured || (planned === "technical" && measured === "light");
}

const fmtPct = (n: number) => `${n}%`;

/** "running 25% · accelerations + braking 567% of their match level per minute" */
export function stimulusNumbers(s: Pick<StimulusRead, "hsrPct" | "adPct">): Bi {
  const en: string[] = [], is: string[] = [];
  if (s.hsrPct != null) { en.push(`high-speed running ${fmtPct(s.hsrPct)}`); is.push(`háhraðahlaup ${fmtPct(s.hsrPct)}`); }
  if (s.adPct != null) { en.push(`accelerations + braking ${fmtPct(s.adPct)}`); is.push(`hraðaaukningar + hemlanir ${fmtPct(s.adPct)}`); }
  return { en: `${en.join(" · ")} of the players' own match level per minute`, is: `${is.join(" · ")} af leikstigi leikmannanna sjálfra á mínútu` };
}

/** What would have made the drill the planned type — the counterfactual, in plain words. */
function whatItNeeded(planned: SsgStimulus, s: StimulusRead): Bi | null {
  const h = s.hsrPct, a = s.adPct;
  if (planned === "locomotive" && h != null && h < LOCO_HSR_PCT) {
    return { en: `Locomotive needs high-speed running of ${LOCO_HSR_PCT}% or more; a longer pitch or more space per player gives more (Riboli 2020).`, is: `Hlaupaálag þarf ${LOCO_HSR_PCT}% háhraðahlaup eða meira; lengri völlur eða meira pláss á leikmann gefur meira (Riboli 2020).` };
  }
  if (planned === "mixed" && h != null && h < MIXED_HSR_PCT) {
    return { en: `Mixed needs high-speed running of ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%; more space per player gives more (Riboli 2020).`, is: `Blandað þarf ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}% háhraðahlaup; meira pláss á leikmann gefur meira (Riboli 2020).` };
  }
  if (planned === "mixed" && h != null && h >= LOCO_HSR_PCT) {
    return { en: `Mixed is high-speed running under ${LOCO_HSR_PCT}%; less space per player gives less.`, is: `Blandað er háhraðahlaup undir ${LOCO_HSR_PCT}%; minna pláss á leikmann gefur minna.` };
  }
  if (planned === "mechanical" && h != null && h >= MIXED_HSR_PCT) {
    return { en: `Mechanical is high-speed running under ${MIXED_HSR_PCT}%; a smaller pitch per player gives less running and more starts and stops (de Dios-Álvarez 2024).`, is: `Vélrænt er háhraðahlaup undir ${MIXED_HSR_PCT}%; minni völlur á leikmann gefur minna hlaup og fleiri hraðanir og stopp (de Dios-Álvarez 2024).` };
  }
  if (planned === "mechanical" && a != null && a < MECH_AD_PCT) {
    return { en: `Mechanical needs accelerations + braking of ${MECH_AD_PCT}% or more; a smaller pitch per player or fewer players gives more (de Dios-Álvarez 2024).`, is: `Vélrænt þarf ${MECH_AD_PCT}% hraðaaukningar + hemlanir eða meira; minni völlur á leikmann eða færri leikmenn gefa meira (de Dios-Álvarez 2024).` };
  }
  if (planned === "technical") {
    return { en: "Technical is low running and few starts and stops; it gave more than that.", is: "Tæknilegt er lítið hlaup og fáar hraðanir og stopp; það gaf meira en það." };
  }
  return null;
}

/** The plain read for a drill or a run: planned → played, the two numbers, and what it needed when it missed. */
export function stimulusVerdict(planned: PlannedStimulus | null, s: StimulusRead | null): { text: Bi; asPlanned: boolean | null } | null {
  if (!s) return null;
  if (!s.type) {
    return { text: { en: "Can't tell the type yet: no high-speed running reading against the players' matches.", is: "Ekki hægt að segja til um gerðina enn: engin háhraðahlaupslesning miðað við leiki leikmannanna." }, asPlanned: null };
  }
  const got = STIMULUS_LABEL[s.type], nums = stimulusNumbers(s);
  if (!planned) {
    return { text: { en: `Played ${got.en.toLowerCase()}: ${nums.en}. No planned type to read it against.`, is: `Spilaðist ${got.is.toLowerCase()}: ${nums.is}. Engin áætluð gerð til að bera saman við.` }, asPlanned: null };
  }
  const want = STIMULUS_LABEL[planned.type];
  const from: Bi = planned.source === "pitch" ? { en: " (from its pitch size)", is: " (út frá stærð vallar)" } : { en: "", is: "" };
  if (samePlan(planned.type, s.type)) {
    return { text: { en: `As planned: ${got.en.toLowerCase()}${from.en} — ${nums.en}.`, is: `Eins og áætlað: ${got.is.toLowerCase()}${from.is} — ${nums.is}.` }, asPlanned: true };
  }
  const need = whatItNeeded(planned.type, s);
  return {
    text: {
      en: `Planned ${want.en.toLowerCase()}${from.en}, played ${got.en.toLowerCase()}: ${nums.en}.${need ? ` ${need.en}` : ""}`,
      is: `Áætlað ${want.is.toLowerCase()}${from.is}, spilaðist ${got.is.toLowerCase()}: ${nums.is}.${need ? ` ${need.is}` : ""}`,
    },
    asPlanned: false,
  };
}

export const STIMULUS_METHOD: Bi = {
  en: `Type = what the drill gave each player against his own match minutes, per minute: high-speed running (speed bands 5 + 6) and accelerations + braking (Catapult's IMA counts), only the sets he played, against his matches of ${RATE_MIN_MATCH_MINUTES}+ minutes in the year before (at least ${RATE_MIN_MATCHES}; a player with fewer is read against the squad's match level, the median of the players, and it is said so); then the mean of the players. Locomotive = high-speed running ${LOCO_HSR_PCT}% of match level or more; mixed = ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%; mechanical = under ${MIXED_HSR_PCT}% with accelerations + braking ${MECH_AD_PCT}% or more; light = neither. The cut-offs are MicroPulse's, not a number from a study: set on Breiðablik's drills with a known pitch (December 2026) so that games under ~100 m² per player read mechanical and games from ~160 m² read locomotive, as the research on space per player finds — Riboli 2020 (PLoS One 15(9):e0229194) and de Dios-Álvarez 2024 (Biol Sport 41(1):95–106). Few runs so far; they will be checked again as more drills are run. Planned = the drill's type in the library, else read from its pitch size per player. Shown, not judged.`,
  is: `Gerð = það sem drillið gaf hverjum leikmanni miðað við hans eigin leikmínútur, á mínútu: háhraðahlaup (hraðabönd 5 + 6) og hraðaaukningar + hemlanir (IMA-talningar Catapult), aðeins settin sem hann spilaði, miðað við leiki hans með ${RATE_MIN_MATCH_MINUTES}+ mínútur árið á undan (minnst ${RATE_MIN_MATCHES}; leikmaður með færri er borinn við leikstig hópsins, miðgildi leikmannanna, og það sagt); svo meðaltal leikmannanna. Hlaupaálag = háhraðahlaup ${LOCO_HSR_PCT}% af leikstigi eða meira; blandað = ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%; vélrænt = undir ${MIXED_HSR_PCT}% með ${MECH_AD_PCT}% hraðaaukningar + hemlanir eða meira; létt = hvorugt. Mörkin eru MicroPulse, ekki tala úr rannsókn: stillt á drillum Breiðabliks með þekkta vallarstærð (desember 2026) svo að leikir undir ~100 m² á leikmann lesist vélrænir og leikir frá ~160 m² hlaupaálag, eins og rannsóknir á plássi á leikmann sýna — Riboli 2020 (PLoS One 15(9):e0229194) og de Dios-Álvarez 2024 (Biol Sport 41(1):95–106). Fáar keyrslur enn; þau verða skoðuð aftur þegar fleiri drill hafa verið keyrð. Áætlað = gerð drillsins í safninu, annars lesið úr stærð vallar á leikmann. Sýnt, ekki dæmt.`,
};

/** Why a set (or run) is the type it is, in plain words: the two numbers against the cut-offs, and how the players split. */
export function stimulusReason(s: StimulusRead): Bi {
  const h = s.hsrPct, a = s.adPct;
  const hEn = h == null ? "no high-speed running reading" : `high-speed running ${h}% of the players' match level`;
  const hIs = h == null ? "engin háhraðahlaupslesning" : `háhraðahlaup ${h}% af leikstigi leikmannanna`;
  const aEn = a == null ? "" : `accelerations + braking ${a}%`;
  const aIs = a == null ? "" : `hraðaaukningar + hemlanir ${a}%`;
  let en: string, is: string;
  switch (s.type) {
    case "locomotive":
      en = `Locomotive: ${hEn} — ${LOCO_HSR_PCT}% or more is match-level running.${aEn ? ` (${aEn}.)` : ""}`;
      is = `Hlaupaálag: ${hIs} — ${LOCO_HSR_PCT}% eða meira er hlaup á við leik.${aIs ? ` (${aIs}.)` : ""}`;
      break;
    case "mixed":
      en = `Mixed: ${hEn} — between ${MIXED_HSR_PCT}% and ${LOCO_HSR_PCT}%: some running, not match level.${aEn ? ` (${aEn}.)` : ""}`;
      is = `Blandað: ${hIs} — milli ${MIXED_HSR_PCT}% og ${LOCO_HSR_PCT}%: nokkuð hlaup, ekki á við leik.${aIs ? ` (${aIs}.)` : ""}`;
      break;
    case "mechanical":
      en = `Mechanical: ${hEn} (under ${MIXED_HSR_PCT}%) and ${aEn} (${MECH_AD_PCT}% or more) — many starts and stops, little high-speed running.`;
      is = `Vélrænt: ${hIs} (undir ${MIXED_HSR_PCT}%) og ${aIs} (${MECH_AD_PCT}% eða meira) — margar hraðanir og stopp, lítið háhraðahlaup.`;
      break;
    case "light":
      en = `Light / technical: ${hEn} (under ${MIXED_HSR_PCT}%) and ${aEn || "accelerations + braking"} (under ${MECH_AD_PCT}%) — neither much running nor many starts and stops.`;
      is = `Létt / tæknilegt: ${hIs} (undir ${MIXED_HSR_PCT}%) og ${aIs || "hraðaaukningar + hemlanir"} (undir ${MECH_AD_PCT}%) — hvorki mikið hlaup né margar hraðanir og stopp.`;
      break;
    default:
      en = `No type: ${hEn}.`;
      is = `Engin gerð: ${hIs}.`;
  }
  const mix = s.mix ? (Object.entries(s.mix) as Array<[MeasuredStimulus, number]>).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]) : [];
  if (mix.length > 1) {
    en += ` Players: ${mix.map(([t, n]) => `${n} ${STIMULUS_LABEL[t].en.toLowerCase()}`).join(", ")}.`;
    is += ` Leikmenn: ${mix.map(([t, n]) => `${n} ${STIMULUS_LABEL[t].is.toLowerCase()}`).join(", ")}.`;
  }
  if (s.short) {
    en += ` A short set (${s.min ?? "<3"} min): a few metres of high-speed running move it a lot — read it with the sets around it.`;
    is += ` Stutt sett (${s.min != null ? String(s.min).replace(".", ",") : "<3"} mín): nokkrir metrar af háhraðahlaupi hreyfa það mikið — lestu það með settunum í kring.`;
  }
  return { en, is };
}

/** Runs a drill needs before its hit rate says what it usually gives (one or two runs show those days, Clubb 2022). */
export const HIT_MIN_RUNS = 3;

export type StimulusHitRate = {
  /** Runs with a type (each run read on its own, not the mean of the runs). */
  typed: number;
  /** Of those, the runs that gave the planned type (null = no planned type). */
  hits: number | null;
  byType: Partial<Record<MeasuredStimulus, number>>;
  /** HIT_MIN_RUNS typed runs or more. */
  enough: boolean;
  /** "Gave its planned type (mixed) in 2 of 4 runs — mechanical 1, locomotive 1." */
  text: Bi;
  /** "2 of 4" for a narrow column. */
  short: Bi;
};

/**
 * How often a drill gave what it was planned to give, run by run (2026-12-14, the coach: "hjálpa þjálfurum að sjá hvort
 * að drillið væri að skila því sem áætlað var"). Each run is typed on its own (stimulusOfRows), so a drill that swings
 * between mixed and mechanical says so instead of averaging into one type. Shown, never judged. Null = no typed run.
 */
export function stimulusHitRate(planned: PlannedStimulus | null, runs: ReadonlyArray<{ stimulus?: StimulusRead | null }>): StimulusHitRate | null {
  const types = runs.map((r) => r.stimulus?.type ?? null).filter((t): t is MeasuredStimulus => t != null);
  if (!types.length) return null;
  const byType: Partial<Record<MeasuredStimulus, number>> = {};
  for (const t of types) byType[t] = (byType[t] ?? 0) + 1;
  const typed = types.length, enough = typed >= HIT_MIN_RUNS;
  const hits = planned ? types.filter((t) => samePlan(planned.type, t)).length : null;
  const order: MeasuredStimulus[] = ["mechanical", "mixed", "locomotive", "light"];
  const others = (lang: "en" | "is") => order
    .filter((t) => byType[t] && !(planned && samePlan(planned.type, t)))
    .map((t) => `${STIMULUS_LABEL[t][lang].toLowerCase()} ${byType[t]}`).join(", ");
  const runWord = (n: number, lang: "en" | "is") => (lang === "en" ? (n === 1 ? "run" : "runs") : (n === 1 ? "keyrslu" : "keyrslum"));
  const few: Bi = enough ? { en: "", is: "" } : {
    en: ` Too few runs to say what it usually gives (${HIT_MIN_RUNS} needed).`,
    is: ` Of fáar keyrslur til að segja hvað það gefur að jafnaði (${HIT_MIN_RUNS} þarf).`,
  };
  if (!planned || hits == null) {
    return {
      typed, hits: null, byType, enough,
      text: { en: `Played as: ${others("en")}. No planned type to read it against.${few.en}`, is: `Spilaðist: ${others("is")}. Engin áætluð gerð til að bera saman við.${few.is}` },
      short: { en: "no plan", is: "engin áætlun" },
    };
  }
  const want = STIMULUS_LABEL[planned.type];
  const rest = { en: others("en"), is: others("is") };
  return {
    typed, hits, byType, enough,
    text: {
      en: `Gave its planned type (${want.en.toLowerCase()}) in ${hits} of ${typed} ${runWord(typed, "en")}${rest.en ? ` — ${rest.en}` : ""}.${few.en}`,
      is: `Gaf áætlaða gerð (${want.is.toLowerCase()}) í ${hits} af ${typed} ${runWord(typed, "is")}${rest.is ? ` — ${rest.is}` : ""}.${few.is}`,
    },
    short: { en: `${hits} of ${typed}`, is: `${hits} af ${typed}` },
  };
}

/** A drill that missed its planned type and already sits in the pitch-size band for it moves this share of its
 *  space per player (MicroPulse's step, December 2026 — not a number from a study). */
export const FIX_STEP = 0.25;
/** A drill outside the band is moved this far inside the band's edge, so the suggestion is not on the line. */
export const FIX_EDGE = 0.1;

/**
 * Lið 2 (2026-12-15): when a drill missed its planned type, the pitch that would more likely give it — the same pitch
 * shape and players on more (or less) space, and the same pitch with fewer (or more) players. Space per player is
 * what sets the type in a game (Riboli 2020; de Dios-Álvarez 2024): too little high-speed running → more space; too
 * much running for mechanical → less. Target: the planned type's band from the pitch rule (suggestStimulusFromArea;
 * goals < 100 / 100–200 / 200+ m², possession < 60 / 60–165 / 165+); outside it → just inside its edge (FIX_EDGE);
 * already inside (it should have given the type and did not) → FIX_STEP more or less, kept inside the band. Games on
 * goals and possession only; null when the pitch is not the lever (technical overload, no pitch size, at the band's
 * edge, two areas with a run across) or the suggestion would not fit on a full pitch. A suggestion for the coach, never a rule.
 */
export function pitchFix(
  planned: PlannedStimulus | null,
  s: Pick<StimulusRead, "type" | "hsrPct" | "adPct"> | null,
  d: { category?: string | null; drill_format?: string | null; field_length_m?: number | string | null; field_width_m?: number | string | null; area_per_player_m2?: number | string | null; transfer_areas?: number | string | null },
): Bi | null {
  if (!planned || !s?.type || samePlan(planned.type, s.type) || planned.type === "technical") return null;
  // Two areas with a run across: the runs between them weigh in, and the pitch rule knows one area only.
  if (transferAreasOf(d.transfer_areas)) return null;
  const cat = String(d.category ?? "").toLowerCase();
  if (cat !== "ssg" && cat !== "possession") return null;
  const h = s.hsrPct, a = s.adPct;
  let dir: "more" | "less" | null = null;
  if (planned.type === "locomotive" && h != null && h < LOCO_HSR_PCT) dir = "more";
  else if (planned.type === "mixed" && h != null && h < MIXED_HSR_PCT) dir = "more";
  else if (planned.type === "mixed" && h != null && h >= LOCO_HSR_PCT) dir = "less";
  else if (planned.type === "mechanical" && ((h != null && h >= MIXED_HSR_PCT) || (a != null && a < MECH_AD_PCT))) dir = "less";
  if (!dir) return null;
  const n = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const cur = n(d.area_per_player_m2), len = n(d.field_length_m), wid = n(d.field_width_m);
  if (cur == null || !(cur > 0)) return null;
  const poss = isPossession(d.category, d.drill_format);
  const bands: Record<"mechanical" | "mixed" | "locomotive", [number, number]> = poss
    ? { mechanical: [0, POSSESSION_TIGHT_AREA], mixed: [POSSESSION_TIGHT_AREA, MATCH_AREA.possession.highSpeed], locomotive: [MATCH_AREA.possession.highSpeed, Infinity] }
    : { mechanical: [0, TIGHT_AREA], mixed: [TIGHT_AREA, OPEN_AREA_GOALS], locomotive: [OPEN_AREA_GOALS, Infinity] };
  const [lo, hi] = bands[planned.type];
  let t: number;
  if (dir === "more") {
    t = cur < lo ? lo * (1 + FIX_EDGE) : cur * (1 + FIX_STEP);
    if (Number.isFinite(hi)) t = Math.min(t, hi * (1 - FIX_EDGE));
  } else {
    t = cur > hi ? hi * (1 - FIX_EDGE) : cur * (1 - FIX_STEP);
    if (lo > 0) t = Math.max(t, lo * (1 + FIX_EDGE));
  }
  t = Math.round(t / 5) * 5;
  // A change of under FIX_EDGE (10%) is no lever: the drill sits at its band's edge, the pitch is not what to change.
  if (dir === "more" ? t <= cur * (1 + FIX_EDGE) : t >= cur * (1 - FIX_EDGE)) return null;
  const f = parseDrillFormat(d.drill_format);
  const total = len != null && wid != null ? len * wid : null;
  const outfield = total != null ? Math.round(total / cur) : f?.outfield ?? null;
  if (!outfield) return null;
  const shape = len != null && wid != null ? Math.max(len, wid) / Math.min(len, wid) : poss ? SHAPE.possession : SHAPE.goals;
  const dims = pitchDims(outfield, t, shape);
  // The same pitch with fewer (or more) players: an even number, so the teams stay equal, still the right way.
  let alt: number | null = null;
  if (total != null && (!f || (f.floaters === 0 && f.teams.length === 2 && f.teams[0] === f.teams[1]))) {
    let k = 2 * Math.round(total / t / 2);
    if (dir === "more" && total / k <= cur) k -= 2;
    if (dir === "less" && total / k >= cur) k += 2;
    if (k >= 4 && k !== outfield) alt = k / 2;
  }
  if (!dims && !alt) return null;
  const want = STIMULUS_LABEL[planned.type];
  const same = len != null && wid != null ? `${Math.round(Math.max(len, wid))} × ${Math.round(Math.min(len, wid))} m` : null;
  const en: string[] = [], is: string[] = [];
  if (dims) {
    const long = Math.max(dims.length, dims.width), short = Math.min(dims.length, dims.width);
    en.push(`${long} × ${short} m for the same ${outfield} outfield players`); is.push(`${long} × ${short} m fyrir sömu ${outfield} útileikmenn`);
  }
  if (alt && same) { en.push(`${alt} outfield players a side on the same ${same}`); is.push(`${alt} útileikmenn í liði á sama ${same}`); }
  const why: Bi = dir === "more"
    ? { en: "More space per player gives more high-speed running (Riboli 2020).", is: "Meira pláss á leikmann gefur meira háhraðahlaup (Riboli 2020)." }
    : { en: "Less space per player gives less running and more starts and stops (de Dios-Álvarez 2024).", is: "Minna pláss á leikmann gefur minna hlaup og fleiri hraðanir og stopp (de Dios-Álvarez 2024)." };
  return {
    en: `To make it ${want.en.toLowerCase()}: about ${t} m² per player (now ${Math.round(cur)}) — ${en.join(", or ")}. ${why.en} A suggestion, not a rule: rules, touches and coaching change it too.`,
    is: `Til að fá ${want.is.toLowerCase()}: um ${t} m² á leikmann (nú ${Math.round(cur)}) — ${is.join(", eða ")}. ${why.is} Tillaga, ekki regla: reglur, snertingar og hvatning breyta líka útkomunni.`,
  };
}
