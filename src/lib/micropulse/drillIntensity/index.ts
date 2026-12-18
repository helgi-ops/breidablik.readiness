/**
 * Drill intensity — drill against drill (2026-12-11). Every drill the team has run with GPS, with its measured
 * intensity per player per minute: the mean of its runs, so a 4-minute game and a 20-minute game read side by side.
 *
 * A run = one day's periods tied to the drill, read by the drill report engine (the same numbers as that day's
 * Post-Training report and the SSG page): a set = the mean per player who took part, the drill = its sets added up,
 * per minute = those totals ÷ the minutes of the sets (rest between sets is not counted). The drill's number = the mean
 * of its runs, each run weighing the same. Player Load per metre = load ÷ distance of each run, then the mean.
 *
 * Shown, never judged: no colour, no target and never the readiness colour. Rules, not AI. Pure; the loader reads.
 */
import { transferAreasOf } from "@/lib/micropulse/pitchSession/ssgPitch";
import {
  buildDrillReport, PER_MIN_DIGITS, PER_MIN_METRICS, restingKeys, SET_CHANGE_PCT,
  type DrillLoadRow, type LibDrill, type PerMinMetric,
} from "@/lib/micropulse/drillReport";

import {
  indexMatchRates, meanStimulus, pitchFix, plannedStimulus, STIMULUS_LABEL, stimulusHitRate, stimulusOfRows, stimulusVerdict,
  type MatchRateRow, type PlannedStimulus, type StimulusHitRate, type StimulusRead,
} from "./stimulus";

export type Bi = { en: string; is: string };

/** The per-minute metrics plus Player Load per metre. */
export type IntensityMetric = PerMinMetric | "plPerM";
export const INTENSITY_METRICS: readonly IntensityMetric[] = [...PER_MIN_METRICS, "plPerM"];
export const INTENSITY_DIGITS: Record<IntensityMetric, number> = { ...PER_MIN_DIGITS, plPerM: 3 };
/** Fewer runs than this and the drill's number is one or two days, not what it usually gives. */
export const STEADY_RUNS = 3;

export type IntensityKind = "ssg" | "possession" | "running" | "warmup" | "other";

/** A library drill as this page needs it. */
export type IntensityLib = LibDrill & {
  drill_format?: string | null;
  diagram_url?: string | null;
  /** The library's planned type (mechanical / mixed / locomotive / technical). */
  stimulus_type?: string | null;
};
export type IntensityRow = DrillLoadRow & { session_date: string };

/** A set against the player's own match peak of about the same length, in % (100 = as hard as his hardest
 *  minutes of that length in a match). */
export type PeakRead = {
  pl: number | null;
  dist: number | null;
  /** Players with a match peak to read against. */
  players: number;
  /** Players in the run without one (no match of 45+ min in the year before). */
  missing: number;
  /** Median matches each player's peak is the median of. */
  matches: number;
  /** The peak windows used (1, 3 or 5 min), by set length. */
  windows: number[];
};

export type IntensityRun = {
  date: string;
  min: number | null;
  players: number;
  sets: number;
  pm: Record<IntensityMetric, number | null>;
  /** Against each player's own match peak (null = no match peaks to read against). */
  peak?: PeakRead | null;
  /** What type it played as, against each player's own match level (stimulus.ts; null = no match levels). */
  stimulus?: StimulusRead | null;
};

export type IntensityDrill = {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  kind: IntensityKind;
  lengthM: number | null;
  widthM: number | null;
  areaPerPlayer: number | null;
  /** Areas of that size with a run across between them (null = one area). */
  transferAreas?: number | null;
  /** The library's format text ("9v9+3"), for the pitch suggestion's players. */
  drillFormat?: string | null;
  diagramUrl: string | null;
  runs: IntensityRun[];
  lastDate: string;
  /** Median minutes per player in a run (the sets added up). */
  minPerRun: number | null;
  /** Median players in a run. */
  players: number | null;
  /** Mean of the runs, per player per minute (plPerM: per metre). */
  avg: Record<IntensityMetric, number | null>;
  /** Lowest and highest load per minute over the runs (two runs or more). */
  plRange: { lo: number; hi: number } | null;
  /** Mean over the runs of % of the players' own match peak (null = none of its runs has match peaks). */
  peakAvg: { pl: number | null; dist: number | null; runs: number } | null;
  /** What it is meant to give (library type, else its pitch size). */
  planned: PlannedStimulus | null;
  /** What it gave: the mean of its runs, classified (null = no run with match levels). */
  measured: (StimulusRead & { runs: number }) | null;
  /** Planned → played, in words; asPlanned null when there is nothing to compare. */
  stimulusRead: { text: Bi; asPlanned: boolean | null } | null;
  /** How often it gave the planned type, run by run (null = no typed run). */
  hitRate: StimulusHitRate | null;
  /** When the runs missed the planned type: the pitch that would more likely give it (a suggestion). */
  pitchFix: Bi | null;
};

export type DrillIntensity = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  drills: IntensityDrill[];
  method: Bi;
  totalRuns: number;
  /** Runs left out because their periods were tied by order (a guess). */
  guessedRuns: number;
};

/** "10v10+GK High-speed running (MicroPulse SSG guide; Riboli 2020; estimated)" → without the bracket at the end. */
export const shortDrillName = (name: string): string => name.replace(/\s*\([^()]*\)\s*$/, "").trim() || name;

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const round = (n: number, digits: number) => { const f = 10 ** digits; return Math.round(n * f) / f; };
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmt = (n: number, digits: number, lang: "en" | "is") => { const s = n.toFixed(digits); return lang === "is" ? s.replace(".", ",") : s; };

function kindOf(category: string | null | undefined, warmup: boolean): IntensityKind {
  if (warmup || category === "warmup") return "warmup";
  if (category === "ssg" || category === "possession" || category === "running") return category;
  return "other";
}

export const INTENSITY_METHOD: Bi = {
  en: `A run is one day's Catapult periods tied to the drill (by its code, by its name from Build Session, or by hand; periods tied only by their order are a guess and left out). Goalkeepers are left out: a drill's intensity is what it gives the outfield players. A set is the mean per player who played it (a player far below the group in a set — the other half of a rotation, a sub waiting — rests in it and is left out of it); a run is its sets added up. Per minute = those totals ÷ the minutes of the sets, per player, so rest between sets is not counted and a short drill reads fairly against a long one. The drill's number is the mean of its runs, each run weighing the same. High-speed running = speed bands 5 + 6, sprint = band 6, accelerations, braking and changes of direction = Catapult's IMA counts. Player Load per metre = load ÷ distance in each run, then the mean: it rises when there is a lot of turning, braking and contact for the ground covered, and it rose on smaller pitches together with the IMA counts (Green et al. 2023, Sci Med Footb 7(1):15–24). The same standardised game can read quite differently from one run to the next — high-speed running most of all (CV 51–103% in 11v11, 10v10 and 7v7+6), and distance and Player Load also vary a lot within a player, per minute too (Clubb, Towlson & Barrett 2022, PLoS One 17(1):e0262274) — so a drill with one or two runs shows what happened those days, not what it usually gives. Numbers compare within this system only (same units, same thresholds), never with another vendor or a study's players. Against the match peak: each set's load and distance per minute, per player, ÷ that player's own hardest minutes of about the same length in a match (Catapult's 1-, 3- and 5-minute peaks; a set under 2 min is read against 1 min, under 4 min against 3 min, longer against 5 min — the longest Catapult sends), the median of his matches of 45+ minutes in the year before the day; then the mean of the players. Comparing a game with the most demanding passages of a match of the same length follows Martín-García et al. 2019 (Biol Sport 36(2):171–180) and de Dios-Álvarez et al. 2024 (Biol Sport 41(1):95–106). Players without such a match are left out and counted. Shown, not judged: there is no target per drill.`,
  is: `Keyrsla er Catapult-kaflar eins dags sem eru tengdir drillinu (með kóða, með heiti úr Build Session eða handvirkt; kaflar sem eru aðeins tengdir eftir röð eru ágiskun og ekki með). Markmenn eru ekki taldir með: ákefð drillu er það sem hún gefur útileikmönnum. Sett er meðaltal á hvern leikmann sem spilaði það (leikmaður langt undir hópnum í setti — hinn helmingur skiptingar, varamaður sem bíður — hvílir í því og er ekki með); keyrslan er summa settanna. Á mínútu = þessar summur ÷ mínútur settanna, á leikmann, svo hvíld milli setta telst ekki með og stutt drill ber sig sanngjarnt saman við langt. Tala drillsins er meðaltal keyrslnanna, hver keyrsla vegur jafnt. Háhraðahlaup = hraðabönd 5 + 6, sprettir = band 6, hraðaaukningar, hemlanir og stefnubreytingar = IMA-talningar Catapult. Player Load á metra = álag ÷ vegalengd í hverri keyrslu, svo meðaltalið: það hækkar þegar mikið er um snúninga, hemlanir og návígi miðað við vegalengdina, og það hækkaði á minni völlum ásamt IMA-talningunum (Green o.fl. 2023, Sci Med Footb 7(1):15–24). Sama staðlaða spilið getur komið mjög ólíkt út milli keyrslna — háhraðahlaup mest (CV 51–103% í 11v11, 10v10 og 7v7+6), og vegalengd og Player Load sveiflast líka mikið hjá sama leikmanni, líka á mínútu (Clubb, Towlson og Barrett 2022, PLoS One 17(1):e0262274) — svo drill með eina eða tvær keyrslur sýnir hvað gerðist þá daga, ekki hvað það gefur að jafnaði. Tölurnar eru bornar saman innan þessa kerfis eingöngu (sömu einingar, sömu þröskuldar), aldrei við annan framleiðanda eða leikmenn rannsóknar. Miðað við toppkafla í leik: álag og vegalengd hvers setts á mínútu, á leikmann, ÷ erfiðustu mínútur sama leikmanns í leik, álíka langar (1, 3 og 5 mínútna toppar Catapult; sett undir 2 mín. er borið við 1 mín., undir 4 mín. við 3 mín., lengra við 5 mín. — lengsta sem Catapult sendir), miðgildi leikja hans með 45+ mínútur árið á undan deginum; svo meðaltal leikmannanna. Að bera spil saman við erfiðustu kafla leiks af sömu lengd fylgir Martín-García o.fl. 2019 (Biol Sport 36(2):171–180) og de Dios-Álvarez o.fl. 2024 (Biol Sport 41(1):95–106). Leikmenn án slíks leiks eru ekki með og taldir. Sýnt, ekki dæmt: ekkert markmið er fyrir hvert drill.`,
};

/** Every drill with GPS runs, drill against drill. */
export function buildDrillIntensity(args: { drills: IntensityLib[]; rows: IntensityRow[]; peaks?: MatchPeak[]; rates?: MatchRateRow[] }): DrillIntensity {
  const lib = new Map(args.drills.map((d) => [d.id, d]));
  const byDate = new Map<string, IntensityRow[]>();
  // Periods tied by order are the Post-Training report's guess, not a tie — they stay out of the comparison.
  const guessed = new Set<string>();
  for (const r of args.rows) {
    if (!r.drill_id || !lib.has(r.drill_id)) continue;
    if (r.matched_by === "order") { guessed.add(`${r.session_date}::${r.drill_id}`); continue; }
    const xs = byDate.get(r.session_date) ?? [];
    xs.push(r);
    byDate.set(r.session_date, xs);
  }
  const peaks = args.peaks?.length ? indexPeaks(args.peaks) : null;
  const rates = args.rates?.length ? indexMatchRates(args.rates) : null;

  const runsOf = new Map<string, { runs: IntensityRun[]; warmup: boolean }>();
  for (const [date, rows] of byDate) {
    const rep = buildDrillReport({ sessionDate: date, rows, drills: args.drills, plan: null, players: [] });
    for (const u of rep.units) {
      if (!u.drillId || !lib.has(u.drillId)) continue;
      const pl = u.m.pl, dist = u.m.dist;
      const pm: Record<IntensityMetric, number | null> = { ...u.pm, plPerM: pl != null && dist != null && dist > 0 ? pl / dist : null };
      const acc = runsOf.get(u.drillId) ?? { runs: [], warmup: false };
      const notWarmup = kindOf(lib.get(u.drillId)?.category, u.warmup) !== "warmup";
      const own = rows.filter((r) => r.drill_id === u.drillId);
      const peak = peaks && notWarmup ? peakOfRun(own, date, peaks) : null;
      const stimulus = rates && notWarmup ? stimulusOfRows(own, date, rates) : null;
      acc.runs.push({ date, min: u.m.min, players: u.players, sets: u.sets.length, pm, peak, stimulus });
      acc.warmup = acc.warmup || u.warmup;
      runsOf.set(u.drillId, acc);
    }
  }

  const drills: IntensityDrill[] = [];
  for (const [id, { runs, warmup }] of runsOf) {
    const d = lib.get(id) as IntensityLib;
    runs.sort((a, b) => (a.date < b.date ? 1 : -1));
    const avg = {} as Record<IntensityMetric, number | null>;
    for (const k of INTENSITY_METRICS) {
      const m = mean(runs.map((r) => r.pm[k]).filter((v): v is number => v != null));
      avg[k] = m == null ? null : round(m, INTENSITY_DIGITS[k] + 1);
    }
    const pls = runs.map((r) => r.pm.pl).filter((v): v is number => v != null);
    const mins = runs.map((r) => r.min).filter((v): v is number => v != null && v > 0);
    const len = num(d.field_length_m), wid = num(d.field_width_m);
    const planned = warmup ? null : plannedStimulus(d);
    const measured = warmup ? null : meanStimulus(runs.map((r) => r.stimulus));
    drills.push({
      id, name: d.drill_name, code: d.drill_code, category: d.category ?? null, kind: kindOf(d.category, warmup),
      lengthM: len, widthM: wid, areaPerPlayer: num(d.area_per_player_m2), transferAreas: transferAreasOf(d.transfer_areas), drillFormat: d.drill_format ?? null, diagramUrl: d.diagram_url ?? null,
      runs, lastDate: runs[0].date,
      minPerRun: mins.length ? round(median(mins) as number, 1) : null,
      players: runs.length ? Math.round(median(runs.map((r) => r.players)) as number) : null,
      avg,
      plRange: pls.length >= 2 ? { lo: round(Math.min(...pls), 1), hi: round(Math.max(...pls), 1) } : null,
      peakAvg: (() => {
        const pr = runs.map((r) => r.peak).filter((x): x is PeakRead => !!x);
        if (!pr.length) return null;
        const m = (k: "pl" | "dist") => { const v = mean(pr.map((x) => x[k]).filter((y): y is number => y != null)); return v == null ? null : Math.round(v); };
        return { pl: m("pl"), dist: m("dist"), runs: pr.length };
      })(),
      planned, measured, stimulusRead: stimulusVerdict(planned, measured),
      hitRate: warmup ? null : stimulusHitRate(planned, runs),
      pitchFix: warmup ? null : pitchFix(planned, measured, d),
    });
  }
  drills.sort((a, b) => (b.avg.pl ?? -1) - (a.avg.pl ?? -1) || a.name.localeCompare(b.name));

  const totalRuns = drills.reduce((s, d) => s + d.runs.length, 0);
  const days = byDate.size;
  // The verdict and facts read the drills, not the warm-ups.
  const main = drills.filter((d) => d.kind !== "warmup");
  const label = (d: IntensityDrill) => `${d.code ? `${d.code} ` : ""}${shortDrillName(d.name)}`;
  const top = (k: IntensityMetric, xs: IntensityDrill[] = main) => {
    const has = xs.filter((d) => d.avg[k] != null);
    if (!has.length) return null;
    const s = [...has].sort((a, b) => (b.avg[k] as number) - (a.avg[k] as number));
    return { hi: s[0], lo: s[s.length - 1], n: has.length };
  };
  const v = (d: IntensityDrill, k: IntensityMetric, lang: "en" | "is") => fmt(d.avg[k] as number, INTENSITY_DIGITS[k], lang);

  let verdict: Bi;
  const facts: Bi[] = [];
  const pl = top("pl");
  if (!drills.length) {
    verdict = { en: "No drill has GPS load tied to it yet.", is: "Ekkert drill er komið með GPS-álag enn." };
    facts.push({
      en: "Name the periods in OpenField with the drill's code (“M07 L1”, “M07 L2” …), build the session in Build Session, or tie the periods by hand on the Post-Training report — the load then comes in per drill.",
      is: "Nefndu kaflana í OpenField með kóða drillsins („M07 L1“, „M07 L2“ …), settu æfinguna upp í Build Session eða tengdu kaflana handvirkt í æfingaskýrslunni — þá kemur álagið inn á hvert drill.",
    });
  } else if (!pl) {
    verdict = {
      en: `${drills.length} ${drills.length === 1 ? "drill has" : "drills have"} GPS load from ${totalRuns} ${totalRuns === 1 ? "run" : "runs"}, but only warm-ups or no minutes to read per minute.`,
      is: `${drills.length} ${drills.length === 1 ? "drill er" : "drill eru"} með GPS-álag úr ${totalRuns} ${totalRuns === 1 ? "keyrslu" : "keyrslum"}, en aðeins upphitun eða engar mínútur til að lesa á mínútu.`,
    };
  } else if (pl.n === 1) {
    verdict = {
      en: `One drill with GPS load per minute so far: ${label(pl.hi)}, load ${v(pl.hi, "pl", "en")} per minute.`,
      is: `Eitt drill með GPS-álag á mínútu enn: ${label(pl.hi)}, álag ${v(pl.hi, "pl", "is")} á mínútu.`,
    };
  } else {
    verdict = {
      en: `Highest load per minute: ${label(pl.hi)} (${v(pl.hi, "pl", "en")}); lowest: ${label(pl.lo)} (${v(pl.lo, "pl", "en")}) — ${pl.n} drills from ${totalRuns} runs.`,
      is: `Mest álag á mínútu: ${label(pl.hi)} (${v(pl.hi, "pl", "is")}); minnst: ${label(pl.lo)} (${v(pl.lo, "pl", "is")}) — ${pl.n} drill úr ${totalRuns} keyrslum.`,
    };
  }

  // IMA first (2026-12-16): the drill with the most hard movements leads the sentence, the load follows.
  const hard = main.filter((d) => d.measured?.imaPerMin != null).sort((a, b) => (b.measured!.imaPerMin as number) - (a.measured!.imaPerMin as number));
  if (pl && hard.length) {
    const h = hard[0], one = hard.length === 1;
    const num1 = (lang: "en" | "is") => `${fmt(h.measured!.imaPerMin as number, 1, lang)}${h.measured!.imaPct != null ? (lang === "en" ? `, ${h.measured!.imaPct}% of a match` : `, ${h.measured!.imaPct}% af leik`) : ""}`;
    if (!one && pl.n > 1 && h.id === pl.hi.id) verdict = {
      en: `Most hard movements (IMA) and highest load per minute: ${label(h)} (${num1("en")}; load ${v(pl.hi, "pl", "en")}). Lowest load: ${label(pl.lo)} (${v(pl.lo, "pl", "en")}) — ${pl.n} drills from ${totalRuns} runs.`,
      is: `Flestar kröftugar hreyfingar (IMA) og mest álag á mínútu: ${label(h)} (${num1("is")}; álag ${v(pl.hi, "pl", "is")}). Minnst álag: ${label(pl.lo)} (${v(pl.lo, "pl", "is")}) — ${pl.n} drill úr ${totalRuns} keyrslum.`,
    };
    else verdict = {
      en: `${one ? "Hard movements (IMA) per minute" : "Most hard movements (IMA) per minute"}: ${label(h)} (${num1("en")}). ${verdict.en}`,
      is: `${one ? "Kröftugar hreyfingar (IMA) á mínútu" : "Flestar kröftugar hreyfingar (IMA) á mínútu"}: ${label(h)} (${num1("is")}). ${verdict.is}`,
    };
  }

  if (main.length >= 2) {
    const parts: { en: string[]; is: string[] } = { en: [], is: [] };
    const dist = top("dist"), hsr = top("hsr");
    // Without an IMA split the plain counts stand in.
    const ad = hard.length ? undefined : main.filter((d) => d.avg.accel != null || d.avg.decel != null)
      .map((d) => ({ d, s: (d.avg.accel ?? 0) + (d.avg.decel ?? 0) })).sort((a, b) => b.s - a.s)[0];
    if (dist) { parts.en.push(`distance: ${label(dist.hi)} (${v(dist.hi, "dist", "en")} m)`); parts.is.push(`vegalengd: ${label(dist.hi)} (${v(dist.hi, "dist", "is")} m)`); }
    if (hsr && (hsr.hi.avg.hsr as number) > 0) { parts.en.push(`high-speed running: ${label(hsr.hi)} (${v(hsr.hi, "hsr", "en")} m)`); parts.is.push(`háhraðahlaup: ${label(hsr.hi)} (${v(hsr.hi, "hsr", "is")} m)`); }
    if (ad && ad.s > 0) { parts.en.push(`accelerations + braking: ${label(ad.d)} (${fmt(ad.s, 2, "en")})`); parts.is.push(`hraðaaukningar + hemlanir: ${label(ad.d)} (${fmt(ad.s, 2, "is")})`); }
    if (parts.en.length) facts.push({ en: `Most per minute — ${parts.en.join(" · ")}.`, is: `Mest á mínútu — ${parts.is.join(" · ")}.` });
    const plm = top("plPerM");
    if (plm && plm.n >= 2 && plm.hi.id !== plm.lo.id) {
      facts.push({
        en: `Load per metre is highest in ${label(plm.hi)} (${v(plm.hi, "plPerM", "en")}) and lowest in ${label(plm.lo)} (${v(plm.lo, "plPerM", "en")}): high = much turning and braking for the ground covered, low = more straight running.`,
        is: `Álag á metra er mest í ${label(plm.hi)} (${v(plm.hi, "plPerM", "is")}) og minnst í ${label(plm.lo)} (${v(plm.lo, "plPerM", "is")}): hátt = mikið um snúninga og hemlanir miðað við vegalengd, lágt = meira beint hlaup.`,
      });
    }
  }
  const pk = main.filter((d) => d.peakAvg?.pl != null).sort((a, b) => (b.peakAvg!.pl as number) - (a.peakAvg!.pl as number));
  if (pk.length) {
    const hi = pk[0], lo = pk[pk.length - 1];
    const one = (d: IntensityDrill, lang: "en" | "is") => `${label(d)} (${lang === "is" ? "álag" : "load"} ${d.peakAvg!.pl}%${d.peakAvg!.dist != null ? ` · ${lang === "is" ? "vegalengd" : "distance"} ${d.peakAvg!.dist}%` : ""})`;
    facts.push(pk.length === 1
      ? {
          en: `Against the players' own hardest match minutes of the same length: ${one(hi, "en")} — 100% = as hard per minute as their peak in a match.`,
          is: `Miðað við erfiðustu mínútur leikmannanna sjálfra í leik, jafnlangar: ${one(hi, "is")} — 100% = jafn erfitt á mínútu og toppurinn þeirra í leik.`,
        }
      : {
          en: `Closest to the players' own hardest match minutes of the same length: ${one(hi, "en")}; furthest: ${one(lo, "en")} — 100% = as hard per minute as their peak in a match.`,
          is: `Næst erfiðustu mínútum leikmannanna sjálfra í leik, jafnlöngum: ${one(hi, "is")}; fjærst: ${one(lo, "is")} — 100% = jafn erfitt á mínútu og toppurinn þeirra í leik.`,
        });
  }
  // Planned type against what each drill played as.
  const judgedType = main.filter((d) => d.stimulusRead?.asPlanned != null);
  if (judgedType.length) {
    const off = judgedType.filter((d) => d.stimulusRead!.asPlanned === false);
    const typeName = (t: string, lang: "en" | "is") => (STIMULUS_LABEL as Record<string, Bi>)[t]?.[lang].toLowerCase() ?? t;
    const offTxt = (lang: "en" | "is") => off.slice(0, 3).map((d) => lang === "en"
      ? `${label(d)} (planned ${typeName(d.planned!.type, "en")}, played ${typeName(d.measured!.type as string, "en")})`
      : `${label(d)} (áætlað ${typeName(d.planned!.type, "is")}, spilaðist ${typeName(d.measured!.type as string, "is")})`).join(", ");
    facts.push(off.length
      ? {
          en: `${judgedType.length - off.length} of ${judgedType.length} drills played the type they were planned for; off: ${offTxt("en")}${off.length > 3 ? ` and ${off.length - 3} more` : ""}.`,
          is: `${judgedType.length - off.length} af ${judgedType.length} drillum spiluðust eins og áætlað var; ekki: ${offTxt("is")}${off.length > 3 ? ` og ${off.length - 3} í viðbót` : ""}.`,
        }
      : {
          en: `All ${judgedType.length} drills with a planned type played as planned (mechanical, mixed or locomotive, against the players' own match level).`,
          is: `Öll ${judgedType.length} drill með áætlaða gerð spiluðust eins og áætlað var (vélrænt, blandað eða hlaupaálag, miðað við leikstig leikmannanna sjálfra).`,
        });
  }
  if (main.length) {
    const thin = main.filter((d) => d.runs.length < STEADY_RUNS).length;
    facts.push(thin
      ? {
          en: `${thin} of ${main.length} drills have fewer than ${STEADY_RUNS} runs — the same game can read quite differently from one run to the next (Clubb 2022), so their numbers show those days, not what the drill usually gives.`,
          is: `${thin} af ${main.length} drillum eru með færri en ${STEADY_RUNS} keyrslur — sama spilið getur komið mjög ólíkt út milli keyrslna (Clubb 2022), svo tölur þeirra sýna þá daga, ekki hvað drillið gefur að jafnaði.`,
        }
      : {
          en: `Every drill has ${STEADY_RUNS} runs or more, so each number is a mean over several days.`,
          is: `Hvert drill er með ${STEADY_RUNS} keyrslur eða fleiri, svo hver tala er meðaltal margra daga.`,
        });
  }

  const steady = main.filter((d) => d.runs.length >= STEADY_RUNS).length;
  const g = guessed.size;
  const guessTxt: Bi = g
    ? { en: ` ${g} ${g === 1 ? "run" : "runs"} tied only by order (a guess) ${g === 1 ? "is" : "are"} left out — tie ${g === 1 ? "it" : "them"} on the Post-Training report to count.`, is: ` ${g} ${g === 1 ? "keyrsla sem er" : "keyrslur sem eru"} aðeins ${g === 1 ? "tengd" : "tengdar"} eftir röð (ágiskun) ${g === 1 ? "er" : "eru"} ekki með — tengdu í æfingaskýrslunni til að telja.` }
    : { en: "", is: "" };
  const confidence: Bi = !drills.length
    ? { en: `No runs yet.${guessTxt.en}`, is: `Engar keyrslur enn.${guessTxt.is}` }
    : {
        en: `Built on ${totalRuns} ${totalRuns === 1 ? "run" : "runs"} over ${days} ${days === 1 ? "day" : "days"}, ${steady} ${steady === 1 ? "drill" : "drills"} with ${STEADY_RUNS}+ runs. Periods not tied to a drill are not counted.${guessTxt.en}`,
        is: `Byggt á ${totalRuns} ${totalRuns === 1 ? "keyrslu" : "keyrslum"} á ${days} ${days === 1 ? "degi" : "dögum"}, ${steady} drill með ${STEADY_RUNS}+ keyrslur. Kaflar sem eru ekki tengdir drilli teljast ekki með.${guessTxt.is}`,
      };

  return { verdict, facts, confidence, drills, method: INTENSITY_METHOD, totalRuns, guessedRuns: g };
}

// ── A day's drill against its own usual (2026-12-11, Post-Training) ─────────────────────────────────────────────

/** Moved at least this much (load per minute) against the drill's usual → "more" / "less intense than usual" — the
 *  same 10% as between sets and between runs. */
export const USUAL_CHANGE_PCT = SET_CHANGE_PCT;

export type UsualRead = {
  /** Earlier runs the usual is the mean of (0 = this is the first GPS run). */
  n: number;
  usual: { pl: number | null; dist: number | null };
  pct: { pl: number | null; dist: number | null };
  direction: "more" | "less" | "same" | "first" | "unknown";
  text: Bi;
};

const pctOf = (a: number | null | undefined, b: number | null | undefined) => (a != null && b != null && b > 0 ? Math.round((a / b - 1) * 1000) / 10 : null);
const signed = (p: number, lang: "en" | "is") => `${p > 0 ? "+" : p < 0 ? "−" : ""}${fmt(Math.abs(Math.round(p)), 0, lang)}%`;

/**
 * One drill on one day against its usual: the mean of its runs BEFORE that day (the day itself and later runs never
 * count, so the usual is what the coach knew going in). `today` = that day's per-minute numbers for the drill, per
 * player (the drill report's `pm`). Null when the drill has no GPS run at all.
 */
export function vsUsual(d: IntensityDrill | undefined, date: string, today: { pl: number | null; dist: number | null }): UsualRead | null {
  if (!d) return null;
  const earlier = d.runs.filter((r) => r.date < date);
  if (!earlier.length) {
    return {
      n: 0, usual: { pl: null, dist: null }, pct: { pl: null, dist: null }, direction: "first",
      text: { en: "First GPS run of this drill — the next run will read against it.", is: "Fyrsta GPS-keyrsla þessa drills — næsta keyrsla verður borin saman við hana." },
    };
  }
  const m = (k: "pl" | "dist") => mean(earlier.map((r) => r.pm[k]).filter((v): v is number => v != null));
  const usual = { pl: m("pl"), dist: m("dist") };
  const pct = { pl: pctOf(today.pl, usual.pl), dist: pctOf(today.dist, usual.dist) };
  const direction: UsualRead["direction"] = pct.pl == null ? "unknown" : pct.pl >= USUAL_CHANGE_PCT ? "more" : pct.pl <= -USUAL_CHANGE_PCT ? "less" : "same";
  const n = earlier.length;
  const head: Bi = direction === "more"
    ? { en: "More intense than usual", is: "Ákafara en vanalega" }
    : direction === "less"
      ? { en: "Less intense than usual", is: "Rólegra en vanalega" }
      : direction === "same"
        ? { en: "About as usual", is: "Álíka og vanalega" }
        : { en: "Against its usual", is: "Miðað við vanalega" };
  const parts = { en: [] as string[], is: [] as string[] };
  if (today.pl != null && usual.pl != null) {
    parts.en.push(`load ${fmt(today.pl, 1, "en")}/min against ${fmt(usual.pl, 1, "en")}${pct.pl != null ? ` (${signed(pct.pl, "en")})` : ""}`);
    parts.is.push(`álag ${fmt(today.pl, 1, "is")}/mín á móti ${fmt(usual.pl, 1, "is")}${pct.pl != null ? ` (${signed(pct.pl, "is")})` : ""}`);
  }
  if (today.dist != null && usual.dist != null) {
    parts.en.push(`${fmt(today.dist, 0, "en")} against ${fmt(usual.dist, 0, "en")} m/min${pct.dist != null ? ` (${signed(pct.dist, "en")})` : ""}`);
    parts.is.push(`${fmt(today.dist, 0, "is")} á móti ${fmt(usual.dist, 0, "is")} m/mín${pct.dist != null ? ` (${signed(pct.dist, "is")})` : ""}`);
  }
  const base: Bi = n < STEADY_RUNS
    ? { en: `the mean of ${n} earlier ${n === 1 ? "run" : "runs"} — few, read with care`, is: `meðaltal ${n} ${n === 1 ? "fyrri keyrslu" : "fyrri keyrslna"} — fáar, lestu varlega` }
    : { en: `the mean of ${n} earlier runs`, is: `meðaltal ${n} fyrri keyrslna` };
  return {
    n, usual, pct, direction,
    text: {
      en: `${head.en}: ${parts.en.join(" · ") || "no per-minute numbers today"} (usual = ${base.en}).`,
      is: `${head.is}: ${parts.is.join(" · ") || "engar tölur á mínútu í dag"} (vanalega = ${base.is}).`,
    },
  };
}

/** Every tied drill of a day's report against its usual, by the report's unit key. */
export function usualForReport(
  units: ReadonlyArray<{ key: string; drillId: string | null; tied: boolean; warmup: boolean; pm?: Record<PerMinMetric, number | null> | null }>,
  measured: ReadonlyMap<string, IntensityDrill>,
  date: string,
): Map<string, UsualRead> {
  const out = new Map<string, UsualRead>();
  for (const u of units) {
    if (!u.tied || !u.drillId || u.warmup) continue;
    const r = vsUsual(measured.get(u.drillId), date, { pl: u.pm?.pl ?? null, dist: u.pm?.dist ?? null });
    if (r) out.set(u.key, r);
  }
  return out;
}


// ── Against the player's own match peak (step 3, 2026-12-11) ────────────────────────────────────────────────────

/** One player's peak in one match: his hardest window of `windowMin` minutes, per minute (Catapult MII). */
export type MatchPeak = { player_id: string; date: string; window_min: number; pl: number | null; dist: number | null };
/** Matches this long or longer count toward the peak (a short sub appearance is a different kind of minute). */
export const PEAK_MIN_MATCH_MINUTES = 45;
/** How far back the player's matches count, in days before the run. */
export const PEAK_LOOKBACK_DAYS = 365;
export const PEAK_WINDOWS = [1, 3, 5] as const;
/** The peak window a set of `min` minutes is read against. */
export const peakWindowFor = (min: number): number => (min < 2 ? 1 : min < 4 ? 3 : 5);

type PeakIndex = Map<string, Map<number, MatchPeak[]>>;
function indexPeaks(peaks: MatchPeak[]): PeakIndex {
  const out: PeakIndex = new Map();
  for (const p of peaks) {
    const byW = out.get(p.player_id) ?? new Map<number, MatchPeak[]>();
    const xs = byW.get(p.window_min) ?? [];
    xs.push(p);
    byW.set(p.window_min, xs);
    out.set(p.player_id, byW);
  }
  return out;
}
const daysBefore = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

/** A player's own match peak for a window, as known before `date`: the median of his matches in the year before. */
export function ownMatchPeak(peaks: ReadonlyArray<MatchPeak>, date: string): { pl: number | null; dist: number | null; n: number } {
  const from = daysBefore(date, PEAK_LOOKBACK_DAYS);
  const xs = peaks.filter((p) => p.date < date && p.date >= from);
  const med = (k: "pl" | "dist") => median(xs.map((p) => p[k]).filter((v): v is number => v != null && v > 0));
  return { pl: med("pl"), dist: med("dist"), n: xs.length };
}

/** One run's sets against each player's own match peak; null when no player has one. */
function peakOfRun(rows: IntensityRow[], date: string, peaks: PeakIndex): PeakRead | null {
  type Acc = { w: number; pl: number; plW: number; dist: number; distW: number; n: number };
  const per = new Map<string, Acc>();
  const missing = new Set<string>();
  const windows = new Set<number>();
  // A set the player rested in is not his set (restingKeys): it would read him far below his match peak.
  const resting = restingKeys(rows);
  for (const r of rows) {
    if (resting.has(`${r.period_norm}|${r.player_id}`)) continue;
    const dur = num(r.duration_min);
    if (dur == null || dur < 1) continue;
    const w = peakWindowFor(dur);
    const own = peaks.get(r.player_id)?.get(w);
    const peak = own ? ownMatchPeak(own, date) : null;
    if (!peak || peak.n === 0 || (peak.pl == null && peak.dist == null)) { missing.add(r.player_id); continue; }
    windows.add(w);
    const a = per.get(r.player_id) ?? { w: 0, pl: 0, plW: 0, dist: 0, distW: 0, n: 0 };
    const pl = num(r.player_load), dist = num(r.distance_m);
    if (pl != null && peak.pl) { a.pl += ((pl / dur) / peak.pl) * 100 * dur; a.plW += dur; }
    if (dist != null && peak.dist) { a.dist += ((dist / dur) / peak.dist) * 100 * dur; a.distW += dur; }
    a.n = Math.max(a.n, peak.n);
    per.set(r.player_id, a);
  }
  for (const id of per.keys()) missing.delete(id);
  if (!per.size) return null;
  const accs = [...per.values()];
  const m = (xs: number[]) => { const v = mean(xs); return v == null ? null : Math.round(v); };
  return {
    pl: m(accs.filter((a) => a.plW > 0).map((a) => a.pl / a.plW)),
    dist: m(accs.filter((a) => a.distW > 0).map((a) => a.dist / a.distW)),
    players: per.size,
    missing: missing.size,
    matches: Math.round(median(accs.map((a) => a.n)) as number),
    windows: [...windows].sort((a, b) => a - b),
  };
}

/** The text for one run against the match peak (Post-Training, the drill card). */
export function peakText(p: PeakRead): Bi {
  const w = p.windows.length ? p.windows.join("/") : "";
  const few = p.matches < STEADY_RUNS;
  const parts = { en: [] as string[], is: [] as string[] };
  if (p.pl != null) { parts.en.push(`load ${p.pl}%`); parts.is.push(`álag ${p.pl}%`); }
  if (p.dist != null) { parts.en.push(`distance ${p.dist}%`); parts.is.push(`vegalengd ${p.dist}%`); }
  return {
    en: `${parts.en.join(" · ")} of the players' own hardest ${w} min in a match, per minute (${p.players} ${p.players === 1 ? "player" : "players"}, median of ${p.matches} ${p.matches === 1 ? "match" : "matches"}${few ? " — few" : ""}${p.missing ? `; ${p.missing} without a 45-min match left out` : ""}).`,
    is: `${parts.is.join(" · ")} af erfiðustu ${w} mín. leikmannanna sjálfra í leik, á mínútu (${p.players} ${p.players === 1 ? "leikmaður" : "leikmenn"}, miðgildi ${p.matches} ${p.matches === 1 ? "leiks" : "leikja"}${few ? " — fáir" : ""}${p.missing ? `; ${p.missing} án 45 mín. leiks ekki með` : ""}).`,
  };
}

/** Each tied drill of a day's report against the players' own match peak (that day's run), by unit key. */
export function peakForReport(
  units: ReadonlyArray<{ key: string; drillId: string | null; tied: boolean; warmup: boolean }>,
  measured: ReadonlyMap<string, IntensityDrill>,
  date: string,
): Map<string, Bi> {
  const out = new Map<string, Bi>();
  for (const u of units) {
    if (!u.tied || !u.drillId || u.warmup) continue;
    const p = measured.get(u.drillId)?.runs.find((r) => r.date === date)?.peak;
    if (p && (p.pl != null || p.dist != null)) out.set(u.key, peakText(p));
  }
  return out;
}

/** One drill's runs against the match peak, by date (the run-by-run page): rows = the drill's own rows. */
export function peakByRun(rows: ReadonlyArray<IntensityRow>, peaks: MatchPeak[]): Map<string, PeakRead> {
  const out = new Map<string, PeakRead>();
  if (!peaks.length) return out;
  const idx = indexPeaks(peaks);
  const byDate = new Map<string, IntensityRow[]>();
  for (const r of rows) { const xs = byDate.get(r.session_date) ?? []; xs.push(r); byDate.set(r.session_date, xs); }
  for (const [date, xs] of byDate) { const p = peakOfRun(xs, date, idx); if (p) out.set(date, p); }
  return out;
}
