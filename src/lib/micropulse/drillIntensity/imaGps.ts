/**
 * IMA against GPS (2026-12-16, the coach: "ítarlegt explainability á mismuninum á IMA og GPS"). The type of a drill is
 * read from two sides that weigh the same (stimulus.ts); this says what the difference between them means:
 *   - what GPS alone would have said, and what IMA adds to it;
 *   - how far the players ran between hard movements, against their own matches (the two sensors in one number);
 *   - which players are high on one side only.
 * One run (`runImaGps`, for why.ts) and drill against drill (`drillsImaGps`). Nothing here is a new rule or a new
 * cut-off: the lines are the type's own. Shown, never judged. Rules, not AI. Pure.
 */
import type { IntensityDrill } from "./index";
import { IMA_HIGH_PCT, LOCO_HSR_PCT, MIXED_HSR_PCT, STIMULUS_LABEL, bothHigh, type Bi, type MeasuredStimulus, type StimulusPlayer, type StimulusRead } from "./stimulus";

/** Metres between hard movements within this % of the match read as "about as often" (the 10% used in why.ts). */
const ABOUT_PCT = 10;
/** "Of the three who ran most …" is only said from this many players (as in why.ts). */
const TOP = 3, TOP_MIN_PLAYERS = 8;

type Lang = "en" | "is";
const f = (n: number, d: number, l: Lang) => { const s = n.toFixed(d); return l === "is" ? s.replace(".", ",") : s; };

/** What the high-speed running says on its own: under MIXED_HSR_PCT it cannot tell a hard drill from an easy one. */
export type GpsAlone = "locomotive" | "mixed" | "little";
export const gpsAlone = (hsrPct: number): GpsAlone => (hsrPct >= LOCO_HSR_PCT ? "locomotive" : hsrPct >= MIXED_HSR_PCT ? "mixed" : "little");

/** Players by which side is high for them: hard movements ≥ IMA_HIGH_PCT, high-speed running ≥ LOCO_HSR_PCT. */
export type Sides = { ima: string[]; both: string[]; gps: string[]; neither: string[] };
export const SIDE_LABEL: Record<keyof Sides, Bi> = {
  ima: { en: "Only hard movements high — GPS alone would have missed them", is: "Aðeins kröftugar hreyfingar miklar — GPS eitt hefði misst af þeim" },
  both: { en: "Both high", is: "Hvort tveggja mikið" },
  gps: { en: "Only high-speed running high", is: "Aðeins háhraðahlaup mikið" },
  neither: { en: "Neither high", is: "Hvorugt mikið" },
};

export type RunImaGps = {
  alone: GpsAlone;
  /** The plain read in full sentences (the Post-Training page and the PDFs): the lead and the facts. */
  text: Bi;
  /** What GPS alone would have said and what IMA adds. */
  lead: Bi;
  facts: Bi[];
  /** Side by side: one question a row. */
  rows: Array<{ label: Bi; gps: Bi; ima: Bi }>;
  /** Metres covered between two hard movements, in the drill and in the players' matches. */
  mPer: { drill: number; match: number | null } | null;
  /** Players with both readings, by player id. */
  sides: Sides;
};

const CANT = {
  en: (h: number) => `GPS alone shows little high-speed running (${h}% of a match) and can't tell a hard drill from an easy one.`,
  is: (h: number) => `GPS eitt og sér sýnir lítið háhraðahlaup (${h}% af leik) og getur ekki greint erfitt drill frá léttu.`,
};

function lead(s: StimulusRead): Bi {
  const h = s.hsrPct as number, a = s.imaPct as number;
  switch (gpsAlone(h)) {
    case "locomotive":
      return bothHigh(s)
        ? { en: `GPS alone would have called it locomotive (${h}% of a match). IMA shows the same minutes were also full of hard starts, stops and turns (${a}%), which the high-speed metres don't show. That is why it is mixed.`, is: `GPS eitt og sér hefði sagt hlaupaálag (${h}% af leik). IMA sýnir að sömu mínútur voru líka fullar af kröftugum hröðunum, stoppum og snúningum (${a}%), sem háhraðametrarnir sýna ekki. Þess vegna er það blandað.` }
        : { en: `GPS alone says locomotive (${h}% of a match) and IMA doesn't change it: the hard movements stayed under their line (${a}%, high from ${IMA_HIGH_PCT}%).`, is: `GPS eitt og sér segir hlaupaálag (${h}% af leik) og IMA breytir því ekki: kröftugu hreyfingarnar voru undir sínum mörkum (${a}%, mikið frá ${IMA_HIGH_PCT}%).` };
    case "mixed":
      return a >= IMA_HIGH_PCT
        ? { en: `GPS alone says mixed: some high-speed running, not match level (${h}%). IMA was high (${a}%), so the hard part of the drill was the starts, stops and turns more than the running.`, is: `GPS eitt og sér segir blandað: nokkurt háhraðahlaup, ekki á við leik (${h}%). IMA var mikið (${a}%), svo erfiði hlutinn var frekar hraðanir, stopp og snúningar en hlaupin.` }
        : { en: `GPS alone says mixed: some high-speed running, not match level (${h}%). IMA was under its line too (${a}%, high from ${IMA_HIGH_PCT}%), so neither side stood out.`, is: `GPS eitt og sér segir blandað: nokkurt háhraðahlaup, ekki á við leik (${h}%). IMA var líka undir sínum mörkum (${a}%, mikið frá ${IMA_HIGH_PCT}%), svo hvorug hliðin skar sig úr.` };
    default:
      return a >= IMA_HIGH_PCT
        ? { en: `${CANT.en(h)} IMA shows where the effort was: hard starts, stops and turns at ${a}% of a match. That is why it is mechanical and not light.`, is: `${CANT.is(h)} IMA sýnir hvar erfiðið lá: kröftugar hraðanir, stopp og snúningar á ${a}% af leik. Þess vegna er það vélrænt en ekki létt.` }
        : { en: `${CANT.en(h)} IMA was under its line too (${a}%, high from ${IMA_HIGH_PCT}%), so it is light.`, is: `${CANT.is(h)} IMA var líka undir sínum mörkum (${a}%, mikið frá ${IMA_HIGH_PCT}%), svo það er létt.` };
  }
}

/** Both sides of one run. Null without a reading on both (then there is no difference to explain). */
export function runImaGps(s: StimulusRead, perMin: { hsr: number | null; matchHsr: number | null; matchIma: number | null }, players: ReadonlyArray<StimulusPlayer>): RunImaGps | null {
  const h = s.hsrPct, a = s.imaPct, im = s.imaPerMin;
  if (h == null || a == null || im == null) return null;
  const first = lead(s);
  const en = [first.en], is = [first.is];

  const mPer = s.mPerIma ? { drill: s.mPerIma, match: s.matchMPerIma ?? null } : null;
  if (mPer?.match) {
    const off = (mPer.drill / mPer.match - 1) * 100;
    const how: Bi = off <= -ABOUT_PCT ? { en: "they came closer together than in a match", is: "þær komu þéttar en í leik" }
      : off >= ABOUT_PCT ? { en: "they came further apart than in a match", is: "þær komu gisnar en í leik" }
      : { en: "about as close together as in a match", is: "álíka þétt og í leik" };
    en.push(`The players covered ${f(mPer.drill, 0, "en")} m between hard movements, against ${f(mPer.match, 0, "en")} m in their own matches: ${how.en}.`);
    is.push(`Leikmennirnir fóru ${f(mPer.drill, 0, "is")} m á milli kröftugra hreyfinga, á móti ${f(mPer.match, 0, "is")} m í leikjum þeirra sjálfra: ${how.is}.`);
  }

  const p = s.imaParts, sum = p ? p.accel + p.decel + p.cod : 0;
  if (p && sum > 0) {
    const share = Math.round((p.cod / sum) * 100);
    en.push(`Changes of direction were ${share}% of the hard movements; high-speed running counts none of them.`);
    is.push(`Stefnubreytingar voru ${share}% af kröftugu hreyfingunum; háhraðahlaup telur enga þeirra.`);
  }

  const both = players.filter((x) => !x.resting && x.hsrPct != null && x.imaPct != null);
  const sides: Sides = { ima: [], both: [], gps: [], neither: [] };
  for (const x of both) {
    const hi = (x.imaPct as number) >= IMA_HIGH_PCT, run = (x.hsrPct as number) >= LOCO_HSR_PCT;
    sides[hi ? (run ? "both" : "ima") : run ? "gps" : "neither"].push(x.playerId);
  }
  if (both.length && sides.ima.length) {
    const n = sides.ima.length, all = n === both.length && n > 1;
    en.push(`${all ? `All ${n} players were` : `${n} of ${both.length} players ${n === 1 ? "was" : "were"}`} high in hard movements but not in running, so GPS alone would not have shown their effort.`);
    is.push(`${all ? `Allir ${n} leikmennirnir voru` : `${n} af ${both.length} leikmönnum ${n === 1 ? "var" : "voru"}`} með mikið af kröftugum hreyfingum en ekki hlaupum, svo GPS eitt hefði ekki sýnt erfiðið hjá ${n === 1 ? "honum" : "þeim"}.`);
  }
  if (both.length >= TOP_MIN_PLAYERS) {
    const top = (k: "hsrPct" | "imaPct") => [...both].sort((x, y) => (y[k] as number) - (x[k] as number)).slice(0, TOP).map((x) => x.playerId);
    const ran = new Set(top("hsrPct")), same = top("imaPct").filter((id) => ran.has(id)).length;
    if (same === TOP) {
      en.push("Against their own matches, the three highest in running were also the three highest in hard movements.");
      is.push("Miðað við eigin leiki voru þeir þrír hæstu í hlaupum líka þeir þrír hæstu í kröftugum hreyfingum.");
    } else {
      en.push(`Against their own matches, ${same === 0 ? "none" : same} of the three highest in running ${same > 1 ? "were" : "was"} among the three highest in hard movements, so the running does not tell who moved hardest.`);
      is.push(`Miðað við eigin leiki ${same > 1 ? "voru" : "var"} ${same === 0 ? "enginn" : same} þeirra þriggja hæstu í hlaupum meðal þeirra þriggja hæstu í kröftugum hreyfingum, svo hlaupin segja ekki hver hreyfði sig kröftugast.`);
    }
  }

  const per = (v: number | null, unit: Bi): Bi => (v == null ? { en: "—", is: "—" } : { en: `${f(v, 1, "en")}${unit.en}`, is: `${f(v, 1, "is")}${unit.is}` });
  const m: Bi = { en: " m", is: " m" }, none: Bi = { en: "", is: "" };
  const alone = gpsAlone(h);
  const rows: RunImaGps["rows"] = [
    { label: { en: "Question it answers", is: "Spurningin sem það svarar" }, gps: { en: "How much did they run fast?", is: "Hve mikið hlupu þeir hratt?" }, ima: { en: "How often did they start, stop and turn hard?", is: "Hve oft tóku þeir af stað, stoppuðu og sneru kröftuglega?" } },
    { label: { en: "In the drill, per minute", is: "Í drillinu, á mínútu" }, gps: per(perMin.hsr, m), ima: per(im, none) },
    { label: { en: "In their matches, per minute", is: "Í leikjum þeirra, á mínútu" }, gps: per(perMin.matchHsr, m), ima: per(perMin.matchIma, none) },
    { label: { en: "% of match level", is: "% af leikstigi" }, gps: { en: `${h}%`, is: `${h}%` }, ima: { en: `${a}%`, is: `${a}%` } },
    { label: { en: "Counts as high from", is: "Telst mikið frá" }, gps: { en: `${LOCO_HSR_PCT}%`, is: `${LOCO_HSR_PCT}%` }, ima: { en: `${IMA_HIGH_PCT}%`, is: `${IMA_HIGH_PCT}%` } },
    {
      label: { en: "On its own it says", is: "Eitt og sér segir það" },
      gps: alone === "little" ? { en: "Little running, hard or easy unknown", is: "Lítið hlaup, óvíst hvort það var erfitt" } : alone === "mixed" ? { en: "Some running", is: "Nokkurt hlaup" } : { en: "Match-level running", is: "Hlaup á við leik" },
      ima: a >= IMA_HIGH_PCT ? { en: "Many hard movements", is: "Margar kröftugar hreyfingar" } : { en: "Not many for a drill", is: "Ekki margar miðað við drill" },
    },
  ];
  return { alone, text: { en: en.join(" "), is: is.join(" ") }, lead: first, facts: en.slice(1).map((x, i) => ({ en: x, is: is[i + 1] })), rows, mPer, sides };
}

// ── Drill against drill ─────────────────────────────────────────────────────────────────────────────────────────

/** What each sensor sees and misses, in plain words. */
export const SENSES: ReadonlyArray<{ key: "gps" | "ima"; name: Bi; sees: Bi; misses: Bi }> = [
  {
    key: "gps", name: { en: "GPS — how far and how fast", is: "GPS — hve langt og hve hratt" },
    sees: { en: "Distance, high-speed running and sprints, from where the player is on the pitch.", is: "Vegalengd, háhraðahlaup og spretti, út frá því hvar leikmaðurinn er á vellinum." },
    misses: { en: "A hard start, stop or turn over a few metres usually ends before high speed is reached and then adds nothing to the high-speed metres.", is: "Kröftug hröðun, stopp eða snúningur á fáum metrum endar yfirleitt áður en háhraða er náð og bætir þá engu við háhraðametrana." },
  },
  {
    key: "ima", name: { en: "IMA — how he moves", is: "IMA — hvernig hann hreyfir sig" },
    sees: { en: "Each hard acceleration, braking and change of direction, from the motion sensor in the same unit.", is: "Hverja kröftuga hraðaaukningu, hemlun og stefnubreytingu, úr hreyfinemanum í sama tæki." },
    misses: { en: "Long, steady running: he can run fast for a long way and it counts few movements. Each movement counts one, medium or high.", is: "Langt og jafnt hlaup: hann getur hlaupið hratt langa leið og það telst sem fáar hreyfingar. Hver hreyfing telur einn, hvort sem hún er miðlungs eða mikil." },
  },
];

export type DrillDot = { id: string; label: string; coded: boolean; name: string; type: MeasuredStimulus | null; hsrPct: number; imaPct: number; mPerIma: number | null; runs: number; lastDate: string };
export type DrillsImaGps = { verdict: Bi; facts: Bi[]; dots: DrillDot[] };

const short = (name: string) => name.replace(/\s*\([^()]*\)\s*$/, "").trim() || name;
const median = (xs: number[]) => { const v = [...xs].sort((x, y) => x - y), m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const list = (xs: string[], l: Lang) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${l === "is" ? "og" : "and"} ${xs[xs.length - 1]}`);

/** Every drill (warm-ups aside) with both readings: what GPS alone could not tell, and what IMA added. Null under two. */
export function drillsImaGps(drills: ReadonlyArray<IntensityDrill>): DrillsImaGps | null {
  const dots: DrillDot[] = [];
  const match: number[] = [];
  for (const d of drills) {
    const m = d.measured;
    if (d.kind === "warmup" || m?.hsrPct == null || m.imaPct == null) continue;
    dots.push({ id: d.id, label: d.code ?? short(d.name), coded: !!d.code, name: `${d.code ? `${d.code} ` : ""}${short(d.name)}`, type: m.type, hsrPct: m.hsrPct, imaPct: m.imaPct, mPerIma: m.mPerIma ?? null, runs: d.runs.length, lastDate: d.lastDate });
    if (m.matchMPerIma) match.push(m.matchMPerIma);
  }
  if (dots.length < 2) return null;
  const n = dots.length;
  const little = dots.filter((d) => gpsAlone(d.hsrPct) === "little").sort((a, b) => b.imaPct - a.imaPct);
  const hard = little.filter((d) => d.imaPct >= IMA_HIGH_PCT), easy = little.length - hard.length;
  const changed = dots.filter((d) => bothHigh(d));
  const facts: Bi[] = [];
  let verdict: Bi;
  if (hard.length && easy) {
    const t = hard[0], mech = STIMULUS_LABEL.mechanical, light = STIMULUS_LABEL.light;
    verdict = {
      en: `GPS alone can't tell ${little.length} of ${n} drills apart: all have little high-speed running. IMA shows ${hard.length} of them ${hard.length === 1 ? "was" : "were"} hard work (${mech.en.toLowerCase()}; most in ${t.name}, ${t.imaPct}% of a match) and ${easy} ${easy === 1 ? "was" : "were"} not (${light.en.toLowerCase()}).`,
      is: `GPS eitt og sér getur ekki greint ${little.length} af ${n} drillum í sundur: öll eru með lítið háhraðahlaup. IMA sýnir að ${hard.length} þeirra ${hard.length === 1 ? "var erfitt" : "voru erfið"} (${mech.is.toLowerCase()}; mest í ${t.name}, ${t.imaPct}% af leik) en ${easy} ekki (${light.is.toLowerCase()}).`,
    };
  } else if (hard.length) {
    const t = hard[0];
    verdict = {
      en: `IMA shows what GPS alone would have missed in ${hard.length} of ${n} drills: little high-speed running but many hard movements, most in ${t.name} (${t.imaPct}% of a match against ${t.hsrPct}% in running).`,
      is: `IMA sýnir það sem GPS eitt hefði misst af í ${hard.length} af ${n} drillum: lítið háhraðahlaup en margar kröftugar hreyfingar, mest í ${t.name} (${t.imaPct}% af leik á móti ${t.hsrPct}% í hlaupum).`,
    };
  } else {
    verdict = {
      en: `No drill with little high-speed running reached ${IMA_HIGH_PCT}% in hard movements, so here GPS alone would not have missed a hard drill.`,
      is: `Ekkert drill með lítið háhraðahlaup náði ${IMA_HIGH_PCT}% í kröftugum hreyfingum, svo hér hefði GPS eitt ekki misst af erfiðu drilli.`,
    };
  }
  if (changed.length) {
    const names = (l: Lang) => list(changed.slice(0, 3).map((d) => d.name), l) + (changed.length > 3 ? (l === "is" ? ` og ${changed.length - 3} í viðbót` : ` and ${changed.length - 3} more`) : "");
    facts.push({
      en: `GPS alone would have called ${names("en")} locomotive; IMA shows many hard movements too, so ${changed.length === 1 ? "it is" : "they are"} mixed.`,
      is: `GPS eitt og sér hefði sagt að ${names("is")} væri hlaupaálag; IMA sýnir líka margar kröftugar hreyfingar, svo það er blandað.`,
    });
  }
  const spaced = dots.filter((d): d is DrillDot & { mPerIma: number } => d.mPerIma != null).sort((a, b) => a.mPerIma - b.mPerIma);
  if (spaced.length >= 2) {
    const lo = spaced[0], hi = spaced[spaced.length - 1], mt = match.length ? median(match) : null;
    facts.push({
      en: `Hard movements come closest together in ${lo.name}, one every ${f(lo.mPerIma, 0, "en")} m, and furthest apart in ${hi.name}, every ${f(hi.mPerIma, 0, "en")} m${mt != null ? ` (in the players' matches every ${f(mt, 0, "en")} m)` : ""}. Close together is not the same as hard: a drill that covers little ground reads that way too.`,
      is: `Kröftugar hreyfingar koma þéttast í ${lo.name}, ein á hverja ${f(lo.mPerIma, 0, "is")} m, og gisnast í ${hi.name}, á hverja ${f(hi.mPerIma, 0, "is")} m${mt != null ? ` (í leikjum leikmannanna á hverja ${f(mt, 0, "is")} m)` : ""}. Þétt er ekki það sama og erfitt: drill sem fer stutta vegalengd lest líka þannig.`,
    });
  }
  const aIma = dots.filter((d) => d.imaPct >= 100).length, aHsr = dots.filter((d) => d.hsrPct >= 100).length;
  facts.push({
    en: `${aIma} of ${n} drills are at or above a match in hard movements, ${aHsr} in high-speed running. Small spaces give many starts and stops and little room for speed, so high starts at ${IMA_HIGH_PCT}% for IMA and ${LOCO_HSR_PCT}% for running.`,
    is: `${aIma} af ${n} drillum eru á við leik eða meira í kröftugum hreyfingum, ${aHsr} í háhraðahlaupi. Lítið pláss gefur margar hraðanir og stopp en lítið rými fyrir hraða, svo mikið byrjar í ${IMA_HIGH_PCT}% í IMA og ${LOCO_HSR_PCT}% í hlaupum.`,
  });
  return { verdict, facts, dots };
}

export const IMA_GPS_METHOD: Bi = {
  en: `IMA against GPS: both are read from the same unit, the same players and the same minutes, each against the player's own matches. “GPS alone” = the type the high-speed running would give without IMA (${LOCO_HSR_PCT}% and more locomotive, ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}% mixed, under ${MIXED_HSR_PCT}% it can't tell). Metres between hard movements = the players' distance per minute ÷ their hard movements per minute, the same sum for their matches. The lines are MicroPulse's, not a number from a study. Motion sensors have been used to read movement demands beside running in elite football (Green et al. 2023, Sci Med Footb 7(1):15–24). Shown, not judged.`,
  is: `IMA á móti GPS: hvort tveggja er lesið úr sama tæki, sömu leikmönnum og sömu mínútum, miðað við leiki hvers leikmanns. „GPS eitt og sér“ = gerðin sem háhraðahlaupin gæfu án IMA (${LOCO_HSR_PCT}% og meira hlaupaálag, ${MIXED_HSR_PCT}–${LOCO_HSR_PCT}% blandað, undir ${MIXED_HSR_PCT}% er ekki hægt að segja til). Metrar á milli kröftugra hreyfinga = vegalengd leikmannanna á mínútu ÷ kröftugar hreyfingar þeirra á mínútu, sami útreikningur fyrir leikina. Mörkin eru MicroPulse, ekki tala úr rannsókn. Hreyfinemar hafa verið notaðir til að lesa hreyfikröfur við hlið hlaupa í afreksfótbolta (Green o.fl. 2023, Sci Med Footb 7(1):15–24). Sýnt, ekki dæmt.`,
};
