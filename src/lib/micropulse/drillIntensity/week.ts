/**
 * Lið 3 (2026-12-15): the week, planned against played. Each training day's goal (mechanical / locomotive / mixed —
 * the coach's Week setup, else the Meso block, else the MD day: MD-4 mechanical, MD-3 and MD-2 locomotive as
 * plannedSessionLoad has them) against what each drill that day actually played as (stimulus.ts, each player against
 * his own match level). Two kinds of miss are told apart, because they need different fixes:
 *   - "missed": the drill was meant to give the day's type and did not → the drill (pitch, players, rules);
 *   - "other plan": the drill was meant to give another type and did → the choice of drill for the day.
 * Activation (MD-1) and top-up (MD+1) days, match days and days without a goal are shown, not judged. Warm-ups,
 * cool-downs and technical drills that played light are listed, never counted. Counted by drills and by minutes.
 * Shown, not judged against a target: no colour, never the readiness colour. Rules, not AI. Pure; the loader reads.
 */
import type { EnoughDayType } from "@/lib/micropulse/sessionEnough";
import { isCoolDown } from "@/lib/micropulse/drillReport/hr";
import { shortDrillName, type Bi, type IntensityDrill } from "./index";
import { pitchFix, STIMULUS_LABEL, type MeasuredStimulus } from "./stimulus";

/** Day goals the week is judged on. */
export type WeekGoal = "mechanical" | "locomotive" | "mixed";
export type WeekDayInput = {
  date: string;
  mdLabel: string | null;
  /** The planned day type (sessionEnough's resolveDayTypes, else the MD day). */
  goal: EnoughDayType | null;
  goalSource: "week_setup" | "meso" | "md" | null;
  match: boolean;
};
export type WeekDrillStatus = "on" | "missed" | "other_plan" | "light" | "untyped" | "not_judged";
export type WeekDrill = {
  id: string;
  name: string;
  code: string | null;
  planned: string | null;
  played: MeasuredStimulus | null;
  min: number | null;
  status: WeekDrillStatus;
  /** For a missed drill: the pitch that would more likely give its type, read from that day's run (a suggestion). */
  pitchFix: Bi | null;
};
export type WeekDay = {
  date: string;
  mdLabel: string | null;
  goal: EnoughDayType | null;
  goalSource: WeekDayInput["goalSource"];
  match: boolean;
  judged: boolean;
  drills: WeekDrill[];
  /** Drills counted (typed, with a conditioning plan or played as one) and those that gave the day's type. */
  counted: number;
  on: number;
  minCounted: number;
  minOn: number;
  line: Bi;
};
export type DrillWeek = { weekStart: string; days: WeekDay[]; verdict: Bi; facts: Bi[]; confidence: Bi };

const DAY = 86_400_000;
export const mondayOf = (date: string): string => {
  const t = Date.parse(`${date}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - dow * DAY).toISOString().slice(0, 10);
};
const isGoal = (g: EnoughDayType | null): g is WeekGoal => g === "mechanical" || g === "locomotive" || g === "mixed";
const low = (b: Bi): Bi => ({ en: b.en.toLowerCase(), is: b.is.toLowerCase() });
const GOAL_DAY: Record<WeekGoal, Bi> = {
  mechanical: { en: "mechanical day", is: "vélrænn dagur" },
  locomotive: { en: "locomotive day", is: "hlaupadagur" },
  mixed: { en: "mixed day", is: "blandaður dagur" },
};
const GOAL_DAYS: Record<WeekGoal, Bi> = {
  mechanical: { en: "mechanical days", is: "vélrænir dagar" },
  locomotive: { en: "locomotive days", is: "hlaupadagar" },
  mixed: { en: "mixed days", is: "blandaðir dagar" },
};
/** "2 of 3 drills gave it" / "1 af 1 drilli gaf það". */
const ofDrills = (on: number, n: number): Bi => ({
  en: `${on} of ${n} drill${n === 1 ? "" : "s"} gave it`,
  is: `${on} af ${n} ${n === 1 ? "drilli" : "drillum"} ${on === 1 ? "gaf" : "gáfu"} það`,
});
const OTHER_DAY: Record<"activation" | "topup", Bi> = {
  activation: { en: "activation day", is: "virkjunardagur" },
  topup: { en: "top-up day", is: "uppbótardagur" },
};
const SOURCE: Record<"week_setup" | "meso" | "md", Bi> = {
  week_setup: { en: "Week setup", is: "Vikuuppsetning" },
  meso: { en: "Meso plan", is: "Meso-áætlun" },
  md: { en: "MD day", is: "MD-dagur" },
};
const wd = (date: string, lang: "en" | "is") => {
  const d = new Date(`${date}T00:00:00Z`);
  const names = lang === "is" ? ["sun.", "mán.", "þri.", "mið.", "fim.", "fös.", "lau."] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${names[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}`;
};

/** What happened to each drill, in words (screen + PDF). */
export const WEEK_STATUS_TEXT: Record<WeekDrillStatus, Bi> = {
  on: { en: "gave the day's type", is: "gaf gerð dagsins" },
  missed: { en: "missed its type", is: "missti gerðina" },
  other_plan: { en: "planned for another type", is: "skipulagt fyrir aðra gerð" },
  light: { en: "light / technical — not counted", is: "létt / tækni — ekki talið" },
  untyped: { en: "no type to read", is: "engin gerð til að lesa" },
  not_judged: { en: "shown, not judged", is: "sýnt, ekki metið" },
};
/** The day's goal, as a heading (screen + PDF). */
export const WEEK_GOAL_LABEL: Record<string, Bi> = {
  mechanical: { en: "Mechanical day", is: "Vélrænn dagur" },
  locomotive: { en: "Locomotive day", is: "Hlaupadagur" },
  mixed: { en: "Mixed day", is: "Blandaður dagur" },
  activation: { en: "Activation day", is: "Virkjunardagur" },
  topup: { en: "Top-up day", is: "Uppbótardagur" },
};

export const WEEK_METHOD: Bi = {
  en: "Each training day's goal comes from Week setup, else the Meso plan, else the MD day (MD-4 mechanical, MD-3 and MD-2 locomotive). Each drill's type is what it played as that day, each player against his own match level (hard movements, IMA, and high-speed running per minute, weighed the same; see the drill-type page). A drill counts when it was meant to be, or played as, mechanical, mixed or locomotive; warm-ups, cool-downs and technical drills that played light are listed, not counted. \"Missed\" = it was meant to give the day's type and did not (look at the pitch, players or rules); \"other plan\" = it was meant to give another type (look at the choice of drill). Activation and top-up days are shown, not judged. Shown, not judged against a target.",
  is: "Markmið hvers æfingadags kemur úr vikuuppsetningu, annars úr Meso-áætlun, annars af MD-deginum (MD-4 vélrænt, MD-3 og MD-2 hlaupaálag). Gerð hvers drills er það sem það spilaðist sem þann dag, hver leikmaður miðað við eigið leikstig (kröftugar hreyfingar, IMA, og háhraðahlaup á mínútu, vega jafnt; sjá síðuna um gerð drilla). Drill telst með þegar það átti að vera, eða spilaðist sem, vélrænt, blandað eða hlaupaálag; upphitun, niðurskokk og tæknidrill sem spiluðust létt eru sýnd, ekki talin. „Missti“ = það átti að gefa gerð dagsins og gerði það ekki (skoðaðu völl, fjölda eða reglur); „önnur áætlun“ = það átti að gefa aðra gerð (skoðaðu val á drilli). Virkjunar- og uppbótardagar eru sýndir, ekki metnir. Sýnt, ekki metið á móti markmiði.",
};

/** The pitch suggestion from the day's own run — not the drill's mean, which can sit on plan when one day missed. */
const runFix = (d: IntensityDrill, s: IntensityDrill["measured"] | IntensityDrill["runs"][number]["stimulus"] | null) =>
  pitchFix(d.planned, s ?? null, { category: d.category, drill_format: d.drillFormat ?? null, field_length_m: d.lengthM, field_width_m: d.widthM, area_per_player_m2: d.areaPerPlayer, transfer_areas: d.transferAreas });

/** Every week with drill runs, newest first. */
export function buildDrillWeeks(drills: IntensityDrill[], days: WeekDayInput[]): DrillWeek[] {
  const dayIn = new Map(days.map((d) => [d.date, d]));
  const byDate = new Map<string, WeekDrill[]>();
  for (const d of drills) {
    if (d.kind === "warmup" || isCoolDown(d.name)) continue;
    for (const r of d.runs) {
      const goal = dayIn.get(r.date)?.goal ?? null;
      const played = r.stimulus?.type ?? null;
      const planned = d.planned?.type ?? null;
      const conditioning = (planned != null && planned !== "technical") || (played != null && played !== "light");
      let status: WeekDrillStatus;
      if (!isGoal(goal)) status = "not_judged";
      else if (!conditioning) status = played == null ? "untyped" : "light";
      else if (played == null) status = "untyped";
      else if (played === goal) status = "on";
      else if (planned === goal) status = "missed";
      else status = "other_plan";
      const list = byDate.get(r.date) ?? [];
      list.push({ id: d.id, name: shortDrillName(d.name), code: d.code, planned, played, min: r.min, status, pitchFix: status === "missed" ? runFix(d, r.stimulus ?? null) : null });
      byDate.set(r.date, list);
    }
  }
  const weeks = new Map<string, WeekDay[]>();
  for (const [date, list] of byDate) {
    const inp = dayIn.get(date) ?? { date, mdLabel: null, goal: null, goalSource: null, match: false };
    const goal = inp.goal;
    const judged = isGoal(goal) && !inp.match;
    const counted = judged ? list.filter((x) => x.status === "on" || x.status === "missed" || x.status === "other_plan") : [];
    const on = counted.filter((x) => x.status === "on");
    const mins = (xs: WeekDrill[]) => Math.round(xs.reduce((a, x) => a + (x.min ?? 0), 0));
    const md = inp.mdLabel ? `${inp.mdLabel} · ` : "";
    let line: Bi;
    if (inp.match) line = { en: `${md}match day — not judged.`, is: `${md}leikdagur — ekki metið.` };
    else if (judged) {
      const g = GOAL_DAY[goal as WeekGoal];
      line = counted.length
        ? { en: `${md}${g.en}: ${ofDrills(on.length, counted.length).en} (${mins(on)} of ${mins(counted)} min).`, is: `${md}${g.is}: ${ofDrills(on.length, counted.length).is} (${mins(on)} af ${mins(counted)} mín.).` }
        : { en: `${md}${g.en}: no drill with a type to read.`, is: `${md}${g.is}: ekkert drill með gerð til að lesa.` };
    } else if (goal === "activation" || goal === "topup") {
      const g = OTHER_DAY[goal];
      line = { en: `${md}${g.en} — the types are shown, not judged.`, is: `${md}${g.is} — gerðirnar sýndar, ekki metnar.` };
    } else line = { en: `${md}no goal set for the day — the types are shown, not judged.`, is: `${md}ekkert markmið fyrir daginn — gerðirnar sýndar, ekki metnar.` };
    const day: WeekDay = {
      date, mdLabel: inp.mdLabel, goal, goalSource: inp.goalSource, match: inp.match, judged,
      drills: list.sort((a, b) => (b.min ?? 0) - (a.min ?? 0)), counted: counted.length, on: on.length,
      minCounted: mins(counted), minOn: mins(on), line,
    };
    const wk = mondayOf(date);
    weeks.set(wk, [...(weeks.get(wk) ?? []), day]);
  }
  return [...weeks.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([weekStart, ds]) => weekOf(weekStart, ds.sort((a, b) => a.date.localeCompare(b.date))));
}

function weekOf(weekStart: string, days: WeekDay[]): DrillWeek {
  const judged = days.filter((d) => d.judged && d.counted > 0);
  const counted = judged.reduce((a, d) => a + d.counted, 0);
  const on = judged.reduce((a, d) => a + d.on, 0);
  const all = judged.flatMap((d) => d.drills);
  const missed = all.filter((x) => x.status === "missed");
  const other = all.filter((x) => x.status === "other_plan");
  let verdict: Bi;
  if (!judged.length) {
    verdict = days.some((d) => isGoal(d.goal))
      ? { en: "No drill with a type to read on this week's mechanical, locomotive or mixed days.", is: "Ekkert drill með gerð til að lesa á vélrænum, blönduðum eða hlaupadögum vikunnar." }
      : { en: "No mechanical, locomotive or mixed day this week to read the drills against — set the days' goals in Week setup.", is: "Enginn vélrænn, blandaður eða hlaupadagur í vikunni til að lesa drillin á móti — settu markmið daganna í vikuuppsetningu." };
  } else {
    // One entry per goal, the days of that goal added up.
    const per = (["mechanical", "locomotive", "mixed"] as WeekGoal[]).flatMap((g) => {
      const ds = judged.filter((d) => d.goal === g);
      if (!ds.length) return [];
      const a = ds.reduce((x, d) => x + d.on, 0), b = ds.reduce((x, d) => x + d.counted, 0);
      const name = ds.length > 1 ? GOAL_DAYS[g] : GOAL_DAY[g];
      return [{ en: `${name.en} ${a} of ${b}`, is: `${name.is} ${a} af ${b}` }];
    });
    verdict = {
      en: `${on} of ${counted} drill${counted === 1 ? "" : "s"} gave the type ${counted === 1 ? "its" : "their"} day was planned for (${per.map((p) => p.en).join(", ")}).`,
      is: `${on} af ${counted} ${counted === 1 ? "drilli" : "drillum"} ${on === 1 ? "gaf" : "gáfu"} gerðina sem dagurinn var skipulagður fyrir (${per.map((p) => p.is).join(", ")}).`,
    };
  }
  const facts: Bi[] = [];
  const names = (xs: WeekDrill[]) => [...new Set(xs.map((x) => x.code ?? x.name))].slice(0, 4).join(", ");
  if (missed.length) {
    facts.push({
      en: `Meant to give the day's type and did not: ${names(missed)} — look at the pitch, the players or the rules (each has a pitch suggestion on its drill page when the pitch is the lever).`,
      is: `Áttu að gefa gerð dagsins en gerðu það ekki: ${names(missed)} — skoðaðu völlinn, fjöldann eða reglurnar (tillaga um völl er á síðu drillsins þegar völlurinn skiptir máli).`,
    });
  }
  if (other.length) {
    const ex = other[0];
    facts.push({
      en: `Picked for another type: ${names(other)}${ex.planned ? ` (e.g. ${ex.code ?? ex.name} is planned ${low(STIMULUS_LABEL[ex.planned as keyof typeof STIMULUS_LABEL] ?? { en: ex.planned, is: ex.planned }).en})` : ""} — a drill planned for the day's type would fit better.`,
      is: `Valin fyrir aðra gerð: ${names(other)}${ex.planned ? ` (t.d. er ${ex.code ?? ex.name} skipulagt ${low(STIMULUS_LABEL[ex.planned as keyof typeof STIMULUS_LABEL] ?? { en: ex.planned, is: ex.planned }).is})` : ""} — drill skipulagt fyrir gerð dagsins passar betur.`,
    });
  }
  const notJudged = days.filter((d) => !d.judged);
  if (notJudged.length) {
    facts.push({
      en: `Shown, not judged: ${notJudged.map((d) => wd(d.date, "en")).join(", ")} (activation, top-up, match or no goal).`,
      is: `Sýnt, ekki metið: ${notJudged.map((d) => wd(d.date, "is")).join(", ")} (virkjun, uppbót, leikur eða ekkert markmið).`,
    });
  }
  const srcs = [...new Set(days.filter((d) => d.judged).map((d) => d.goalSource).filter((s): s is "week_setup" | "meso" | "md" => !!s))];
  const untyped = days.flatMap((d) => d.drills).filter((x) => x.status === "untyped").length;
  const confidence: Bi = {
    en: `${counted} drill${counted === 1 ? "" : "s"} counted${untyped ? `, ${untyped} without a type (no match level to read against)` : ""}. Day goals from ${srcs.length ? srcs.map((s) => SOURCE[s].en).join(" and ") : "—"}. One week is a few runs: the same game can read quite differently from one day to the next (Clubb 2022).`,
    is: `${counted} drill talin${untyped ? `, ${untyped} án gerðar (ekkert leikstig til að lesa á móti)` : ""}. Markmið daga úr ${srcs.length ? srcs.map((s) => SOURCE[s].is).join(" og ") : "—"}. Ein vika er fáar keyrslur: sama spilið getur komið mjög ólíkt út milli daga (Clubb 2022).`,
  };
  return { weekStart, days, verdict, facts, confidence };
}
