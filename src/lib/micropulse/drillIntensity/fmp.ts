/**
 * The movement in a drill, from Catapult's Football Movement Profile (2026-12-16, approved by the coach: shown beside
 * the type, never judged). Two bands are sent per period: fast running in a line (Running High) and sharp speed changes
 * and turns (Dynamic High), in seconds; the medium bands come empty per period, so there is no full profile here.
 * Read as the type is (stimulus.ts): the same players (rested sets left out), each against his own matches of 45+ min —
 * the squad's median when he has fewer than three with a movement reading — and the mean of their %.
 *
 * The type is never read from this. The vendor's classification; no study gives drill limits for it, so the only
 * question asked is whether its running falls on the same side of the type's own lines. Pure.
 */
import { restingKeys, type DrillLoadRow } from "@/lib/micropulse/drillReport";
import { MIN_FMP_PLAYERS } from "@/lib/micropulse/sessionEnough";
import { LOCO_HSR_PCT, MIXED_HSR_PCT, RATE_LOOKBACK_DAYS, RATE_MIN_MATCHES, type Bi, type MatchRateIndex, type MatchRateRow, type MeasuredStimulus, type StimulusRead } from "./stimulus";

/** On two sides of a line but within this many points of each other, the two readings count as the same (MicroPulse's
 *  choice, December 2026). The same distance is what "more than the high-speed running shows" needs. */
export const FMP_NEAR_POINTS = 15;
/** Sharp movement at or above this % of the match is said to be above it (the same 10% as elsewhere in why.ts). */
export const FMP_ABOVE_PCT = 110;
/** … and under this % to be below it. */
export const FMP_BELOW_PCT = 90;

type Band = { drill: number; match: number; pct: number };
export type FmpRead = { run: Band | null; dyn: Band | null; players: number };

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const median = (xs: number[]) => { const v = [...xs].sort((a, b) => a - b), m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

type Key = "fmpRun" | "fmpDyn";
/** Seconds per match minute before `date` (summed ÷ summed minutes); null under RATE_MIN_MATCHES matches with a reading. */
function ownRate(rows: ReadonlyArray<MatchRateRow> | undefined, key: Key, date: string): number | null {
  if (!rows) return null;
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - RATE_LOOKBACK_DAYS);
  const from = d.toISOString().slice(0, 10);
  const xs = rows.filter((r) => r.date < date && r.date >= from && r[key] != null);
  const min = xs.reduce((s, r) => s + r.minutes, 0);
  const v = xs.length >= RATE_MIN_MATCHES && min > 0 ? xs.reduce((s, r) => s + (r[key] as number), 0) / min : null;
  return v != null && v > 0 ? v : null;
}

/** One run (its own rows) against the players' matches. Null under MIN_FMP_PLAYERS players with a reading. */
export function fmpRead(rows: ReadonlyArray<DrillLoadRow>, date: string, idx: MatchRateIndex): FmpRead | null {
  const resting = restingKeys(rows);
  const per = new Map<string, { min: number; fmpRun: number; fmpDyn: number }>();
  for (const r of rows) {
    if (resting.has(`${r.period_norm}|${r.player_id}`)) continue;
    const min = num(r.duration_min), run = num(r.fmp_running_high_s), dyn = num(r.fmp_dynamic_high_s);
    if (min == null || !(min > 0) || run == null || dyn == null) continue;
    const a = per.get(r.player_id) ?? { min: 0, fmpRun: 0, fmpDyn: 0 };
    a.min += min; a.fmpRun += run; a.fmpDyn += dyn;
    per.set(r.player_id, a);
  }
  if (per.size < MIN_FMP_PLAYERS) return null;
  let players = 0;
  const band = (key: Key): Band | null => {
    const own = [...idx.values()].map((m) => ownRate(m, key, date)).filter((v): v is number => v != null);
    const squad = own.length >= RATE_MIN_MATCHES ? median(own) : null;
    const read = [...per].map(([p, a]) => ({ rate: a[key] / a.min, ref: ownRate(idx.get(p), key, date) ?? squad })).filter((x): x is { rate: number; ref: number } => x.ref != null);
    if (read.length < MIN_FMP_PLAYERS) return null;
    players = Math.max(players, read.length);
    return { drill: mean(read.map((x) => x.rate)), match: mean(read.map((x) => x.ref)), pct: Math.round(mean(read.map((x) => (x.rate / x.ref) * 100))) };
  };
  const run = band("fmpRun"), dyn = band("fmpDyn");
  return run || dyn ? { run, dyn, players } : null;
}

const side = (pct: number) => (pct >= LOCO_HSR_PCT ? 2 : pct >= MIXED_HSR_PCT ? 1 : 0);

/** The line in the explanation: both numbers, whether the running agrees with the type, and what it adds. */
export function fmpText(m: FmpRead, s: StimulusRead, label: (t: MeasuredStimulus, l: "en" | "is") => string): Bi | null {
  if (!m.run || !m.dyn || !s.type || s.hsrPct == null) return null;
  const f = (n: number, l: "en" | "is") => { const x = n.toFixed(1); return l === "is" ? x.replace(".", ",") : x; };
  const r = m.run.pct, d = m.dyn.pct, h = s.hsrPct, type = s.type;
  const en: string[] = [
    `Catapult's movement sensor: ${f(m.run.drill, "en")} s a minute of fast running in a line, ${r}% of the players' match level, and ${f(m.dyn.drill, "en")} s of sharp speed changes and turns, ${d}%.`,
  ];
  const is: string[] = [
    `Hreyfiskynjari Catapult: ${f(m.run.drill, "is")} sek. á mínútu af hröðu hlaupi í beinni línu, ${r}% af leikstigi leikmannanna, og ${f(m.dyn.drill, "is")} sek. af snörpum hraðabreytingum og stefnubreytingum, ${d}%.`,
  ];
  const near = Math.abs(r - h) <= FMP_NEAR_POINTS;
  if ((side(r) === side(h) || near) && (type === "mechanical" || type === "light")) {
    // Little running is half of these two types; the sharp movement is the other half.
    const T = (l: "en" | "is") => label(type, l);
    const how = d >= FMP_ABOVE_PCT ? "above" : d < FMP_BELOW_PCT ? "below" : "about";
    if (type === "mechanical") {
      en.push(how === "above" ? `Little fast running and more sharp movement than in a match: that supports ${T("en")}.`
        : how === "below" ? `The little fast running fits ${T("en")}, but the sharp movement was below a match: many of the starts and stops were likely gentle.`
        : `The little fast running fits ${T("en")}; the sharp movement was about the same as in a match.`);
      is.push(how === "above" ? `Lítið af hröðum hlaupum og meira af snörpum hreyfingum en í leik: það styður gerðina „${T("is")}“.`
        : how === "below" ? `Lítið af hröðum hlaupum passar við „${T("is")}“, en snörpu hreyfingarnar voru minni en í leik: margar hraðanirnar og stoppin voru líklega væg.`
        : `Lítið af hröðum hlaupum passar við „${T("is")}“; snörpu hreyfingarnar voru álíka og í leik.`);
    } else {
      en.push(how === "above" ? `The little fast running fits ${T("en")}, but the sharp movement was above a match, so it was harder than the type says.`
        : `Little fast running and no more sharp movement than in a match: that supports ${T("en")}.`);
      is.push(how === "above" ? `Lítið af hröðum hlaupum passar við „${T("is")}“, en snörpu hreyfingarnar voru meiri en í leik, svo drillið var erfiðara en gerðin segir.`
        : `Lítið af hröðum hlaupum og ekki meira af snörpum hreyfingum en í leik: það styður gerðina „${T("is")}“.`);
    }
  } else if (side(r) === side(h) || near) {
    en.push(`The running supports ${label(type, "en")}.`);
    is.push(`Hlaupin styðja gerðina „${label(type, "is")}“.`);
  } else if (r > h) {
    en.push(`The running points to more running than ${label(type, "en")} says.`);
    is.push(`Hlaupin benda til meira hlaupaálags en gerðin „${label(type, "is")}“ segir.`);
  } else {
    en.push(`The running points to less running than ${label(type, "en")} says.`);
    is.push(`Hlaupin benda til minna hlaupaálags en gerðin „${label(type, "is")}“ segir.`);
  }
  if (r - h > FMP_NEAR_POINTS) {
    en.push(`It is more than the high-speed running shows (${h}%), so part of the hard running was likely below high-speed pace.`);
    is.push(`Þau eru meiri en háhraðahlaupin sýna (${h}%), svo hluti af hörðu hlaupunum var líklega undir háhraða.`);
  }
  if (d >= FMP_ABOVE_PCT && (type === "locomotive" || type === "mixed")) {
    en.push("The sharp movement was above a match too, so it was not running alone.");
    is.push("Snörpu hreyfingarnar voru líka meiri en í leik, svo þetta var ekki bara hlaup.");
  }
  en.push("Shown only: it does not count in the type.");
  is.push("Aðeins sýnt: þetta telur ekki í gerðinni.");
  return { en: en.join(" "), is: is.join(" ") };
}
