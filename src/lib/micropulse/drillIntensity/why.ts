/**
 * Why a drill played the way it did (2026-12-15, the coach: "segir nákvæmlega hvað veldur því að drillið sé eins og það
 * er"). One run taken apart: what decided its type, how the running came about, whether one set or a few players made
 * it, how the starts and stops read, the team's other drills on the same space, and what would have changed the type.
 * Pure; the loader reads.
 *
 * Two kinds of sentences, kept apart on purpose:
 *   - what the type was counted from (the sums): exact, the same numbers as stimulus.ts;
 *   - what stands out beside it (the space, the other drills, the run before): a difference, never a proven cause —
 *     GPS does not see the rules, the touches or the coaching, and the card says so.
 *
 * Shown, never judged: no colour, no target, never the readiness colour. Rules, not AI.
 */
import { restingKeys, type DrillLoadRow, type PerMinMetric } from "@/lib/micropulse/drillReport";
import { isSpaceGame, pitchSizeText, suggestStimulusFromArea } from "@/lib/micropulse/pitchSession/ssgPitch";
import {
  classifyStimulus, LOCO_HSR_PCT, MECH_AD_PCT, MIXED_HSR_PCT, samePlan, SHORT_SET_MINUTES, STIMULUS_LABEL, stimulusBySet, stimulusOfRows, stimulusPlayers,
  type Bi, type MatchRateIndex, type MeasuredStimulus, type PlannedStimulus, type StimulusPlayer, type StimulusRead,
} from "./stimulus";
import { FMP_ABOVE_PCT, FMP_BELOW_PCT, FMP_NEAR_POINTS, fmpRead, fmpText } from "./fmp";

/** Another drill is on "about the same space" when its m² per player is within this % (MicroPulse's choice, December
 *  2026 — not a number from a study). */
export const SAME_SPACE_PCT = 15;
/** At most this many other drills, the nearest in space first. */
export const SAME_SPACE_MAX = 3;
/** Pace and high-speed share within this % of the match read as "about match level" (the same 10% as between runs). */
export const ABOUT_PCT = 10;
/** "Without the three highest" is only said when at least this many players are read. */
export const TOP_PLAYERS = 3;
export const TOP_MIN_PLAYERS = 8;

type Pm = Partial<Record<PerMinMetric, number | null>>;

/** One run in the side-by-side table: this one, the one before, or another drill on the same space. */
export type WhyRun = {
  who: "this" | "before" | "space";
  drillId: string;
  code: string | null;
  name: string;
  format: string | null;
  lengthM: number | null;
  widthM: number | null;
  areaPerPlayer: number | null;
  /** Areas of that size with a run across between them (null = one area). */
  transferAreas?: number | null;
  date: string;
  sets: number;
  /** Minutes of a set (run minutes ÷ sets). */
  setMin: number | null;
  type: MeasuredStimulus | null;
  hsrPct: number | null;
  adPct: number | null;
  dist: number | null;
  hsr: number | null;
  /** High-speed running as % of the distance. */
  hsrShare: number | null;
  /** Accelerations + braking per minute. */
  ad: number | null;
};

export type WhySum = { key: "dist" | "share" | "hsr" | "ad" | "fmpRun" | "fmpDyn"; drill: number; match: number; pct: number };
export type WhyPoint = { key: "running" | "starts" | "movement" | "spread" | "space" | "before" | "flip"; label: Bi; text: Bi };
export type DrillWhy = {
  date: string;
  type: MeasuredStimulus;
  /** What decided the type, in one sentence. */
  headline: Bi;
  points: WhyPoint[];
  /** What the numbers cannot tell. */
  blind: Bi;
  /** How many players it was read on, against which match level, and whether it was short. */
  confidence: Bi;
  /** The sums: the drill against the players' matches, per minute. */
  sums: WhySum[];
  /** This run first, then the run before, then the team's other drills on about the same space. */
  runs: WhyRun[];
  players: StimulusPlayer[];
};

type Lang = "en" | "is";
const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const f = (n: number, d: number, l: Lang) => { const s = n.toFixed(d); return l === "is" ? s.replace(".", ",") : s; };
const mean = (xs: Array<number | null | undefined>): number | null => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const lower = (t: MeasuredStimulus, l: Lang) => STIMULUS_LABEL[t][l].toLowerCase();
const MONTH = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], is: ["jan.", "feb.", "mars", "apr.", "maí", "júní", "júlí", "ág.", "sept.", "okt.", "nóv.", "des."] };
const day = (d: string, l: Lang) => { const m = Number(d.slice(5, 7)) - 1, n = Number(d.slice(8, 10)); return l === "is" ? `${n}. ${MONTH.is[m]}` : `${n} ${MONTH.en[m]}`; };
const list = (xs: string[], l: Lang) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${l === "is" ? "og" : "and"} ${xs[xs.length - 1]}`);

export type WhyDrill = {
  id: string; code: string | null; name: string; category: string | null; format: string | null;
  lengthM: number | null; widthM: number | null; areaPerPlayer: number | null; transferAreas?: number | null;
};

/** One run as a row of the side-by-side table. */
export function whyRun(who: WhyRun["who"], d: WhyDrill, r: { date: string; sets: number; min: number | null; pm: Pm; stimulus?: StimulusRead | null }): WhyRun {
  const dist = num(r.pm.dist), hsr = num(r.pm.hsr), ac = num(r.pm.accel), de = num(r.pm.decel);
  return {
    who, drillId: d.id, code: d.code, name: d.name, format: d.format, lengthM: d.lengthM, widthM: d.widthM, areaPerPlayer: d.areaPerPlayer, transferAreas: d.transferAreas ?? null,
    date: r.date, sets: r.sets, setMin: r.min != null && r.sets > 0 ? r.min / r.sets : null,
    type: r.stimulus?.type ?? null, hsrPct: r.stimulus?.hsrPct ?? null, adPct: r.stimulus?.adPct ?? null,
    dist, hsr, hsrShare: dist && hsr != null ? (hsr / dist) * 100 : null,
    ad: ac == null && de == null ? null : (ac ?? 0) + (de ?? 0),
  };
}

/** A library drill with its runs, as the explanation reads it. */
export const whyDrillOf = (d: { id: string; code: string | null; name: string; category: string | null; drillFormat?: string | null; lengthM: number | null; widthM: number | null; areaPerPlayer: number | null; transferAreas?: number | null }): WhyDrill =>
  ({ id: d.id, code: d.code, name: d.name, category: d.category, format: d.drillFormat ?? null, lengthM: d.lengthM, widthM: d.widthM, areaPerPlayer: d.areaPerPlayer, transferAreas: d.transferAreas ?? null });

type InSpace = { id: string; category: string | null; areaPerPlayer: number | null; transferAreas?: number | null };
const spaceOff = (drill: InSpace, o: InSpace) => Math.abs((o.areaPerPlayer as number) / (drill.areaPerPlayer as number) - 1) * 100;

/** Another game or possession within SAME_SPACE_PCT of this one's m² per player, on as many areas: a drill with a run
 *  across to another area is not the same space as one that stays in its own. */
export const inSpace = (drill: InSpace, o: InSpace): boolean =>
  o.id !== drill.id && isSpaceGame(drill.category) && isSpaceGame(o.category) && !!drill.areaPerPlayer && drill.areaPerPlayer > 0 && !!o.areaPerPlayer && o.areaPerPlayer > 0 && spaceOff(drill, o) <= SAME_SPACE_PCT
  && (drill.transferAreas ?? 1) === (o.transferAreas ?? 1);

/** The drills within SAME_SPACE_PCT of this one's m² per player, nearest first. Games and possession only. */
export function sameSpace<D extends InSpace>(drill: WhyDrill, others: ReadonlyArray<D>): D[] {
  const off = (o: D) => spaceOff(drill, o);
  return others
    .filter((o) => inSpace(drill, o))
    .sort((x, y) => off(x) - off(y)).slice(0, SAME_SPACE_MAX);
}

/** What decided the type: the number the rule read, in metres or counts, and the line it is read against. */
function headlineOf(s: StimulusRead, pm: Pm, match: { hsr: number | null; ad: number | null }): Bi {
  const h = s.hsrPct as number, a = s.adPct;
  const hsr = num(pm.hsr);
  const run = (l: Lang) => {
    const m = hsr != null && match.hsr != null
      ? (l === "en" ? `${f(hsr, 1, l)} m a minute per player against ${f(match.hsr, 1, l)} in their own matches, ` : `${f(hsr, 1, l)} m á mínútu á leikmann á móti ${f(match.hsr, 1, l)} í leikjum þeirra sjálfra, `)
      : "";
    return l === "en" ? `${m}on average ${h}% of each player's own level` : `${m}að meðaltali ${h}% af leikstigi hvers og eins`;
  };
  switch (s.type) {
    case "locomotive":
      return { en: `High-speed running decided it: ${run("en")}. Locomotive starts at ${LOCO_HSR_PCT}%.`, is: `Háhraðahlaupin réðu úrslitum: ${run("is")}. Hlaupaálag byrjar í ${LOCO_HSR_PCT}%.` };
    case "mixed":
      return { en: `High-speed running decided it: ${run("en")}. Mixed is ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%.`, is: `Háhraðahlaupin réðu úrslitum: ${run("is")}. Blandað er ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}%.` };
    case "mechanical":
      return {
        en: `Little high-speed running and many starts and stops decided it: high-speed running ${h}% of the players' match level (under ${MIXED_HSR_PCT}%), accelerations + braking ${a}% (${MECH_AD_PCT}% or more).`,
        is: `Lítið háhraðahlaup og margar hraðanir og stopp réðu úrslitum: háhraðahlaup ${h}% af leikstigi leikmannanna (undir ${MIXED_HSR_PCT}%), hraðaaukningar + hemlanir ${a}% (${MECH_AD_PCT}% eða meira).`,
      };
    default:
      return {
        en: `Neither side reached its line: high-speed running ${h}% of the players' match level (under ${MIXED_HSR_PCT}%) and accelerations + braking ${a}% (under ${MECH_AD_PCT}%).`,
        is: `Hvorug hliðin náði mörkunum: háhraðahlaup ${h}% af leikstigi leikmannanna (undir ${MIXED_HSR_PCT}%) og hraðaaukningar + hemlanir ${a}% (undir ${MECH_AD_PCT}%).`,
      };
  }
}

const against = (pct: number): Bi => (pct >= 100 + ABOUT_PCT ? { en: "more than in", is: "meira en í" } : pct <= 100 - ABOUT_PCT ? { en: "less than in", is: "minna en í" } : { en: "about the same as in", is: "álíka og í" });

/** How the high-speed running came about: the pace, times the share of it that was fast. */
function runningPoint(pm: Pm, maxV: number | null, sums: WhySum[]): WhyPoint | null {
  const pace = sums.find((x) => x.key === "dist"), share = sums.find((x) => x.key === "share");
  if (!pace || !share) return null;
  const p = against(pace.pct), q = against(share.pct);
  const sprint = num(pm.sprint), hsr = num(pm.hsr);
  const sp = sprint != null && hsr != null && hsr > 0 ? Math.round((sprint / hsr) * 100) : null;
  const top = (l: Lang) => [
    sp != null ? (l === "en" ? `${sp}% of the high-speed running was sprinting` : `${sp}% af háhraðahlaupunum voru sprettir`) : null,
    maxV != null ? (l === "en" ? `the highest speed was ${f(maxV, 1, l)} km/h` : `mesti hraði var ${f(maxV, 1, l)} km/klst`) : null,
  ].filter((x): x is string => !!x);
  const end = (l: Lang) => { const t = list(top(l), l); return t ? ` ${t[0].toUpperCase()}${t.slice(1)}.` : ""; };
  return {
    key: "running", label: { en: "The running", is: "Hlaupin" },
    text: {
      en: `The players covered ${f(pace.drill, 0, "en")} m a minute, ${p.en} a match (${f(pace.match, 0, "en")}), and ${f(share.drill, 1, "en")}% of it was high-speed running, ${q.en} a match (${f(share.match, 1, "en")}%).${end("en")}`,
      is: `Leikmennirnir fóru ${f(pace.drill, 0, "is")} m á mínútu, ${p.is} leik (${f(pace.match, 0, "is")}), og ${f(share.drill, 1, "is")}% af því var háhraðahlaup, ${q.is} leik (${f(share.match, 1, "is")}%).${end("is")}`,
    },
  };
}

function startsPoint(s: StimulusRead, pm: Pm): WhyPoint | null {
  const a = s.adPct, ac = num(pm.accel), de = num(pm.decel), cod = num(pm.cod);
  if (a == null || ac == null || de == null) return null;
  const n = (l: Lang) => (l === "en"
    ? `${f(ac, 1, l)} accelerations and ${f(de, 1, l)} braking efforts a minute, ${a}% of match level${cod != null ? `, and ${f(cod, 1, l)} changes of direction` : ""}.`
    : `${f(ac, 1, l)} hraðaaukningar og ${f(de, 1, l)} hemlanir á mínútu, ${a}% af leikstigi${cod != null ? `, og ${f(cod, 1, l)} stefnubreytingar` : ""}.`);
  let en = "", is = "";
  if (s.type === "locomotive" || s.type === "mixed") {
    if (a >= MECH_AD_PCT) {
      en = ` That is enough for mechanical (${MECH_AD_PCT}%), but mechanical also needs high-speed running under ${MIXED_HSR_PCT}%, and that is read first.`;
      is = ` Það dugar í vélrænt (${MECH_AD_PCT}%), en vélrænt þarf líka háhraðahlaup undir ${MIXED_HSR_PCT}% og það er lesið fyrst.`;
    } else {
      en = ` Under the ${MECH_AD_PCT}% a mechanical drill needs.`;
      is = ` Undir þeim ${MECH_AD_PCT}% sem vélrænt drill þarf.`;
    }
  }
  return { key: "starts", label: { en: "Starts and stops", is: "Hraðanir og stopp" }, text: { en: `${n("en")}${en}`, is: `${n("is")}${is}` } };
}

type Row = DrillLoadRow;

/** Did one set, or a few players, make the type? Each set is taken out in turn, then the three highest players. */
function spreadPoint(rows: Row[], date: string, idx: MatchRateIndex, s: StimulusRead, players: StimulusPlayer[]): WhyPoint | null {
  const type = s.type as MeasuredStimulus;
  const en: string[] = [], is: string[] = [];
  const resting = restingKeys(rows);
  const sets = [...stimulusBySet(rows, date, idx)].map(([norm, r]) => {
    const row = rows.find((x) => x.period_norm === norm);
    return { norm, r, order: num(row?.period_order) ?? 0, bout: num(row?.bout_no) };
  }).sort((a, b) => (a.bout ?? a.order) - (b.bout ?? b.order)).map((x, i) => ({ ...x, no: x.bout ?? i + 1 })).filter((x) => x.r.type && x.r.hsrPct != null);
  if (sets.length >= 2) {
    const same = sets.filter((x) => x.r.type === type).length;
    const pcts = sets.map((x) => x.r.hsrPct as number);
    const hi = sets.reduce((a, b) => ((b.r.hsrPct as number) > (a.r.hsrPct as number) ? b : a));
    const range = `${Math.min(...pcts)}–${Math.max(...pcts)}%`;
    en.push(same === sets.length ? `All ${sets.length} sets read ${lower(type, "en")} (high-speed running ${range}, set ${hi.no} highest).` : `${same} of ${sets.length} sets read ${lower(type, "en")} (high-speed running ${range}, set ${hi.no} highest).`);
    is.push(same === sets.length ? `Öll ${sets.length} settin lesast ${lower(type, "is")} (háhraðahlaup ${range}, mest í setti ${hi.no}).` : `${same} af ${sets.length} settum lesast ${lower(type, "is")} (háhraðahlaup ${range}, mest í setti ${hi.no}).`);
    const flips = sets.map((x) => ({ no: x.no, r: stimulusOfRows(rows.filter((y) => y.period_norm !== x.norm), date, idx, resting) })).filter((x) => x.r?.type && x.r.type !== type);
    if (flips.length) {
      const b = flips[0], t = b.r?.type as MeasuredStimulus;
      en.push(`Without set ${b.no} it would have read ${lower(t, "en")} (${b.r?.hsrPct}%).`);
      is.push(`Án setts ${b.no} hefði það lesist ${lower(t, "is")} (${b.r?.hsrPct}%).`);
    } else if (sets.length >= 3) {
      en.push("No single set decides it.");
      is.push("Ekkert eitt sett ræður því.");
    }
  }
  const read = players.filter((p) => p.hsrPct != null);
  if (read.length) {
    const by = (t: MeasuredStimulus) => read.filter((p) => p.type === t).length;
    const others = (["locomotive", "mixed", "mechanical", "light"] as MeasuredStimulus[]).filter((t) => t !== type && by(t) > 0);
    const pcts = read.map((p) => p.hsrPct as number);
    en.push(`${by(type)} of ${read.length} players read ${lower(type, "en")} on their own${others.length ? ` (${others.map((t) => `${by(t)} ${lower(t, "en")}`).join(", ")})` : ""}, from ${Math.min(...pcts)}% to ${Math.max(...pcts)}%.`);
    is.push(`${by(type)} af ${read.length} leikmönnum lesast ${lower(type, "is")} hver fyrir sig${others.length ? ` (${others.map((t) => `${by(t)} ${lower(t, "is")}`).join(", ")})` : ""}, frá ${Math.min(...pcts)}% upp í ${Math.max(...pcts)}%.`);
    if (read.length >= TOP_MIN_PLAYERS) {
      const top = new Set(read.slice(0, TOP_PLAYERS).map((p) => p.playerId));
      // The resting marks and the squad's level stay those of the whole run: only the three players are taken out.
      const w = stimulusOfRows(rows.filter((r) => !top.has(r.player_id)), date, idx, resting);
      if (w?.type && w.hsrPct != null) {
        const still = w.type === type;
        en.push(`Without the three highest players: ${w.hsrPct}%, ${still ? "still" : "which is"} ${lower(w.type, "en")}.`);
        is.push(`Án þriggja hæstu leikmannanna: ${w.hsrPct}%, ${still ? "áfram" : "sem er"} ${lower(w.type, "is")}.`);
      }
    }
  }
  return en.length ? { key: "spread", label: { en: "Sets and players", is: "Sett og leikmenn" }, text: { en: en.join(" "), is: is.join(" ") } } : null;
}

const runLabel = (r: WhyRun, l: Lang) => `${r.code ?? r.name} (${[r.format, day(r.date, l)].filter(Boolean).join(", ")})`;

/** The space per player: the pitch rule, the team's other drills on about the same space, and a check of the pitch. */
function spacePoint(drill: WhyDrill, type: MeasuredStimulus, near: WhyRun[]): WhyPoint | null {
  const rule = suggestStimulusFromArea({ category: drill.category, areaPerPlayer: drill.areaPerPlayer, format: drill.format });
  if (!rule || drill.areaPerPlayer == null) return null;
  const m2 = Math.round(drill.areaPerPlayer);
  const fits = samePlan(rule.type, type);
  const want = STIMULUS_LABEL[rule.type];
  let en = fits ? `${m2} m² per player usually gives ${want.en.toLowerCase()}, so the space fits what it gave.` : `${m2} m² per player usually gives ${want.en.toLowerCase()}, not ${lower(type, "en")}.`;
  let is = fits ? `${m2} m² á leikmann gefur að jafnaði ${want.is.toLowerCase()}, svo plássið passar við útkomuna.` : `${m2} m² á leikmann gefur að jafnaði ${want.is.toLowerCase()}, ekki ${lower(type, "is")}.`;
  const areas = drill.transferAreas ?? null;
  if (areas) {
    const one = pitchSizeText(drill.lengthM, drill.widthM);
    en = `${areas} areas${one ? ` of ${one}` : ""} with a run across when the ball changes sides: ${m2} m² per player is the space in the area the ball is in. ${fits
      ? `That usually gives ${want.en.toLowerCase()}, which fits what it gave.`
      : `That usually gives ${want.en.toLowerCase()}, not ${lower(type, "en")}.${type === "locomotive" ? " The runs between the areas are the likely reason; GPS was not read by place, so it is not proven." : ""}`} Drills on one area have no such run, so they are not compared with it.`;
    is = `${areas} svæði${one ? `, hvert ${one},` : ""} með hlaupi á milli þegar boltinn skiptir um lið: ${m2} m² á leikmann er plássið á svæðinu sem boltinn er á. ${fits
      ? `Það gefur að jafnaði ${want.is.toLowerCase()} og passar við útkomuna.`
      : `Það gefur að jafnaði ${want.is.toLowerCase()}, ekki ${lower(type, "is")}.${type === "locomotive" ? " Hlaupin milli svæðanna eru líkleg ástæða; GPS var ekki lesið eftir stað á vellinum, svo það er ekki sannað." : ""}`} Drill á einu svæði eru án slíkra hlaupa og því ekki borin saman við þetta.`;
  }
  const typed = near.filter((r) => r.type && r.hsrPct != null);
  if (typed.length) {
    const one = (r: WhyRun, l: Lang) => `${runLabel(r, l)} ${lower(r.type as MeasuredStimulus, l)}, ${l === "en" ? "high-speed running" : "háhraðahlaup"} ${r.hsrPct}%${r.dist != null ? `, ${f(r.dist, 0, l)} m ${l === "en" ? "a minute" : "á mínútu"}` : ""}`;
    en += ` On about the same space: ${typed.map((r) => one(r, "en")).join("; ")}.`;
    is += ` Á álíka plássi: ${typed.map((r) => one(r, "is")).join("; ")}.`;
    if (typed.every((r) => r.type !== type)) {
      en += " So the space alone does not explain it.";
      is += " Plássið eitt skýrir þetta því ekki.";
    }
  }
  if (type === "locomotive" && !fits && !areas && drill.lengthM != null && drill.widthM != null) {
    const pitch = `${Math.round(drill.lengthM)} × ${Math.round(drill.widthM)} m`;
    en += ` If the pitch was ${pitch} as listed, the reason is in how it was played (roles, rules, runs outside the area), which GPS does not see. If it was bigger, correct the size in the library.`;
    is += ` Ef völlurinn var ${pitch} eins og skráð er liggur ástæðan í því hvernig það var spilað (hlutverk, reglur, hlaup út fyrir svæðið) og það sér GPS ekki. Ef hann var stærri þarf að laga stærðina í safninu.`;
  }
  return { key: "space", label: { en: "The space", is: "Plássið" }, text: { en, is } };
}

function beforePoint(now: WhyRun, prev: WhyRun): WhyPoint | null {
  if (!prev.type || prev.hsrPct == null || now.dist == null || prev.dist == null || now.hsrShare == null || prev.hsrShare == null) return null;
  const same = prev.type === now.type;
  return {
    key: "before", label: { en: "The run before", is: "Keyrslan á undan" },
    text: {
      en: `${day(prev.date, "en")} read ${same ? "the same" : lower(prev.type, "en")} (high-speed running ${prev.hsrPct}%, now ${now.hsrPct}%). Pace ${f(prev.dist, 0, "en")} → ${f(now.dist, 0, "en")} m a minute; high-speed share ${f(prev.hsrShare, 1, "en")}% → ${f(now.hsrShare, 1, "en")}%${prev.setMin != null && now.setMin != null ? `; sets of ${f(prev.setMin, 1, "en")} → ${f(now.setMin, 1, "en")} min` : ""}.`,
      is: `${day(prev.date, "is")} las ${same ? "eins" : lower(prev.type, "is")} (háhraðahlaup ${prev.hsrPct}%, nú ${now.hsrPct}%). Hraði ${f(prev.dist, 0, "is")} → ${f(now.dist, 0, "is")} m á mínútu; hlutfall háhraða ${f(prev.hsrShare, 1, "is")}% → ${f(now.hsrShare, 1, "is")}%${prev.setMin != null && now.setMin != null ? `; sett ${f(prev.setMin, 1, "is")} → ${f(now.setMin, 1, "is")} mín` : ""}.`,
    },
  };
}

/**
 * What would have changed the type, in metres (or counts) per player: towards the planned type when it was missed,
 * else to the nearest line. The change is the distance to the line × the players' match level × the minutes.
 */
function flipPoint(s: StimulusRead, planned: PlannedStimulus | null, pm: Pm, min: number | null, sets: number, match: { hsr: number | null; ad: number | null }): WhyPoint | null {
  const h = s.hsrPct, a = s.adPct, type = s.type as MeasuredStimulus;
  if (h == null || min == null || !(min > 0)) return null;
  const label: Bi = { en: "What would have changed it", is: "Hvað hefði breytt þessu" };
  if (type === "light" && a != null && match.ad && (planned?.type === "mechanical" || MECH_AD_PCT - a < MIXED_HSR_PCT - h)) {
    const more = ((MECH_AD_PCT - a) / 100) * match.ad, now = (num(pm.accel) ?? 0) + (num(pm.decel) ?? 0);
    // Too close to tell apart at one decimal ("2.6 (it was 2.6)").
    if (f(now + more, 1, "en") === f(now, 1, "en")) return { key: "flip", label, text: {
      en: `It sits right under the line for mechanical (accelerations + braking ${a}%, the line is ${MECH_AD_PCT}%): a few more starts and stops would have changed the type.`,
      is: `Það er rétt undir mörkunum fyrir vélrænt (hraðaaukningar + hemlanir ${a}%, mörkin eru ${MECH_AD_PCT}%): fáeinar hraðanir og stopp í viðbót hefðu breytt gerðinni.`,
    } };
    return { key: "flip", label, text: { en: `About ${f(now + more, 1, "en")} accelerations and braking efforts a minute per player (it was ${f(now, 1, "en")}) would have made it mechanical.`, is: `Um ${f(now + more, 1, "is")} hraðaaukningar og hemlanir á mínútu á leikmann (voru ${f(now, 1, "is")}) hefðu gert það vélrænt.` } };
  }
  const hsr = num(pm.hsr);
  if (hsr == null || !match.hsr) return null;
  // The line to cross: up or down.
  let line: number;
  if (type === "locomotive") line = LOCO_HSR_PCT;
  else if (type === "mixed") {
    if (planned?.type === "locomotive") line = LOCO_HSR_PCT;
    else if (planned?.type === "mechanical" || planned?.type === "technical") line = MIXED_HSR_PCT;
    else line = LOCO_HSR_PCT - h <= h - MIXED_HSR_PCT ? LOCO_HSR_PCT : MIXED_HSR_PCT;
  } else line = MIXED_HSR_PCT;
  const up = line > h;
  const to = classifyStimulus(up ? line : line - 1, a);
  if (!to || to === type) return null;
  // On the line (within 2 points): metres would round to "66 m (it was 66 m)".
  if (Math.abs(line - h) <= 2) {
    const [x, y]: MeasuredStimulus[] = up ? [type, to] : [to, type];
    return { key: "flip", label, text: {
      en: `It sits right on the line between ${lower(x, "en")} and ${lower(y, "en")} (high-speed running ${h}%, the line is ${line}%): a few metres per player either way change the type.`,
      is: `Það situr á mörkunum milli „${lower(x, "is")}“ og „${lower(y, "is")}“ (háhraðahlaup ${h}%, mörkin eru ${line}%): fáeinir metrar á leikmann til eða frá breyta gerðinni.`,
    } };
  }
  const was = hsr * min, change = (Math.abs(line - h) / 100) * match.hsr * min, then = Math.max(0, up ? was + change : was - change);
  const perSet = sets > 1 ? change / sets : null;
  const w = (n: number) => String(Math.round(n));
  return {
    key: "flip", label,
    text: {
      en: `${up ? "About" : "Under about"} ${w(then)} m of high-speed running per player over the ${f(min, 1, "en")} min (it was ${w(was)} m)${perSet != null ? `, ${w(Math.max(1, perSet))} m ${up ? "more" : "less"} in each set,` : ""} would have made it ${lower(to, "en")}.`,
      is: `${up ? "Um" : "Undir um"} ${w(then)} m af háhraðahlaupi á leikmann á þessum ${f(min, 1, "is")} mín. (voru ${w(was)} m)${perSet != null ? `, ${w(Math.max(1, perSet))} m ${up ? "meira" : "minna"} í hverju setti,` : ""} hefði gert það ${lower(to, "is")}.`,
    },
  };
}

/** One run explained. Null when the run has no type (no match level, or no high-speed reading). */
export function buildDrillWhy(args: {
  drill: WhyDrill;
  planned: PlannedStimulus | null;
  run: { date: string; sets: number; min: number | null; maxV: number | null; pm: Pm; stimulus: StimulusRead | null };
  /** The run's own rows (tied ones only, the rows its type was read from). */
  rows: Row[];
  idx: MatchRateIndex;
  before?: WhyRun | null;
  near?: WhyRun[];
}): DrillWhy | null {
  const { drill, run, rows, idx, planned } = args;
  const s = run.stimulus;
  if (!s?.type || s.hsrPct == null || !rows.length) return null;
  const players = stimulusPlayers(rows, run.date, idx);
  const read = players.filter((p) => p.hsrPct != null || p.adPct != null);
  const match = { hsr: mean(read.map((p) => p.matchHsrPerMin)), ad: mean(read.map((p) => p.matchAdPerMin)), dist: mean(read.map((p) => p.matchDistPerMin)) };
  const me = whyRun("this", drill, run);

  const sums: WhySum[] = [];
  const add = (key: WhySum["key"], d: number | null, m: number | null, pct?: number | null) => { if (d != null && m != null && m > 0) sums.push({ key, drill: d, match: m, pct: pct ?? Math.round((d / m) * 100) }); };
  add("dist", me.dist, match.dist);
  add("share", me.hsrShare, match.hsr != null && match.dist ? (match.hsr / match.dist) * 100 : null);
  // The two the type is read from: the % is the mean of each player's own, as the rule reads it.
  add("hsr", me.hsr, match.hsr, s.hsrPct);
  add("ad", me.ad, match.ad, s.adPct);

  const move = fmpRead(rows, run.date, idx), moveText = move ? fmpText(move, s, lower) : null;
  if (move && moveText) {
    add("fmpRun", move.run?.drill ?? null, move.run?.match ?? null, move.run?.pct);
    add("fmpDyn", move.dyn?.drill ?? null, move.dyn?.match ?? null, move.dyn?.pct);
  }

  const near = args.near ?? [];
  const points = [
    runningPoint(run.pm, run.maxV, sums),
    startsPoint(s, run.pm),
    moveText ? { key: "movement" as const, label: { en: "The movement (FMP)", is: "Hreyfingin (FMP)" }, text: moveText } : null,
    spreadPoint(rows, run.date, idx, s, players),
    spacePoint(drill, s.type, near),
    args.before ? beforePoint(me, args.before) : null,
    flipPoint(s, planned, run.pm, run.min, run.sets, match),
  ].filter((p): p is WhyPoint => p != null);

  const sides = String(drill.format ?? "").match(/^(\d{1,2})\s*v\s*(\d{1,2})/i);
  // With a run across, the two sides swap roles each time the ball is won: nobody is "in the seven".
  const uneven = sides && sides[1] !== sides[2] && !drill.transferAreas ? sides : null;
  const blind: Bi = {
    en: `GPS does not see the rules, the touches or the coaching${uneven ? `, or who was in the ${uneven[1]} and who in the ${uneven[2]}` : ""}. The type and its numbers are measured; how it differs from other drills or runs is a difference, not a proven cause.`,
    is: `GPS sér ekki reglurnar, snertingarnar eða hvatninguna${uneven ? `, né hverjir voru í ${uneven[1]} manna liðinu og hverjir í ${uneven[2]}` : ""}. Gerðin og tölurnar á bak við hana eru mældar; munurinn á öðrum drillum eða keyrslum er munur, ekki sönnuð orsök.`,
  };
  const short = run.min != null && run.min < SHORT_SET_MINUTES;
  const confidence: Bi = {
    en: `${s.players} players read${s.squadRef ? `, ${s.squadRef} of them with fewer than 3 matches of 45+ min and so against the squad's match level` : ""}.${s.missing ? ` ${s.missing} without a match level left out.` : ""}${short ? ` Only ${f(run.min as number, 1, "en")} min: a few metres move the type a lot.` : ""}`,
    is: `${s.players} leikmenn lesnir${s.squadRef ? `, þar af ${s.squadRef} með færri en 3 leiki með 45+ mín. og því miðað við leikstig hópsins` : ""}.${s.missing ? ` ${s.missing} án leikstigs ekki með.` : ""}${short ? ` Aðeins ${f(run.min as number, 1, "is")} mín.: fáeinir metrar breyta gerðinni mikið.` : ""}`,
  };
  return { date: run.date, type: s.type, headline: headlineOf(s, run.pm, match), points, blind, confidence, sums, runs: [me, ...(args.before ? [args.before] : []), ...near], players };
}

export const WHY_METHOD: Bi = {
  en: `Why = one run taken apart. Pace and high-speed share: the drill's distance and high-speed running per minute against the players' matches of 45+ minutes (the whole GPS file of the match day ÷ his minutes, so a warm-up recorded in it counts, the same way for every drill). High-speed running = pace × share. Each set is taken out in turn, then the three players highest against their own match level, to see whether the type holds. “About the same space” = the team's other games and possession within ${SAME_SPACE_PCT}% of this drill's m² per player, on as many areas, the latest run of each (at most ${SAME_SPACE_MAX}); ${SAME_SPACE_PCT}% is MicroPulse's choice, not a number from a study. “About the same as a match” = within ${ABOUT_PCT}%. What each space usually gives is the pitch rule (Riboli 2020; de Dios-Álvarez 2024). The movement (FMP) = Catapult's Football Movement Profile, the two high bands in seconds a minute (the medium bands are not sent per drill), the same players and matches as the type. It supports the type when its running falls on the same side of the type's lines (${MIXED_HSR_PCT}% and ${LOCO_HSR_PCT}%) or within ${FMP_NEAR_POINTS} points of the high-speed running; for mechanical and light drills the sharp movement is read against a match too (${FMP_BELOW_PCT}–${FMP_ABOVE_PCT}% = about the same). Those limits are MicroPulse's choice. It is the vendor's classification and no study gives limits for drills, so it is shown and never counted.`,
  is: `Hvers vegna = ein keyrsla tekin í sundur. Hraði og hlutfall háhraða: vegalengd og háhraðahlaup drillsins á mínútu miðað við leiki leikmannanna með 45+ mínútur (öll GPS-skrá leikdagsins ÷ mínúturnar hans, svo upphitun sem er í henni telur með, eins fyrir öll drill). Háhraðahlaup = hraði × hlutfall. Hvert sett er tekið út í einu, svo þeir þrír sem eru hæstir miðað við sitt leikstig, til að sjá hvort gerðin heldur. „Álíka pláss“ = önnur spil og boltahald liðsins innan ${SAME_SPACE_PCT}% frá m² á leikmann í þessu drilli, á jafn mörgum svæðum, síðasta keyrsla hvers (mest ${SAME_SPACE_MAX}); ${SAME_SPACE_PCT}% er val MicroPulse, ekki tala úr rannsókn. „Álíka og í leik“ = innan ${ABOUT_PCT}%. Hvað hvert pláss gefur að jafnaði er vallarreglan (Riboli 2020; de Dios-Álvarez 2024). Hreyfingin (FMP) = Football Movement Profile frá Catapult, háu flokkarnir tveir í sekúndum á mínútu (miðlungsflokkarnir koma ekki á hvert drill), sömu leikmenn og leikir og í gerðinni. Hún styður gerðina þegar hlaupin lenda sömu megin við mörk gerðarinnar (${MIXED_HSR_PCT}% og ${LOCO_HSR_PCT}%) eða innan ${FMP_NEAR_POINTS} prósentustiga frá háhraðahlaupunum; í vélrænum og léttum drillum eru snörpu hreyfingarnar líka lesnar á móti leik (${FMP_BELOW_PCT}–${FMP_ABOVE_PCT}% = álíka). Þessi mörk eru val MicroPulse. Flokkunin er Catapult-skilgreining og engin rannsókn gefur mörk fyrir drill, svo þetta er sýnt en aldrei talið með.`,
};
