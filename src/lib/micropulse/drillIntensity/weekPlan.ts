/**
 * The rest of the week before the match, and a drill when it falls short (2026-12-18, roadmap items 2 + 3).
 *
 * Builds on what is already measured, with no new currency:
 *   - the week so far = weekExposure's training running per judged player, in matches of his own match level;
 *   - each planned session still ahead (saved in Build Session for a day after the data and before the match) =
 *     sessionForecast: each drill's measured % of match per minute × planned minutes ÷ 90;
 *   - the week's end = so far + the planned sessions, the same mean-player add for everyone (said as such).
 *
 * Item 3 — when someone would still be under half a match of high-speed running (RUN_SHORT_EQ, the week view's line)
 * after the plan, the rules suggest a drill from the team's own measured library:
 *   - which drills: those that play as running — measured high-speed running ≥ MIXED_HSR_PCT (35%) of match level,
 *     the locomotive/mixed line of stimulus.ts — warm-ups out. Measured 3+ times first (Clubb 2022), then the most
 *     running per minute (fewest minutes for the gap);
 *   - how much: the median gap of the players still under, in minutes of that drill, rounded up to whole sets;
 *   - which day: MD-3, else MD-2 (the running days of the in-season week; MD-4 is the mechanical day, MD-1 too close
 *     to the match). None left → no drill; players who will not start get a top-up after the match (the week view's
 *     own advice).
 * The coach decides: nothing is added by itself, and every yes / no is logged with its reason. Hard movements are
 * shown, never suggested for: the week data never had them short (weekExposure.ts).
 *
 * The cut-offs are MicroPulse's, not from a study. Shown, never judged: never the readiness colour, a load target or
 * a change to the plan on its own. Rules, not AI. Pure; the loader reads.
 */
import { RUN_SHORT_EQ, type Bi } from "./weekExposure";
import { MIXED_HSR_PCT } from "./stimulus";
import { FORECAST_STEADY_RUNS, forecastSession, matchesText, type ForecastItem, type ForecastMeasured } from "./sessionForecast";

export type PlannedSession = { id: string; date: string; name: string; items: ForecastItem[] };
export type CandidateDrill = { id: string; name: string; code: string | null; kind: string; setMin: number | null; measured: ForecastMeasured | null; /** Median minutes a run of it lasted (all sets). */ usualMin?: number | null };

/** More minutes than this of one drill in one session is said to be a lot (MicroPulse's, not a study's). */
export const LOT_OF_MINUTES = 30;
/** Suggestions shown, best first. */
export const MAX_OPTIONS = 3;

export type DrillOption = {
  id: string; name: string; code: string | null;
  sets: number | null; setMin: number | null; minutes: number;
  /** Matches of high-speed running the option adds. */
  run: number;
  /** Players still under after the plan who would reach half a match with it. */
  reach: number;
  runs: number; few: boolean; lot: boolean;
  hsrPct: number;
  /** How long a run of it usually lasted (median, all sets), for a sense of the dose. */
  usualMin: number | null;
};

export type WeekPlanRead = {
  today: string;
  through: string;
  nextMatch: string | null;
  sessions: Array<{ id: string; date: string; name: string; run: number | null; move: number | null; unmeasured: string[] }>;
  players: number;
  before: { median: number; under: number };
  after: { median: number; under: string[] };
  verdict: Bi;
  facts: Bi[];
  suggestion: {
    day: string; md: string | null;
    session: { id: string; name: string } | null;
    gap: number;
    options: DrillOption[];
    counterfactual: Bi;
  } | null;
  /** When no running day is left before the match. */
  note: Bi | null;
  confidence: Bi;
};

const DAY = 86_400_000;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const r2 = (x: number) => Math.round(x * 100) / 100;
const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const wd = (date: string, is: boolean) => {
  const d = new Date(`${date}T00:00:00Z`);
  const names = is ? ["sunnudag", "mánudag", "þriðjudag", "miðvikudag", "fimmtudag", "föstudag", "laugardag"] : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${names[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
};

/** "4 of the 7 still under would reach" / "the one player still under would reach" / "all 3 still under would reach". */
function reachText(reach: number, under: number, is: boolean): string {
  if (is) {
    if (reach === under) return under === 1 ? "næði sá eini sem er enn undir" : `næðu allir ${under} sem eru enn undir`;
    return `${reach === 1 ? "næði 1" : `næðu ${reach}`} af þeim ${under} sem eru enn undir`;
  }
  if (reach === under) return under === 1 ? "the one player still under would reach" : `all ${under} still under would reach`;
  return `${reach} of the ${under} still under would reach`;
}

/** The first day sessions can still be planned for: after the data and not before today. */
export const firstOpenDay = (today: string, through: string) => (addDays(through, 1) > today ? addDays(through, 1) : today);

export function weekPlanRead(a: {
  today: string; through: string; nextMatch: string | null; weekEnd: string;
  players: Array<{ id: string; run: number }>;
  sessions: PlannedSession[];
  candidates: CandidateDrill[];
}): WeekPlanRead | null {
  if (!a.players.length) return null;
  const open = firstOpenDay(a.today, a.through);
  const last = a.nextMatch ? addDays(a.nextMatch, -1) : a.weekEnd;
  const ahead = a.sessions.filter((s) => s.date >= open && s.date <= last).sort((x, y) => x.date.localeCompare(y.date));
  const sessions = ahead.map((s) => {
    const f = forecastSession(s.items);
    return { id: s.id, date: s.date, name: s.name, run: f.run, move: f.move, unmeasured: f.unmeasured };
  });
  const planRun = r2(sessions.reduce((t, s) => t + (s.run ?? 0), 0));
  const runs = a.players.map((p) => p.run);
  const proj = a.players.map((p) => ({ id: p.id, run: r2(p.run + planRun) }));
  const underAfter = proj.filter((p) => p.run < RUN_SHORT_EQ);
  const before = { median: r2(median(runs)), under: runs.filter((x) => x < RUN_SHORT_EQ).length };
  const after = { median: r2(median(proj.map((p) => p.run))), under: underAfter.map((p) => p.id) };
  const n = a.players.length;
  const f = matchesText;
  const matchWord: Bi = a.nextMatch ? { en: `before the match (${wd(a.nextMatch, false)})`, is: `fyrir leik (${wd(a.nextMatch, true)})` } : { en: "by the end of the week", is: "í lok vikunnar" };

  const verdict: Bi = !sessions.length
    ? underAfter.length
      ? { en: `No session is planned yet for the rest of the week; ${underAfter.length} of ${n} players ${underAfter.length === 1 ? "is" : "are"} under half a match of running ${matchWord.en}.`, is: `Engin æfing er plönuð enn það sem eftir er vikunnar; ${underAfter.length} af ${n} leikmönnum eru undir hálfum leik af hlaupum ${matchWord.is}.` }
      : { en: `Every player read already has half a match of running ${matchWord.en}.`, is: `Allir sem eru lesnir hafa þegar hálfan leik af hlaupum ${matchWord.is}.` }
    : underAfter.length
      ? { en: `With the ${sessions.length} planned session${sessions.length === 1 ? "" : "s"}, ${underAfter.length} of ${n} players would still be under half a match of running ${matchWord.en}.`, is: `Með ${sessions.length} ${sessions.length === 1 ? "planaðri æfingu" : "planaðum æfingum"} væru ${underAfter.length} af ${n} leikmönnum enn undir hálfum leik af hlaupum ${matchWord.is}.` }
      : { en: `With the ${sessions.length} planned session${sessions.length === 1 ? "" : "s"}, every player read reaches half a match of running ${matchWord.en}.`, is: `Með ${sessions.length} ${sessions.length === 1 ? "planaðri æfingu" : "planaðum æfingum"} ná allir sem eru lesnir hálfum leik af hlaupum ${matchWord.is}.` };

  const facts: Bi[] = [
    { en: `So far: ${f(before.median, false)} match of running (median player), ${before.under} under half a match. After the plan: about ${f(after.median, false)}.`, is: `Hingað til: ${f(before.median, true)} leikur af hlaupum (miðgildi), ${before.under} undir hálfum leik. Eftir planið: um ${f(after.median, true)}.` },
  ];
  for (const s of sessions) {
    facts.push(s.run == null
      ? { en: `${wd(s.date, false)} — ${s.name}: no drill measured with GPS yet, not counted.`, is: `${wd(s.date, true)} — ${s.name}: engin drilla mæld með GPS enn, telst ekki með.` }
      : { en: `${wd(s.date, false)} — ${s.name}: about ${f(s.run, false)} match of running${s.move != null ? ` · ${f(s.move, false)} of hard movements` : ""}${s.unmeasured.length ? ` (${s.unmeasured.length} drill${s.unmeasured.length === 1 ? "" : "s"} not measured)` : ""}.`, is: `${wd(s.date, true)} — ${s.name}: um ${f(s.run, true)} leikur af hlaupum${s.move != null ? ` · ${f(s.move, true)} af hörðum hreyfingum` : ""}${s.unmeasured.length ? ` (${s.unmeasured.length} ${s.unmeasured.length === 1 ? "drilla" : "drillur"} ekki mæld)` : ""}.` });
  }

  let suggestion: WeekPlanRead["suggestion"] = null;
  let note: Bi | null = null;
  if (underAfter.length) {
    // The running day: MD-3, else MD-2 — still open. Without a match: the first open day.
    const days = a.nextMatch ? [{ d: addDays(a.nextMatch, -3), md: "MD-3" }, { d: addDays(a.nextMatch, -2), md: "MD-2" }] : [{ d: open, md: null }];
    const pick = days.find((x) => x.d >= open && x.d <= last) ?? null;
    if (!pick) {
      note = { en: "No running day is left before the match (MD-3 and MD-2 are past): players who will not start can get a top-up after the match.", is: "Enginn hlaupadagur er eftir fyrir leik (MD-3 og MD-2 liðnir): þeir sem byrja ekki leikinn geta fengið uppbót eftir leik." };
    } else {
      const gap = Math.ceil(median(underAfter.map((p) => RUN_SHORT_EQ - p.run)) * 20) / 20; // to 0.05 match
      const options: DrillOption[] = a.candidates
        .filter((c) => c.kind !== "warmup" && c.measured?.hsrPct != null && c.measured.hsrPct >= MIXED_HSR_PCT && c.measured.runs >= 1)
        .map((c) => {
          const pct = c.measured!.hsrPct as number;
          const need = Math.ceil((gap * 90) / (pct / 100));
          const sets = c.setMin && c.setMin > 0 ? Math.max(1, Math.ceil(need / c.setMin)) : null;
          const minutes = sets != null ? sets * (c.setMin as number) : need;
          const run = r2((pct / 100) * (minutes / 90));
          return {
            id: c.id, name: c.name, code: c.code, sets, setMin: c.setMin, minutes, run,
            reach: underAfter.filter((p) => p.run + run >= RUN_SHORT_EQ).length,
            runs: c.measured!.runs, few: c.measured!.runs < FORECAST_STEADY_RUNS, lot: minutes > LOT_OF_MINUTES, hsrPct: pct,
            usualMin: c.usualMin != null && c.usualMin > 0 ? Math.round(c.usualMin) : null,
          };
        })
        .sort((x, y) => Number(x.few) - Number(y.few) || y.hsrPct - x.hsrPct)
        .slice(0, MAX_OPTIONS);
      const there = ahead.find((s) => s.date === pick.d) ?? null;
      if (options.length) {
        const o = options[0];
        const how = (is: boolean) => (o.sets != null ? `${o.sets}×${o.setMin} ${is ? "mín" : "min"}` : `${o.minutes} ${is ? "mín" : "min"}`);
        suggestion = {
          day: pick.d, md: pick.md, session: there ? { id: there.id, name: there.name } : null, gap, options,
          counterfactual: {
            en: `If ${how(false)} of ${o.code ?? o.name} is added on ${wd(pick.d, false)}${pick.md ? ` (${pick.md})` : ""}, ${reachText(o.reach, underAfter.length, false)} half a match.`,
            is: `Ef ${how(true)} af ${o.code ?? o.name} bætist við á ${wd(pick.d, true)}${pick.md ? ` (${pick.md})` : ""} ${reachText(o.reach, underAfter.length, true)} hálfum leik.`,
          },
        };
      } else {
        note = { en: "No drill in the library has played as running yet (35%+ of match running per minute), so the rules have nothing measured to suggest: tempo runs or a large-sided game on MD-3 would be the place.", is: "Engin drilla í safninu hefur enn spilast sem hlaup (35%+ af hlaupum í leik á mínútu), svo reglurnar hafa ekkert mælt til að stinga upp á: tempóhlaup eða stór leikur á MD-3 væri staðurinn." };
      }
    }
  }

  const unmeasured = sessions.reduce((t, s) => t + s.unmeasured.length, 0);
  const confidence: Bi = n >= 12 && !unmeasured
    ? { en: "Confidence: good — most of the squad read against their own matches, and every planned drill is measured.", is: "Öryggi: gott — flestir lesnir á móti eigin leikjum og allar planaðar drillur mældar." }
    : { en: `Confidence: limited — ${n} players read${unmeasured ? `; ${unmeasured} planned drill${unmeasured === 1 ? "" : "s"} not measured, so the plan's running is a floor` : ""}.`, is: `Öryggi: takmarkað — ${n} leikmenn lesnir${unmeasured ? `; ${unmeasured} ${unmeasured === 1 ? "plönuð drilla" : "planaðar drillur"} ekki mældar, svo hlaup plansins eru lágmark` : ""}.` };

  return { today: a.today, through: a.through, nextMatch: a.nextMatch, sessions, players: n, before, after, verdict, facts, suggestion, note, confidence };
}

export const WEEK_PLAN_METHOD: Bi = {
  en: "So far = each player's high-speed running from this week's training, in matches of his own match level (the training week against the match). Planned = the sessions saved in Build Session for a day after the data and before the match, each drill's measured high-speed running per minute (% of match) × its planned minutes ÷ 90; drills never run with GPS are not counted. The plan's running is added to every player alike (the drill's mean player). Under half a match after the plan → the rules suggest a drill from the team's library that has played as running (35%+ of match running per minute; measured 3+ times first, then the most running per minute), enough whole sets for the median gap, on MD-3 or else MD-2. The coach decides; nothing is added by itself. The lines are MicroPulse's, not from a study. Never the readiness colour.",
  is: "Hingað til = háhraðahlaup hvers leikmanns á æfingum vikunnar, í leikjum á við hann sjálfan (æfingavikan á móti leik). Planað = æfingar vistaðar í Build Session fyrir dag eftir gögnin og fyrir leik; háhraðahlaup hverrar drillu á mínútu (% af leik) × planaðar mínútur ÷ 90; drillur sem aldrei hafa verið keyrðar með GPS teljast ekki með. Hlaupum plansins er bætt eins við alla (meðalleikmaður drillunnar). Undir hálfum leik eftir planið → reglurnar stinga upp á drillu úr safni liðsins sem hefur spilast sem hlaup (35%+ af hlaupum í leik á mínútu; mældar 3+ sinnum fyrst, svo mest hlaup á mínútu), nógu mörg heil sett fyrir miðgildisbilið, á MD-3 eða annars MD-2. Þjálfarinn ákveður; ekkert bætist við sjálfkrafa. Línurnar eru MicroPulse, ekki úr rannsókn. Aldrei readiness-liturinn.",
};
