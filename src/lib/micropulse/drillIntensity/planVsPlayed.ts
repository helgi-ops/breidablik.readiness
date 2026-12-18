/**
 * Roadmap 2027 item 5 (2026-12-18): planned against played, per session and over the season. Each judged training day
 * (week.ts: a mechanical, locomotive or mixed goal from Week setup, the Meso plan or the MD day) gets one line — the
 * type the session played as, against the type it was planned as. The session's type = the type that most of its
 * counted drill minutes played as (each drill each player against his own match level, stimulus.ts); when no type
 * has more than half the minutes the session is "split", never forced into one. Days without a drill tied to a GPS
 * period are not read (the whole session is not typed: warm-up and rest would thin every number).
 * Over the season the sessions are added up by goal, by MD day and by month. Shown, not judged against a target: no
 * colour, never the readiness colour. Rules, not AI. Pure.
 */
import type { Bi } from "./index";
import { STIMULUS_LABEL, type MeasuredStimulus } from "./stimulus";
import type { DrillWeek, WeekDay, WeekDrill, WeekGoal } from "./week";

export type PlayedAs = MeasuredStimulus | "split";
export type SessionPlayed = {
  played: PlayedAs;
  /** Minutes (or drills, when no drill has minutes) of the played type, and all counted. */
  share: number;
  total: number;
  byMinutes: boolean;
};
export type SessionGrade = {
  date: string;
  mdLabel: string | null;
  goal: WeekGoal;
  played: PlayedAs;
  asPlanned: boolean;
  line: Bi;
};

/** More than this share of the counted minutes = the session's type. */
export const SESSION_TYPE_SHARE = 0.5;

const COUNTED = new Set(["on", "missed", "other_plan"]);
const isGoal = (g: string | null): g is WeekGoal => g === "mechanical" || g === "locomotive" || g === "mixed";
const lower = (b: Bi): Bi => ({ en: b.en.toLowerCase(), is: b.is.toLowerCase() });
export const PLAYED_LABEL: Record<PlayedAs, Bi> = {
  ...STIMULUS_LABEL,
  light: { en: "Light", is: "Létt" },
  split: { en: "Split (no one type)", is: "Skipt (engin ein gerð)" },
};
const typeWord = (t: PlayedAs): Bi => lower(PLAYED_LABEL[t]);

/** The type the session played as, from its counted drills (null when none has a type). */
export function sessionPlayed(drills: WeekDrill[]): SessionPlayed | null {
  const xs = drills.filter((d) => COUNTED.has(d.status) && d.played != null);
  if (!xs.length) return null;
  const byMinutes = xs.some((d) => (d.min ?? 0) > 0);
  const w = (d: WeekDrill) => (byMinutes ? d.min ?? 0 : 1);
  const per = new Map<MeasuredStimulus, number>();
  for (const d of xs) per.set(d.played as MeasuredStimulus, (per.get(d.played as MeasuredStimulus) ?? 0) + w(d));
  const total = [...per.values()].reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  const [top, topV] = [...per.entries()].sort((a, b) => b[1] - a[1])[0];
  const played: PlayedAs = topV / total > SESSION_TYPE_SHARE ? top : "split";
  return { played, share: Math.round(topV), total: Math.round(total), byMinutes };
}

/** One line for a judged day with a typed drill; null otherwise. */
export function gradeDay(day: WeekDay): SessionGrade | null {
  if (!day.judged || !isGoal(day.goal)) return null;
  const p = sessionPlayed(day.drills);
  if (!p) return null;
  const goal = day.goal;
  const asPlanned = p.played === goal;
  const of: Bi = p.byMinutes
    ? { en: `${p.share} of ${p.total} min`, is: `${p.share} af ${p.total} mín.` }
    : { en: `${p.share} of ${p.total} drill${p.total === 1 ? "" : "s"}`, is: `${p.share} af ${p.total} ${p.total === 1 ? "drilli" : "drillum"}` };
  // The drill that pulled the session off its plan: most minutes of a type other than the goal.
  const off = asPlanned ? [] : day.drills.filter((d) => COUNTED.has(d.status) && d.played != null && d.played !== goal).sort((a, b) => (b.min ?? 0) - (a.min ?? 0));
  const mover = off[0] ? { name: off[0].code ?? off[0].name, min: off[0].min, played: off[0].played as MeasuredStimulus } : null;
  const md = day.mdLabel ? `${day.mdLabel} · ` : "";
  const g = typeWord(goal);
  let line: Bi;
  if (asPlanned) line = { en: `${md}Planned ${g.en}, played ${g.en} (${of.en}).`, is: `${md}Skipulagt ${g.is}, spilaðist ${g.is} (${of.is}).` };
  else if (p.played === "split") {
    line = {
      en: `${md}Planned ${g.en}, played split — no type had more than half the ${p.byMinutes ? "minutes" : "drills"}${mover ? `; most off-plan: ${mover.name} (${typeWord(mover.played).en})` : ""}.`,
      is: `${md}Skipulagt ${g.is}, spilaðist skipt — engin gerð með meira en helming ${p.byMinutes ? "mínútnanna" : "drillanna"}${mover ? `; mest utan áætlunar: ${mover.name} (${typeWord(mover.played).is})` : ""}.`,
    };
  } else {
    const t = typeWord(p.played);
    line = {
      en: `${md}Planned ${g.en}, played ${t.en} (${of.en})${mover ? `; most of it: ${mover.name}${mover.min != null ? `, ${Math.round(mover.min)} min` : ""}` : ""}.`,
      is: `${md}Skipulagt ${g.is}, spilaðist ${t.is} (${of.is})${mover ? `; mest af því: ${mover.name}${mover.min != null ? `, ${Math.round(mover.min)} mín` : ""}` : ""}.`,
    };
  }
  return { date: day.date, mdLabel: day.mdLabel, goal, played: p.played, asPlanned, line };
}

export type SeasonRow = { key: string; label: Bi; sessions: number; asPlanned: number; played: Partial<Record<PlayedAs, number>> };
export type SeasonRead = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  from: string | null;
  to: string | null;
  sessions: SessionGrade[];
  byGoal: SeasonRow[];
  byMd: SeasonRow[];
  byMonth: SeasonRow[];
  /** Judged days whose drills had no type to read (only light, warm-up or untyped drills). */
  unread: number;
};

export const PLAN_VS_PLAYED_METHOD: Bi = {
  en: `Each training day's plan is its goal (Week setup, else the Meso plan, else the MD day: MD-4 mechanical, MD-3 and MD-2 locomotive). What it played as is the type that more than half its counted drill minutes played as — each drill each player against his own match level (see the drill-type page). When no type has more than half, the session is "split". Warm-ups, cool-downs and technical drills that played light are not counted; activation, top-up and match days are not judged; days with no drill tied to a GPS period are not read. Shown, not judged against a target.`,
  is: `Áætlun hvers æfingadags er markmið hans (vikuuppsetning, annars Meso-áætlun, annars MD-dagurinn: MD-4 vélrænt, MD-3 og MD-2 hlaupaálag). Það sem hann spilaðist sem er gerðin sem meira en helmingur taldra drillumínútna spilaðist sem — hvert drill, hver leikmaður á móti eigin leikstigi (sjá síðuna um gerð drilla). Þegar engin gerð hefur meira en helming er æfingin „skipt“. Upphitun, niðurskokk og tæknidrill sem spiluðust létt eru ekki talin; virkjunar-, uppbótar- og leikdagar eru ekki metnir; dagar án drills tengds GPS-kafla eru ekki lesnir. Sýnt, ekki metið á móti markmiði.`,
};

const GOAL_DAYS: Record<WeekGoal, Bi> = {
  mechanical: { en: "Mechanical days", is: "Vélrænir dagar" },
  locomotive: { en: "Locomotive days", is: "Hlaupadagar" },
  mixed: { en: "Mixed days", is: "Blandaðir dagar" },
};
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_IS = ["jan.", "feb.", "mar.", "apr.", "maí", "jún.", "júl.", "ágú.", "sep.", "okt.", "nóv.", "des."];
const fmtDate = (d: string, lang: "en" | "is") => {
  const [y, m, dd] = d.split("-").map(Number);
  return lang === "en" ? `${dd} ${MONTHS_EN[m - 1]} ${y}` : `${dd}. ${MONTHS_IS[m - 1]} ${y}`;
};

function rows(sessions: SessionGrade[], keyOf: (s: SessionGrade) => string, labelOf: (k: string) => Bi, order: (a: string, b: string) => number): SeasonRow[] {
  const m = new Map<string, SessionGrade[]>();
  for (const s of sessions) m.set(keyOf(s), [...(m.get(keyOf(s)) ?? []), s]);
  return [...m.entries()].sort((a, b) => order(a[0], b[0])).map(([key, xs]) => {
    const played: Partial<Record<PlayedAs, number>> = {};
    for (const s of xs) played[s.played] = (played[s.played] ?? 0) + 1;
    return { key, label: labelOf(key), sessions: xs.length, asPlanned: xs.filter((s) => s.asPlanned).length, played };
  });
}

/** Planned against played over every week with drill reads (newest week first in, any order works). */
export function buildSeasonRead(weeks: DrillWeek[]): SeasonRead {
  const days = weeks.flatMap((w) => w.days).sort((a, b) => a.date.localeCompare(b.date));
  const sessions = days.map(gradeDay).filter((g): g is SessionGrade => g != null);
  const unread = days.filter((d) => d.judged && isGoal(d.goal) && !sessionPlayed(d.drills)).length;
  const from = sessions[0]?.date ?? null, to = sessions[sessions.length - 1]?.date ?? null;
  const goalOrder: WeekGoal[] = ["mechanical", "locomotive", "mixed"];
  const byGoal = rows(sessions, (s) => s.goal, (k) => GOAL_DAYS[k as WeekGoal], (a, b) => goalOrder.indexOf(a as WeekGoal) - goalOrder.indexOf(b as WeekGoal));
  const mdNum = (k: string) => (k === "—" ? 99 : Number(k.replace("MD", "")) || 0);
  const byMd = rows(sessions, (s) => s.mdLabel ?? "—", (k) => (k === "—" ? { en: "No match near", is: "Enginn leikur nálægt" } : { en: k, is: k }), (a, b) => mdNum(a) - mdNum(b));
  const byMonth = rows(sessions, (s) => s.date.slice(0, 7), (k) => {
    const [y, m] = k.split("-").map(Number);
    return { en: `${MONTHS_EN[m - 1]} ${y}`, is: `${MONTHS_IS[m - 1]} ${y}` };
  }, (a, b) => a.localeCompare(b));

  if (!sessions.length) {
    return {
      verdict: unread
        ? { en: `No session to read yet: ${unread} planned day${unread === 1 ? "" : "s"} had no drill with a type to read.`, is: `Engin æfing til að lesa enn: ${unread} ${unread === 1 ? "skipulagður dagur var" : "skipulagðir dagar voru"} án drills með gerð til að lesa.` }
        : { en: "No mechanical, locomotive or mixed training day with drills to read yet.", is: "Enginn vélrænn, blandaður eða hlaupadagur með drillum til að lesa enn." },
      facts: [], confidence: { en: "Nothing read.", is: "Ekkert lesið." }, from, to, sessions, byGoal, byMd, byMonth, unread,
    };
  }

  const n = sessions.length, on = sessions.filter((s) => s.asPlanned).length;
  const verdict: Bi = {
    en: `${on} of ${n} training session${n === 1 ? "" : "s"} played as planned (${byGoal.map((r) => `${r.label.en.toLowerCase()} ${r.asPlanned} of ${r.sessions}`).join(", ")}).`,
    is: `${on} af ${n} ${n === 1 ? "æfingu" : "æfingum"} ${on === 1 ? "spilaðist" : "spiluðust"} eins og skipulagt var (${byGoal.map((r) => `${r.label.is.toLowerCase()} ${r.asPlanned} af ${r.sessions}`).join(", ")}).`,
  };

  const facts: Bi[] = [];
  // Where the plan leaks most: the goal with the largest share off plan, and what those sessions played as instead.
  const leaks = byGoal.filter((r) => r.sessions - r.asPlanned > 0).sort((a, b) => (b.sessions - b.asPlanned) / b.sessions - (a.sessions - a.asPlanned) / a.sessions || b.sessions - a.sessions);
  for (const r of leaks.slice(0, 2)) {
    const instead = (Object.entries(r.played) as Array<[PlayedAs, number]>).filter(([t]) => t !== r.key).sort((a, b) => b[1] - a[1])[0];
    if (!instead) continue;
    facts.push({
      en: `${r.label.en}: ${r.sessions - r.asPlanned} of ${r.sessions} played as something else — most often ${typeWord(instead[0]).en} (${instead[1]}).`,
      is: `${r.label.is}: ${r.sessions - r.asPlanned} af ${r.sessions} ${r.sessions - r.asPlanned === 1 ? "spilaðist" : "spiluðust"} sem annað — oftast ${typeWord(instead[0]).is} (${instead[1]}).`,
    });
  }
  // The direction over time: the latest month with sessions against the months before (shown, not judged).
  if (byMonth.length >= 2) {
    const last = byMonth[byMonth.length - 1];
    const before = byMonth.slice(0, -1).reduce((a, r) => ({ s: a.s + r.sessions, o: a.o + r.asPlanned }), { s: 0, o: 0 });
    facts.push({
      en: `${last.label.en}: ${last.asPlanned} of ${last.sessions} as planned; the months before: ${before.o} of ${before.s}.`,
      is: `${last.label.is}: ${last.asPlanned} af ${last.sessions} eins og skipulagt; mánuðirnir á undan: ${before.o} af ${before.s}.`,
    });
  } else if (!facts.length) {
    facts.push({ en: "Every read session played as planned.", is: "Allar lesnar æfingar spiluðust eins og skipulagt var." });
  }

  const split = sessions.filter((s) => s.played === "split").length;
  const confidence: Bi = {
    en: `${n} session${n === 1 ? "" : "s"} read, ${fmtDate(from as string, "en")} – ${fmtDate(to as string, "en")}${split ? `, ${split} split` : ""}${unread ? `; ${unread} planned day${unread === 1 ? "" : "s"} not read (no drill with a type)` : ""}. A session is a few drills: the same game can read quite differently from one day to the next (Clubb 2022), so read the pattern, not one day.`,
    is: `${n} ${n === 1 ? "æfing lesin" : "æfingar lesnar"}, ${fmtDate(from as string, "is")} – ${fmtDate(to as string, "is")}${split ? `, ${split} ${split === 1 ? "skipt" : "skiptar"}` : ""}${unread ? `; ${unread} ${unread === 1 ? "skipulagður dagur ekki lesinn" : "skipulagðir dagar ekki lesnir"} (ekkert drill með gerð)` : ""}. Æfing er fá drill: sama spilið getur komið mjög ólíkt út milli daga (Clubb 2022), svo lestu mynstrið, ekki einn dag.`,
  };
  return { verdict, facts, confidence, from, to, sessions: [...sessions].reverse(), byGoal, byMd, byMonth, unread };
}
