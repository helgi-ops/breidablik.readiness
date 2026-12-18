/**
 * A planned session in matches, before it is trained (2026-12-18, roadmap item 2: "Drilla í leikjaeiningum fyrir
 * æfingu"). Pure; Build Session gives it the planned drills and minutes, and the week so far when it has one.
 *
 * The same currency as the drill types (stimulus.ts) and the week against the match (weekExposure.ts), so no new rule:
 *   each drill's measured high-speed running per minute as % of the players' own match level (StimulusRead.hsrPct,
 *   the mean of its GPS runs) × the planned minutes ÷ 90 = matches of high-speed running; hard movements the same.
 * Because hsrPct is per minute of the sets (rest not counted), the planned minutes are the minutes of play (sets ×
 * minutes per set). It is the drill's mean player: a player who sits out a set gets less.
 *
 * A drill with no GPS run against match levels is left out and named, so the total is a floor, never a guess.
 * A drill with fewer than STEADY_RUNS runs is counted but said (Clubb 2022: few runs show those days, not the drill).
 *
 * With the week so far (weekExposureRead's so-far read, before the match): each read player's training running so
 * far + this session's running → how many would still be under RUN_SHORT_EQ (half a match). The same mean-player
 * add for everyone — said as such. Shown, never judged: never the readiness colour, a load target or the plan itself.
 * Rules, not AI.
 */
import { RUN_SHORT_EQ, type Bi } from "./weekExposure";
import { STIMULUS_LABEL, type MeasuredStimulus } from "./stimulus";

/** Fewer runs than this: counted, said to be few (same number as the drill page, index.ts STEADY_RUNS). */
export const FORECAST_STEADY_RUNS = 3;

export type ForecastMeasured = { hsrPct: number | null; imaPct: number | null; type: MeasuredStimulus | null; runs: number };

export type ForecastItem = {
  key: string;
  name: string;
  /** Planned minutes of play for a player (sets × minutes per set). */
  minutes: number | null;
  /** The drill's measured read (IntensityDrill.measured); null/undefined = never run with GPS against match levels. */
  measured: ForecastMeasured | null | undefined;
};

export type ItemForecast = {
  key: string;
  name: string;
  minutes: number | null;
  /** Matches of high-speed running / hard movements this drill gives at the planned minutes (null = not measured). */
  run: number | null;
  move: number | null;
  type: MeasuredStimulus | null;
  runs: number;
  few: boolean;
};

export type WeekSoFar = {
  /** Last day already in the week's data. */
  through: string;
  nextMatch: string | null;
  /** Training running so far, in matches, for each player the week read judges. */
  runs: number[];
};

export type SessionForecast = {
  items: ItemForecast[];
  /** Sum over the measured drills (null = no drill measured). */
  run: number | null;
  move: number | null;
  measuredMin: number;
  plannedMin: number;
  unmeasured: string[];
  verdict: Bi | null;
  facts: Bi[];
  confidence: Bi | null;
  /** After this session, against the week so far (null = no week read, or the session is not ahead of it). */
  week: { before: number; after: number; underBefore: number; underAfter: number; players: number } | null;
};

export const FORECAST_CITATIONS = ["Malone 2018 (high-speed running exposure)", "Bok et al. 2026 (match running is context, not fitness)", "Clubb 2022 (few runs)"];

const r2 = (x: number) => Math.round(x * 100) / 100;
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** "0.4" / "0,4"; under 0.05 but above 0 = "< 0.1". */
export function matchesText(x: number | null, is: boolean): string {
  if (x == null) return "–";
  if (x > 0 && x < 0.05) return is ? "< 0,1" : "< 0.1";
  const s = x.toFixed(1);
  return is ? s.replace(".", ",") : s;
}

export function forecastItem(it: ForecastItem): ItemForecast {
  const m = it.measured;
  const min = it.minutes != null && it.minutes > 0 ? it.minutes : null;
  const eq = (pct: number | null | undefined) => (min != null && pct != null ? r2((pct / 100) * (min / 90)) : null);
  return {
    key: it.key, name: it.name, minutes: min,
    run: m ? eq(m.hsrPct) : null,
    move: m ? eq(m.imaPct) : null,
    type: m?.type ?? null,
    runs: m?.runs ?? 0,
    few: !!m && m.runs < FORECAST_STEADY_RUNS,
  };
}

export function forecastSession(input: ForecastItem[], opts: { sessionDate?: string | null; week?: WeekSoFar | null } = {}): SessionForecast {
  const items = input.map(forecastItem);
  const withRun = items.filter((i) => i.run != null);
  const withMove = items.filter((i) => i.move != null);
  const run = withRun.length ? r2(withRun.reduce((a, i) => a + (i.run as number), 0)) : null;
  const move = withMove.length ? r2(withMove.reduce((a, i) => a + (i.move as number), 0)) : null;
  const plannedMin = items.reduce((a, i) => a + (i.minutes ?? 0), 0);
  const measuredMin = withRun.reduce((a, i) => a + (i.minutes ?? 0), 0);
  const unmeasured = items.filter((i) => i.run == null && (i.minutes ?? 0) > 0).map((i) => i.name);
  const out: SessionForecast = { items, run, move, measuredMin, plannedMin, unmeasured, verdict: null, facts: [], confidence: null, week: null };
  if (run == null) return out;

  const f = matchesText;
  out.verdict = move != null
    ? { en: `This session gives about ${f(run, false)} match of high-speed running and ${f(move, false)} of hard movements.`, is: `Þessi æfing gefur um ${f(run, true)} leik af háhraðahlaupum og ${f(move, true)} af hörðum hreyfingum.` }
    : { en: `This session gives about ${f(run, false)} match of high-speed running.`, is: `Þessi æfing gefur um ${f(run, true)} leik af háhraðahlaupum.` };

  // Where it comes from: the biggest share of each side.
  const top = (k: "run" | "move") => [...items].filter((i) => (i[k] ?? 0) > 0).sort((a, b) => (b[k] as number) - (a[k] as number))[0];
  const tr = top("run"), tm = top("move");
  if (tr && tm && tr.key === tm.key) out.facts.push({ en: `Most of both comes from ${tr.name} (${f(tr.run, false)} running · ${f(tr.move, false)} movement).`, is: `Mest af hvoru tveggja kemur úr ${tr.name} (${f(tr.run, true)} hlaup · ${f(tr.move, true)} hreyfingar).` });
  else {
    const parts: Bi[] = [];
    if (tr) parts.push({ en: `running from ${tr.name} (${f(tr.run, false)})`, is: `hlaupin úr ${tr.name} (${f(tr.run, true)})` });
    if (tm) parts.push({ en: `hard movements from ${tm.name} (${f(tm.move, false)})`, is: `hörðu hreyfingarnar úr ${tm.name} (${f(tm.move, true)})` });
    if (parts.length) out.facts.push({ en: `Most of the ${parts.map((p) => p.en).join("; ")}.`, is: `Mest af ${parts.map((p) => p.is).join("; ")}.` });
  }

  // The week so far, when the session is still ahead of the week's data and before the match.
  const w = opts.week, day = opts.sessionDate ?? null;
  const ahead = !!w && !!day && day > w.through && (!w.nextMatch || day < w.nextMatch);
  if (w && ahead && w.runs.length) {
    const before = median(w.runs) as number;
    const after = median(w.runs.map((x) => x + run)) as number;
    const underBefore = w.runs.filter((x) => x < RUN_SHORT_EQ).length;
    const underAfter = w.runs.filter((x) => x + run < RUN_SHORT_EQ).length;
    out.week = { before: r2(before), after: r2(after), underBefore, underAfter, players: w.runs.length };
    out.facts.push(underAfter
      ? { en: `The week so far: ${f(before, false)} match of running (median player); with this session about ${f(after, false)}. ${underAfter} of ${w.runs.length} would still be under half a match before the match.`, is: `Vikan hingað til: ${f(before, true)} leikur af hlaupum (miðgildi); með þessari æfingu um ${f(after, true)}. ${underAfter} af ${w.runs.length} væru enn undir hálfum leik fyrir leik.` }
      : { en: `The week so far: ${f(before, false)} match of running (median player); with this session about ${f(after, false)} — everyone read at half a match or more${underBefore ? ` (${underBefore} under it now)` : ""}.`, is: `Vikan hingað til: ${f(before, true)} leikur af hlaupum (miðgildi); með þessari æfingu um ${f(after, true)} — allir sem eru lesnir í hálfum leik eða meira${underBefore ? ` (${underBefore} undir því núna)` : ""}.` });
  }

  if (unmeasured.length) {
    const left = Math.round(plannedMin - measuredMin);
    out.facts.push({ en: `${left} of ${Math.round(plannedMin)} min have no GPS run yet (${unmeasured.join(", ")}) and are not counted, so this is a floor.`, is: `${left} af ${Math.round(plannedMin)} mín eiga enga GPS-keyrslu enn (${unmeasured.join(", ")}) og teljast ekki með, svo þetta er lágmark.` });
  }

  const few = withRun.filter((i) => i.few).map((i) => i.name);
  const share = plannedMin > 0 ? measuredMin / plannedMin : 0;
  out.confidence = share >= 0.8 && !few.length
    ? { en: "Confidence: good — the drills were measured 3+ times with GPS against the players' own matches.", is: "Öryggi: gott — drillurnar mældar 3+ sinnum með GPS á móti eigin leikjum leikmanna." }
    : { en: `Confidence: limited — ${few.length ? `${few.join(", ")} run fewer than 3 times` : ""}${few.length && share < 0.8 ? "; " : ""}${share < 0.8 ? `${Math.round(share * 100)}% of the minutes measured` : ""}.`, is: `Öryggi: takmarkað — ${few.length ? `${few.join(", ")} keyrð færri en 3 sinnum` : ""}${few.length && share < 0.8 ? "; " : ""}${share < 0.8 ? `${Math.round(share * 100)}% mínútnanna mæld` : ""}.` };
  return out;
}

/** "≈ 0.2 match running · 0.6 movement" for a session row (null when the drill is not measured). */
export function itemLine(i: ItemForecast, is: boolean): string | null {
  if (i.run == null) return null;
  const run = is ? `${matchesText(i.run, true)} leikur hlaup` : `${matchesText(i.run, false)} match running`;
  const move = i.move == null ? "" : is ? ` · ${matchesText(i.move, true)} hreyfingar` : ` · ${matchesText(i.move, false)} movement`;
  const type = i.type ? ` · ${is ? STIMULUS_LABEL[i.type].is : STIMULUS_LABEL[i.type].en}` : "";
  return `≈ ${run}${move}${type}${i.few ? (is ? " (fáar keyrslur)" : " (few runs)") : ""}`;
}

export const FORECAST_METHOD: Bi = {
  en: "Each drill's high-speed running (speed bands 5 + 6) per minute as a % of the players' own match level — the mean of its GPS runs, the same number as the Drill intensity page — times the planned minutes of play, divided by 90 = matches of high-speed running. Hard movements (accelerations, braking and turns of medium and high intensity) the same way. Planned minutes = sets × minutes per set (rest not counted). It is the drill's mean player: a player who sits out a set gets less. Drills never run with GPS are left out and named, so the total is a floor. The week line adds this session to each read player's training so far; half a match before the match is the line the week view uses. The lines are MicroPulse's, not from a study. Shown, never the readiness colour or the plan.",
  is: "Háhraðahlaup hverrar drillu (hraðabönd 5 + 6) á mínútu sem % af eigin leik leikmanna — meðaltal GPS-keyrslna hennar, sama tala og á síðunni Drillu-ákefð — sinnum planaðar spilamínútur, deilt með 90 = leikir af háhraðahlaupum. Harðar hreyfingar (hraðaaukningar, hemlanir og snúningar af miðlungs og mikilli ákefð) á sama hátt. Planaðar mínútur = sett × mínútur á sett (hvíld ekki talin). Þetta er meðalleikmaður drillunnar: sá sem situr hjá í setti fær minna. Drillur sem aldrei hafa verið keyrðar með GPS teljast ekki með og eru nefndar, svo heildin er lágmark. Vikulínan leggur þessa æfingu við æfingar hvers lesins leikmanns hingað til; hálfur leikur fyrir leik er línan sem vikusýnin notar. Línurnar eru MicroPulse, ekki úr rannsókn. Sýnt, aldrei readiness-liturinn eða planið.",
};
