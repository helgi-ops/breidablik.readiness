/**
 * The gym TV by goal (2026-12-08): the squad in groups by 8-week goal, one shared session per group, for the MD day the
 * coach picks. Pure (the route `/api/coach/display/goals` reads the data). Rules only, no AI.
 *
 * Group: the goal plan the player is running (approved), else the goal the tests suggest (`loadDsiGoalSuggestions`),
 * else "Team session". A suggestion with no plan running gets the team session, and the screen says so.
 *
 * Group session: the same engine as every send (`buildStrengthSession` → `applyBlockToSession`), built from a team
 * stand-in (the team's list and MD setup, full readiness, no player signals) plus the goal session of the plan week most
 * of the group is on. So the order rule (primer → power → strength, `sessionOrder.ts`) and the Yuri rule hold on the
 * screen exactly as in the phone. The phone still shows each player's own session (readiness, picks, safety rules).
 *
 * MD day: "today" is today's real day (the team week and fixtures). The other buttons show a typical week with the
 * match on Saturday, so every MD day can be seen before the week is set. Readiness colour is never on the screen: the
 * groups are a training emphasis, not a verdict.
 */

import { buildStrengthSession } from ".";
import { applyBlockToSession } from "./blockEmphasis";
import { withGoalPlanGym, type GoalPlanGym } from "./goalPlanGym";
import { goalSeasonOf, withGoalSeason } from "./playerGoal";
import { PRIMER_ONLY_IDS } from "./palette";
import { safeAlternativesFor } from "./toTodayStructure";
import { oneLegOptionsFor } from "./oneLegSwap";
import { zoneForAlternative } from "./goalPlanGym";
import { speedZoneText } from "./weekRule";
import { pctForZone } from "@/lib/micropulse/vbtLoad/zoneToPct";
import { buildLoadSpeedModel, lastLifted, resolveLiftZone, squadSlope, suggestLoad, VBT_LOAD_LIFTS, type SpeedSet } from "@/lib/micropulse/vbtLoad/loadFromSpeed";
import type { CoachBlockRule } from "./seasonPhaseStrength";
import type { CurrentBlock } from "./resolveCurrentBlock";
import type { SendMode } from "./sendMode";
import type { MdContext, PlayerStrengthSnapshot, PrescribedExercise, SessionBlock, StrengthSession } from "./types";
import { QUALITY_LABEL } from "@/lib/micropulse/goalPlan/common";
import { goalPlanGymFor } from "@/lib/micropulse/goalPlan/gymForSession";
import { addDays, mondayOf, planWeekOn, type TeamCalendar } from "@/lib/micropulse/goalPlan/today";
import type { GoalPlan, GoalQuality } from "@/lib/micropulse/goalPlan/types";

export type DisplayLang = "EN" | "IS";

/** The MD days of the typical week (match on Saturday): the gym days the TV offers besides today. */
export const TYPICAL_MDS = ["MD-4", "MD-3", "MD-2", "MD-1", "MD+2"] as const;
export type TypicalMd = (typeof TYPICAL_MDS)[number];
export type DisplayMdKey = "today" | TypicalMd;

/** Saturday-match week: the weekday of each MD day (0 = Monday). */
const TYPICAL_WEEKDAY: Record<TypicalMd, number> = { "MD+2": 0, "MD-4": 1, "MD-3": 2, "MD-2": 3, "MD-1": 4 };

export function parseDisplayMd(raw: string | null | undefined): DisplayMdKey {
  const v = String(raw ?? "").toUpperCase().trim();
  return (TYPICAL_MDS as readonly string[]).includes(v) ? (v as TypicalMd) : "today";
}

/**
 * The typical week around `todayIso`: the match on Saturday of this week (and the Saturdays before and after), Monday
 * to Friday training, Sunday off. Returns the date the chosen MD day falls on (inside this week, so the goal plan's
 * week number is this week's) and the calendar the goal plan's placement reads.
 */
export function typicalWeek(todayIso: string, md: TypicalMd, mdStructures?: TeamCalendar["mdStructures"]): { date: string; cal: TeamCalendar } {
  const monday = mondayOf(todayIso);
  const days: TeamCalendar["days"] = {};
  const games: string[] = [];
  for (const w of [-7, 0, 7]) {
    const m = addDays(monday, w);
    for (let i = 0; i < 5; i++) days[addDays(m, i)] = "train";
    days[addDays(m, 5)] = "game";
    days[addDays(m, 6)] = "off";
    games.push(addDays(m, 5));
  }
  return { date: addDays(monday, TYPICAL_WEEKDAY[md]), cal: { days, games, ...(mdStructures ? { mdStructures } : {}) } };
}

// ─── Input / output ────────────────────────────────────────────────────────

export type DisplayPlanRow = { playerId: string; planId: string; quality: GoalQuality; plan: GoalPlan; startDate: string };

export type GoalDisplayInput = {
  lang: DisplayLang;
  /** The date the session is built for (today, or the typical week's day). */
  date: string;
  /** The team stand-in: the team's list + MD setup, MD day, season, full readiness, no player signals. */
  base: PlayerStrengthSnapshot;
  /** The calendar the goal plans are placed on (the real one for today, else the typical week). */
  cal: TeamCalendar;
  mode: SendMode;
  block: CurrentBlock | null;
  blockRule?: CoachBlockRule | null;
  /** Active players, available today (injured / rehab left out by the route). */
  players: { id: string; name: string }[];
  plans: DisplayPlanRow[];
  suggestions: Map<string, { goal: GoalQuality }>;
  /** The team's measured sets per lift id (`loadTeamSpeedSets`): each player's weight for the lifts bar speed covers
   *  is read from them (2026-12-08). Absent = no weights on the screen. */
  speedSets?: Map<string, SpeedSet[]>;
};

/** One player's weight for a lift on the gym screen. `suggested` / `start`: from his own bar speed for his speed
 *  target today (`start` = measured more than 8 weeks ago, check with the first set); `last`: no speed target for
 *  this lift today, so only what he lifted last time. */
export type DisplayLoad = { name: string; kg: number; kind: "suggested" | "start" | "last" };

export type DisplayItem = {
  name: string;
  sets: number | string;
  reps: string;
  /** A dose written as one line ("10 + 5 each side"), shown instead of sets × reps (the activation menu's items). */
  dose?: string | null;
  rest: string | null;
  /** The rest as the screen says it ("rest 90 s" / "hvíld 90 sek"). In a block done in rounds the rests are said once
   *  on the block (`DisplayBlock.rounds`), so the round's exercises carry none. */
  restText?: string | null;
  load: string | null;
  cue: string | null;
  /** From the player's 8-week goal plan. */
  goal: boolean;
  primer: boolean;
  /** The session's main lift (its first heavy compound lift). */
  main: boolean;
  /** The swap options the phone offers (primer and main lift only, 2026-12-08): the same list as the phone
   *  (`safeAlternativesFor`). `target`: the group's bar-speed zone in that lift and the % of max it stands for in the
   *  lift's own load–velocity line, when the main lift carries the goal's zone and the option is the same kind of lift. */
  alternatives: DisplayAlternative[];
  /** One-leg lifts the phone offers in the main two-leg lift's place (oneLegSwap.ts, 2026-12-08): the team's list in
   *  the coach's order (a group has no one player's picks), each with its own dose for the day. Empty elsewhere. */
  oneLeg: DisplayOneLeg[];
  /** A lift bar speed covers (trap bar, split squat, bench): each group player's weight in HIS session today, and
   *  how many have no measured set yet (they find the weight with the first set). Empty for every other exercise. */
  loads: DisplayLoad[];
  loadsNoNumber: number;
};
/** `prep`: the warm-up / movement prep (the block's type, not its title, so both languages read it). */
export type DisplayAlternative = { name: string; target: string | null };
/** `dose`: "3 × 8 each side", and the day's bar-speed zone for that lift when it has one ("0.41–0.50 m/s"). */
export type DisplayOneLeg = { name: string; dose: string; zone: string | null };
/** `rounds`: a block done in rounds (French contrast, contrast, power contrast) — how many, the rest between its
 *  exercises and between rounds, in one line ("3 rounds · 30 s between exercises · 3 min between rounds"). */
export type DisplayBlock = { title: string; primer: boolean; prep: boolean; items: DisplayItem[]; rounds?: string | null };
/** `none`: the team session group (no goal running or suggested). */
export type DisplayMember = { name: string; source: "plan" | "suggestion" | "none"; week: number | null };
export type DisplayGroup = {
  key: GoalQuality | "team";
  label: string;
  members: DisplayMember[];
  blocks: DisplayBlock[];
  /** One line: how this group's session differs from the team session, and why. */
  why: string;
  /** When the group's plans are on different weeks: which week the screen shows. */
  weekNote: string | null;
  /** A group with a plan running and players with only the suggestion: those players do the team session. */
  suggestedNote: string | null;
};
export type GoalDisplay = {
  md: MdContext;
  season: "build" | "maintain" | "unknown";
  groups: DisplayGroup[];
  /** Order and rule line shown at the top. */
  orderLine: string;
  /** Blocks every group does the same, shown once across the screen (`splitShared`): `before` the groups' own work
   *  (warm-up, primer), `after` it (prevention, upper body). The groups' `blocks` then hold only their own. */
  shared?: { before: DisplayBlock[]; after: DisplayBlock[] };
};

// ─── Session → screen ─────────────────────────────────────────────────────

const isPrimer = (ex: PrescribedExercise) => !!ex.primer || PRIMER_ONLY_IDS.has(ex.exerciseId);

/** An option's bar-speed target in the goal lift's place: the goal's zone and the option's own % of max for it. */
function altTarget(ex: PrescribedExercise, altId: string): string | null {
  const zone = zoneForAlternative(ex.exerciseId, ex.dose.speedZone, altId);
  if (!zone) return null;
  const p = pctForZone(altId, zone);
  const pct = !p ? "" : p.lo == null ? ` (≤ ${p.hi}% 1RM)` : p.lo === p.hi ? ` (≈ ${p.hi}% 1RM)` : ` (≈ ${p.lo}–${p.hi}% 1RM)`;
  return `${speedZoneText(zone)}${pct}`;
}

/** The main lift: the session's first heavy compound lift (squat, trap-bar deadlift …). */
function mainLiftId(session: StrengthSession | null): string | null {
  for (const b of session?.blocks ?? []) for (const ex of b.exercises) if (ex.category === "COMPOUND_STRENGTH") return ex.exerciseId;
  return null;
}

export type ItemLoads = { loads: DisplayLoad[]; noNumber: number };

/** A rest as the screen says it: "30s" → "30 s", "2-3 min" → "2–3 min"; Icelandic "sek" / "mín". Null when empty. */
export function restSpoken(raw: string | null | undefined, lang: DisplayLang): string | null {
  const r = (raw ?? "").trim();
  if (!r) return null;
  const t = r.replace(/\s*-\s*/g, "–").replace(/(\d)\s*(s|sec|secs)\b/gi, "$1 s").replace(/(\d)\s*(min|mins)\b/gi, "$1 min");
  return lang === "IS" ? t.replace(/(\d) s\b/g, "$1 sek").replace(/(\d) min\b/g, "$1 mín").replace(/\./g, ",") : t;
}

/**
 * A block done in rounds (type FRENCH_CONTRAST: French contrast, contrast pair, power contrast, iso PAP): each
 * exercise in the round rests the same short step before the next one, and the round's last exercise carries the
 * rest between rounds (structureBuilders.ts `asComplex`). Said once on the block. The round ends at the first
 * exercise whose rest differs from the step; an exercise after it (e.g. a goal plan's added lift) is done after the
 * rounds and keeps its own rest. `end` = index of the round's last exercise; -1 = not done in rounds.
 */
function roundsOf(b: SessionBlock, lang: DisplayLang): { line: string | null; end: number } {
  if (b.type !== "FRENCH_CONTRAST" || b.exercises.length < 2) return { line: null, end: -1 };
  const isIS = lang === "IS";
  const restOf = (i: number) => restSpoken(b.exercises[i].dose.rest, lang);
  const step = restOf(0);
  let end = b.exercises.findIndex((_, i) => i > 0 && restOf(i) !== step);
  if (end < 0) end = b.exercises.length - 1;
  const between = restOf(end);
  const rounds = Math.max(...b.exercises.slice(0, end + 1).map((e) => e.dose.sets || 0));
  const parts = [
    rounds > 0 ? (isIS ? `${rounds} ${rounds === 1 ? "hringur" : "hringir"}` : `${rounds} round${rounds === 1 ? "" : "s"}`) : null,
    step ? (isIS ? `${step} milli æfinga` : `${step} between exercises`) : null,
    between ? (isIS ? `${between} milli hringja` : `${between} between rounds`) : null,
  ].filter(Boolean);
  return parts.length ? { line: parts.join(" · "), end } : { line: null, end: -1 };
}

export function displayBlocks(session: StrengthSession | null, lang: DisplayLang, loadsFor?: (exerciseId: string) => ItemLoads | null): DisplayBlock[] {
  const isIS = lang === "IS";
  const mainId = mainLiftId(session);
  let mainSeen = false;
  const altsOf = (ex: PrescribedExercise): DisplayAlternative[] =>
    (session ? safeAlternativesFor(session, ex) : []).map((a) => ({ name: a.name, target: altTarget(ex, a.id) }));
  const oneLegOf = (ex: PrescribedExercise): DisplayOneLeg[] =>
    oneLegOptionsFor(session, ex).map((o) => {
      const zone = resolveLiftZone(session?.mdContext, o.id, o.dose.speedZone, null, o.dose.intensity).zone;
      return { name: o.name, dose: `${o.dose.sets} × ${o.dose.reps}`, zone: zone ? speedZoneText(zone) : null };
    });
  return (session?.blocks ?? [])
    .filter((b) => b.exercises.length > 0)
    .map((b) => {
      const r = roundsOf(b, lang);
      const prep = (b.type === "PREP" || b.type === "MOBILITY") && !b.exercises.every(isPrimer);
      return {
      title: (isIS ? b.titleIS : b.titleEN) || b.titleEN || b.titleIS || "Block",
      primer: b.exercises.every(isPrimer),
      prep,
      rounds: r.line,
      items: b.exercises.map((ex, xi) => {
        const rest = restSpoken(ex.dose.rest, lang);
        // In rounds the rests are said once on the block. The warm-up says no rests (it keeps moving); every other
        // exercise, and one done after the rounds, says its own.
        const restText = !rest || prep || xi <= r.end ? null : isIS ? `hvíld ${rest}` : `rest ${rest}`;
        const main = !mainSeen && ex.exerciseId === mainId;
        if (main) mainSeen = true;
        const primer = isPrimer(ex);
        const w = loadsFor?.(ex.exerciseId) ?? null;
        return {
          // Exercise names stay in English in both languages (the coach's call, 2026-12-05).
          name: ex.nameEN || ex.nameIS,
          sets: ex.dose.sets,
          reps: ex.dose.reps,
          rest: ex.dose.rest || null,
          restText,
          load: ex.dose.intensity || null,
          cue: ex.dose.cue || null,
          goal: !!ex.goalPlan,
          primer,
          main,
          alternatives: primer || main ? altsOf(ex) : [],
          oneLeg: main ? oneLegOf(ex) : [],
          loads: w?.loads ?? [],
          loadsNoNumber: w?.noNumber ?? 0,
        };
      }),
      };
    });
}

/**
 * The team's activation exercises the coach wants in every group's warm-up on the TV (2026-12-09: the core exercises,
 * activation/catalogue.ts `tvWarmUp`): added after the group's own warm-up items, or as a warm-up of their own at the
 * top when the group's session has none. Exercise names in English (the coach's call, 2026-12-05); the dose in the
 * screen's language, as the activation menu writes it. Pure; never changes a player's session.
 */
export function withWarmUpExtras(display: GoalDisplay, extras: { name: string; dose: string }[], lang: DisplayLang): GoalDisplay {
  if (!extras.length) return display;
  const items: DisplayItem[] = extras.map((e) => ({
    name: e.name, sets: "", reps: "", dose: e.dose, rest: null, load: null, cue: null,
    goal: false, primer: false, main: false, alternatives: [], oneLeg: [], loads: [], loadsNoNumber: 0,
  }));
  const add = (blocks: DisplayBlock[]): DisplayBlock[] => {
    if (!blocks.length) return blocks;
    const at = blocks.findIndex((b) => b.prep);
    if (at < 0) return [{ title: lang === "IS" ? "Upphitun" : "Warm-up", primer: false, prep: true, items }, ...blocks];
    return blocks.map((b, i) => (i === at ? { ...b, items: [...b.items, ...items.filter((x) => !b.items.some((y) => y.name === x.name))] } : b));
  };
  return { ...display, groups: display.groups.map((g) => ({ ...g, blocks: add(g.blocks) })) };
}

/**
 * Blocks every group does exactly the same are shown once, across the screen, not in every column (the coach's call,
 * 2026-12-09: "everyone has the same warm-up, does it need to show 4 times?"). `before`: the leading warm-up and
 * primer blocks all groups share; `after`: the trailing blocks all groups share (each group keeps at least one block
 * of its own). "The same" = the same block on the screen: title, exercises, doses, options and weights; one group
 * differing keeps the block in the columns. Needs two groups or more with a session. Pure.
 */
export function splitShared(display: GoalDisplay): GoalDisplay {
  const withSession = display.groups.filter((g) => g.blocks.length > 0);
  if (withSession.length < 2) return display;
  const key = (b: DisplayBlock) => JSON.stringify(b);
  const same = (pick: (g: DisplayGroup) => DisplayBlock | undefined) => {
    const k = pick(withSession[0]);
    return !!k && withSession.every((g) => { const b = pick(g); return !!b && key(b) === key(k); });
  };
  const minLen = Math.min(...withSession.map((g) => g.blocks.length));
  let lead = 0;
  while (lead < minLen - 1 && (withSession[0].blocks[lead].prep || withSession[0].blocks[lead].primer) && same((g) => g.blocks[lead])) lead++;
  let tail = 0;
  while (lead + tail < minLen - 1 && same((g) => g.blocks[g.blocks.length - 1 - tail])) tail++;
  if (!lead && !tail) return display;
  const first = withSession[0].blocks;
  return {
    ...display,
    shared: { before: first.slice(0, lead), after: tail ? first.slice(first.length - tail) : [] },
    groups: display.groups.map((g) => (g.blocks.length ? { ...g, blocks: g.blocks.slice(lead, g.blocks.length - tail) } : g)),
  };
}

const itemLine = (i: DisplayItem) => `${i.name} ${i.sets} × ${i.reps}${i.load ? ` @ ${i.load}` : ""}`;
const goalBits = (week: number, lang: DisplayLang) =>
  lang === "IS" ? `8 vikna markmið, vika ${week}` : `8-week goal, week ${week}`;

/** The one-line "why" of a group against the team session. */
export function groupWhy(args: {
  lang: DisplayLang;
  quality: GoalQuality;
  week: number | null;
  blocks: DisplayBlock[];
  team: DisplayBlock[];
  hasPlan: boolean;
  season: GoalDisplay["season"];
  mode: SendMode;
  md: MdContext;
}): string {
  const { lang, quality, week, blocks, team, hasPlan, season, mode, md } = args;
  const T = (en: string, is: string) => (lang === "IS" ? is : en);
  if (!hasPlan) return T("Suggested, not started: the team session.", "Tillaga, ekki byrjað: liðslotan.");
  if (mode === "standard") return T("Standard send: everyone gets the team session.", "Staðlað sendingarform: allir fá liðslotuna.");
  if (mode === "individualised") return T("Goals are not in the send mode: the team session.", "Markmið eru ekki í sendingarforminu: liðslotan.");
  if (season === "maintain") return T("In season: the same as the team session.", "Á keppnistímabili: sama og liðslotan.");
  const goalItems = blocks.flatMap((b) => b.items).filter((i) => i.goal);
  if (!goalItems.length) {
    return T(`No goal lift on ${md} this week: the team session.`, `Engin markmiðslyfta á ${md} þessa viku: liðslotan.`);
  }
  const mine = new Set(blocks.flatMap((b) => b.items).map((i) => i.name));
  const out = team.flatMap((b) => b.items).filter((i) => !mine.has(i.name) && !i.primer);
  const add = goalItems.map(itemLine).join(", ");
  const why = `(${QUALITY_LABEL[quality][lang === "IS" ? "is" : "en"].toLowerCase()}, ${goalBits(week ?? 1, lang)})`;
  return out.length
    ? T(`${add} in place of ${out.map(itemLine).join(", ")} ${why}.`, `${add} í stað ${out.map(itemLine).join(", ")} ${why}.`)
    : T(`${add} added ${why}.`, `${add} bætt við ${why}.`);
}

/** First names for the weights line; two players with the same first name get the next name's initial ("Anton L."). */
export function shortNames(players: { id: string; name: string }[]): Map<string, string> {
  const first = (n: string) => n.trim().split(/\s+/)[0] ?? "";
  const count = new Map<string, number>();
  for (const p of players) count.set(first(p.name), (count.get(first(p.name)) ?? 0) + 1);
  return new Map(players.map((p) => {
    const parts = p.name.trim().split(/\s+/);
    const f = parts[0] ?? "";
    return [p.id, (count.get(f) ?? 0) > 1 && parts.length > 1 ? `${f} ${parts[parts.length - 1][0]}.` : f];
  }));
}

// ─── Build ─────────────────────────────────────────────────────────────────

/** Group order on the screen: the gym goals first, then the pitch goals, the team session last. */
const ORDER: (GoalQuality | "team")[] = ["max_strength", "explosive", "strength_power", "acceleration", "top_speed", "jump", "braking", "team"];

function buildSession(input: GoalDisplayInput, gym: GoalPlanGym | null): StrengthSession | null {
  const snap = withGoalSeason(withGoalPlanGym(input.base, gym), input.block);
  let s = buildStrengthSession(snap, [], { mode: input.mode });
  if (s && input.block) {
    s = applyBlockToSession(s, input.block.goalKey, input.block.phase, input.blockRule ?? null, input.block.subPhase) ?? s;
  }
  return s;
}

export function buildGoalDisplay(input: GoalDisplayInput): GoalDisplay {
  const { lang, players, plans, suggestions, date, cal, mode } = input;
  const T = (en: string, is: string) => (lang === "IS" ? is : en);
  const names = new Map(players.map((p) => [p.id, p.name]));
  const md = input.base.mdContext;
  // The season the goal lifts see: the season plan's block, else the week setup (as `withGoalSeason` → the engine).
  const season = goalSeasonOf(input.block ? { goalSeason: { phase: input.block.phase, blockGoal: input.block.goalKey ?? null }, seasonPhase: input.base.seasonPhase } : input.base);

  const teamSession = buildSession(input, null);
  const team = displayBlocks(teamSession, lang);

  // Members per group: a running plan first, then the tests' suggestion, else the team session.
  type Member = { id: string; source: "plan" | "suggestion"; week: number | null; gym: GoalPlanGym | null };
  const groups = new Map<GoalQuality | "team", Member[]>();
  const push = (k: GoalQuality | "team", m: Member) => groups.set(k, [...(groups.get(k) ?? []), m]);
  const planOf = new Map(plans.filter((p) => names.has(p.playerId)).map((p) => [p.playerId, p]));
  for (const p of players) {
    const plan = planOf.get(p.id);
    if (plan) {
      const week = planWeekOn(plan.startDate, date);
      const gym = goalPlanGymFor({ planId: plan.planId, quality: plan.quality, plan: plan.plan, startDate: plan.startDate, todayIso: date, cal });
      push(plan.quality, { id: p.id, source: "plan", week: week >= 1 && week <= 8 ? week : null, gym });
      continue;
    }
    const s = suggestions.get(p.id);
    if (s) push(s.goal, { id: p.id, source: "suggestion", week: null, gym: null });
    else push("team", { id: p.id, source: "suggestion", week: null, gym: null });
  }

  // Weights from bar speed: each player's own session today (his goal session, else the team session) → for every
  // lift bar speed covers in it, the weight for HIS speed target (`resolveLiftZone`, the same read as his phone).
  const sets = input.speedSets ?? null;
  const short = shortNames(players);
  type OwnLoad = { kg: number; kind: DisplayLoad["kind"] } | null;
  const ownLoads = new Map<string, Map<string, OwnLoad>>();
  if (sets) {
    const slope = new Map<string, number | null>();
    for (const id of Object.keys(VBT_LOAD_LIFTS)) slope.set(id, squadSlope(sets.get(id) ?? []));
    for (const members of groups.values()) for (const m of members) {
      const session = m.gym ? buildSession(input, m.gym) : teamSession;
      const mine = new Map<string, OwnLoad>();
      for (const b of session?.blocks ?? []) for (const ex of b.exercises) {
        if (!VBT_LOAD_LIFTS[ex.exerciseId] || mine.has(ex.exerciseId)) continue;
        const own = (sets.get(ex.exerciseId) ?? []).filter((x) => x.playerId === m.id);
        const { zone, basis } = resolveLiftZone(md, ex.exerciseId, ex.dose.speedZone, ex.goalPlan?.quality, ex.dose.intensity);
        const s = zone ? suggestLoad(buildLoadSpeedModel(own, slope.get(ex.exerciseId) ?? null), zone, date, basis?.kind === "item" ? basis.goal : null, basis) : null;
        const last = s ? null : lastLifted(own, date);
        mine.set(ex.exerciseId, s ? { kg: s.kg, kind: s.stale ? "start" : "suggested" } : last ? { kg: last.kg, kind: "last" } : null);
      }
      ownLoads.set(m.id, mine);
    }
  }
  const loadsOf = (members: Member[]) => (exerciseId: string): ItemLoads | null => {
    if (!sets || !VBT_LOAD_LIFTS[exerciseId]) return null;
    const loads: DisplayLoad[] = [];
    let noNumber = 0;
    for (const m of members) {
      const mine = ownLoads.get(m.id);
      if (!mine?.has(exerciseId)) continue; // not in his session today
      const w = mine.get(exerciseId);
      if (w) loads.push({ name: short.get(m.id) ?? "", kg: w.kg, kind: w.kind });
      else noNumber++;
    }
    loads.sort((a, b) => a.name.localeCompare(b.name, "is"));
    return { loads, noNumber };
  };

  const byName = (a: Member, b: Member) => (names.get(a.id) ?? "").localeCompare(names.get(b.id) ?? "", "is");
  const out: DisplayGroup[] = [];
  for (const key of ORDER) {
    const members = groups.get(key);
    if (!members?.length) continue;
    const label = key === "team" ? T("Team session", "Liðslota") : QUALITY_LABEL[key][lang === "IS" ? "is" : "en"];
    const shown = [...members].sort((a, b) => (a.source === b.source ? byName(a, b) : a.source === "plan" ? -1 : 1));
    const memberOut: DisplayMember[] = shown.map((m) => ({ name: names.get(m.id) ?? "", source: key === "team" ? "none" : m.source, week: key === "team" ? null : m.week }));
    if (key === "team") {
      out.push({
        key, label, members: memberOut, blocks: sets ? displayBlocks(teamSession, lang, loadsOf(members)) : team,
        why: T("No goal running or suggested: the team session.", "Ekkert markmið í gangi eða lagt til: liðslotan."), weekNote: null, suggestedNote: null,
      });
      continue;
    }
    // The plan week most of the group is on (ties → the earlier week); its first player's goal session is shown.
    const running = members.filter((m) => m.source === "plan" && m.week != null);
    const weeks = new Map<number, number>();
    for (const m of running) weeks.set(m.week!, (weeks.get(m.week!) ?? 0) + 1);
    const modal = [...weeks.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
    const rep = modal == null ? null : [...running].sort(byName).find((m) => m.week === modal) ?? null;
    const session = rep ? buildSession(input, rep.gym) : teamSession;
    const blocks = rep || sets ? displayBlocks(session, lang, loadsOf(members)) : team;
    const onModal = running.filter((m) => m.week === modal).length;
    const weekNote = modal != null && weeks.size > 1
      ? T(`The session for week ${modal} (${onModal} player${onModal === 1 ? "" : "s"}); the others see their own in the phone.`,
        `Lotan fyrir viku ${modal} (${onModal} leikm.); hinir sjá sína í símanum.`)
      : null;
    const suggested = members.filter((m) => m.source === "suggestion").length;
    const suggestedNote = rep && suggested
      ? T(`Suggested, not started (${suggested}): the team session until their 8-week plan starts.`,
        `Tillaga, ekki byrjað (${suggested}): liðslotan þar til 8 vikna planið byrjar.`)
      : null;
    out.push({
      key, label, members: memberOut, blocks,
      why: groupWhy({ lang, quality: key, week: modal, blocks, team, hasPlan: !!rep, season, mode, md }),
      weekNote,
      suggestedNote,
    });
  }

  return {
    md,
    season,
    groups: out,
    orderLine: T("Primer → power → strength · rules, not AI", "Primer → power → styrkur · reglur, ekki AI"),
  };
}
