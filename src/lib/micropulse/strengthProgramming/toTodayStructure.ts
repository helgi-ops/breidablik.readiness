/**
 * strengthProgramming/toTodayStructure
 *
 * Converts a built `StrengthSession` (the algorithmic, per-player engine behind
 * the coach /coach/strength page) into the SAME card structure the player's
 * Today session card already renders:
 *
 *   [{ block: string, items: [{ name, sets, reps, rest, method, note }] }]
 *
 * This is the bridge that makes "what the coach SENDS = what the player SEES":
 * the send route serializes the session through here and stores it in
 * `player_today_strength_override`; PlayerClient reads that structure and feeds
 * it straight into `buildSessionBlocks` — no new rendering code, zero drift.
 *
 * The session is already tuned to the colour it was built with inside
 * buildStrengthSession. Today adjusts a hand send only when a later check-in is
 * worse than that colour (handSentAdjust.ts): never the same reduction twice.
 */

import type { StrengthSession, SessionBlock, ExerciseCategory, PrescribedExercise } from "./types";
import { PRIMER_ONLY_IDS } from "./palette";
import { PRIMER_OPTIONS, primerAlternativeDose } from "./yuriPrimer";
import { EXERCISES_BY_ID } from "./exerciseLibrary";
import { sessionFollowsBlock } from "./blockFit";
import { pickPool } from "./playerPicks";
import { oneLegOptionsFor } from "./oneLegSwap";
import { formatVbtForPlayer, type VbtPlayerCard } from "@/lib/micropulse/vbtMethods";

/** Blocks that get the coach's bar-speed method: the main barbell / loaded-jump lifts. Accessory,
 *  upper-body, unilateral, isometric and corrective work keep their own dose. */
const VBT_CATEGORIES = new Set<ExerciseCategory>(["COMPOUND_STRENGTH", "EXPLOSIVE_OLYMPIC", "BALLISTIC"]);

/** True when a block holds at least one lift the bar-speed method applies to. */
export function blockTakesVbt(b: Pick<SessionBlock, "exercises">): boolean {
  return b.exercises.some((ex) => VBT_CATEGORIES.has(ex.category));
}

/** A safe swap option on the Today card. */
export type TodayAlternative = {
  id: string;
  name: string;
  /** One of the player's own picks (2026-12-03). */
  mine?: true;
  /** The dose it takes in this slot when it is not the slot's own (a primer option in the Yuri's place; a one-leg lift
   *  in the main two-leg lift's place, oneLegSwap.ts — both 2026-12-08). Absent = the swap keeps the slot's dose. The
   *  swap writes it on the item, and puts the swapped-away exercise back with the dose it had. `vlCap` / `speedZone`
   *  travel with the dose: they belong to the lift they were set for, never to the one that takes its place. */
  dose?: { sets: number | string; reps: string; rest?: string; method?: string; vlCap?: number; speedZone?: { min: number; max: number | null } };
};

/**
 * The safe swap options for one exercise of a session: the curated `alternatives` minus what today's safety rules rule
 * out, inside the coach's team list (none at all when nothing of it is in the list; no list = the full curated list).
 * The primer options are the exception: the coach chose them for the primer slot (2026-12-08), so they need no list
 * entry, and each carries the primer dose. Shared by the Today card and the gym TV, so both show the same options.
 */
export function safeAlternativesFor(session: StrengthSession, ex: Pick<PrescribedExercise, "exerciseId" | "dose" | "primer">): TodayAlternative[] {
  const lib = EXERCISES_BY_ID.get(ex.exerciseId);
  if (!lib) return [];
  const blocked = new Set<string>(session.blockedExerciseIds ?? []);
  // The day's primer (yuriPrimer.ts): the other primer options, each with the primer dose; none already in the session.
  if (ex.primer || PRIMER_ONLY_IDS.has(lib.id)) {
    const inSession = new Set(session.blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)));
    return PRIMER_OPTIONS.filter((id) => id !== lib.id && !blocked.has(id) && !inSession.has(id)).flatMap((id) => {
      const a = EXERCISES_BY_ID.get(id);
      const d = a ? primerAlternativeDose(id, { sets: ex.dose.sets, kind: ex.primer }) : null;
      return a && d ? [{ id, name: a.nameEN || a.nameIS, dose: { sets: d.sets, reps: d.reps, rest: d.rest, method: d.intensity } }] : [];
    });
  }
  const palettePool = new Set<string>(Object.values(session.teamPalette ?? {}).flat().filter((x): x is string => typeof x === "string"));
  const resolved = (lib.alternatives ?? [])
    .map((id) => EXERCISES_BY_ID.get(id))
    .filter((a): a is NonNullable<typeof a> => !!a && a.id !== lib.id && !blocked.has(a.id));
  const chosen = palettePool.size ? resolved.filter((a) => palettePool.has(a.id)) : resolved;
  return chosen.map((a) => ({ id: a.id, name: a.nameEN || a.nameIS }));
}

type DosedItem = { sets?: number | string; reps?: string; rest?: string; method?: string; vlCap?: number; speedZone?: { min: number; max: number | null } };

/** An item's dose, as an option's `dose` (to put it back after a swap with its own dose). */
export function itemDose(item: DosedItem): NonNullable<TodayAlternative["dose"]> {
  return {
    sets: item.sets ?? "", reps: item.reps ?? "",
    ...(item.rest ? { rest: item.rest } : {}), ...(item.method ? { method: item.method } : {}),
    ...(typeof item.vlCap === "number" ? { vlCap: item.vlCap } : {}),
    ...(item.speedZone && typeof item.speedZone === "object" ? { speedZone: item.speedZone } : {}),
  };
}

/** Writes an option's own dose on the item (a swap to a primer option or a one-leg lift, and back). No dose = the item
 *  keeps its own. The speed-loss cap and the bar-speed zone go with the dose, so the lift swapped away never leaves its
 *  zone on the lift that takes its place. */
export function withAlternativeDose<T extends DosedItem>(item: T, dose: TodayAlternative["dose"]): T {
  if (!dose) return item;
  const out: T = { ...item, sets: dose.sets, reps: dose.reps };
  if (dose.rest) out.rest = dose.rest; else delete out.rest;
  if (dose.method) out.method = dose.method; else delete out.method;
  if (typeof dose.vlCap === "number") out.vlCap = dose.vlCap; else delete out.vlCap;
  if (dose.speedZone) out.speedZone = dose.speedZone; else delete out.speedZone;
  return out;
}

/**
 * The options an item carries after a swap to `to` (one implementation: the swap route and the Today card). The
 * exercise swapped away goes first, so the player can swap back. When the option has its own dose the item leaves the
 * slot's dose: the exercise swapped away, and every option that had no dose of its own, then carry the dose the item
 * had — otherwise a two-leg lift taken after a one-leg one would keep the one-leg reps.
 */
export function alternativesAfterSwap(
  item: DosedItem & { exerciseId?: string; name?: string; alternatives?: TodayAlternative[] },
  to: Pick<TodayAlternative, "id" | "dose">,
  fromName?: string,
): TodayAlternative[] {
  const had = to.dose ? itemDose(item) : null;
  const rest = (item.alternatives ?? []).filter((a) => a && a.id !== to.id && a.id !== item.exerciseId);
  return [
    ...(item.exerciseId ? [{ id: item.exerciseId, name: fromName || item.name || item.exerciseId, ...(had ? { dose: had } : {}) }] : []),
    ...rest.map((a) => (had && !a.dose ? { ...a, dose: had } : a)),
  ];
}

/** One item in the Today card structure (matches blockItemToRawString in PlayerClient). */
export type TodayStructureItem = {
  name: string;
  sets?: number | string;
  reps?: string;
  rest?: string;
  method?: string;
  note?: string;
  /** Library exercise id (strength items only) — anchors the player-side swap. */
  exerciseId?: string;
  /** Safe swap options (the exercise's curated `alternatives`, localized) the
   *  player may switch to on the Today card. Absent = no player swap offered. */
  alternatives?: TodayAlternative[];
  /** Speed loss (%) at which the set stops (`ExerciseDose.velocityLossCap`) — read by the player's "All the details"
   *  (lota 8, `todayLiftRx.ts`). Absent on sessions sent before 2026-11-14. */
  vlCap?: number;
  /** Part of the player's 8-week goal plan — "One session, one whole" (2026-11-17). `slot`: the plan session merged
   *  (B for the pitch goals; A or B for the gym-only goals, 2026-11-18). */
  goalPlan?: { quality: string; week: number; slot: "A" | "B" | "C" };
  /** The bar-speed zone the week rule set close to the match (`ExerciseDose.speedZone`, 2026-11-20): read by the
   *  player's "All the details" in place of the lift's own speed line. Max null = "or faster". */
  speedZone?: { min: number; max: number | null };
};

const GOAL_PLAN_EN: Record<string, string> = {
  top_speed: "top speed", acceleration: "acceleration", braking: "braking", jump: "jump",
  max_strength: "maximal strength", explosive: "explosive power", strength_power: "strength + power",
};
const GOAL_PLAN_IS: Record<string, string> = {
  top_speed: "hámarkshraði", acceleration: "hröðun", braking: "bremsun", jump: "stökkkraftur",
  max_strength: "hámarksstyrkur", explosive: "sprengikraftur", strength_power: "styrkur + sprengikraftur",
};

export type TodayStructureBlock = {
  block: string;
  items: TodayStructureItem[];
  /** Structure-library id → the block's method how-to (PlayerClient reads it). */
  structureId?: string;
  /** The coach's authored block prescription (quality · %1RM · scheme · setups), pre-localized —
   *  surfaced on the first strength block so the player sees the rule the coach set. */
  prescription?: string;
  /** The coach's bar-speed method (Weakley et al. 2021, Table 5), pre-localised — on the blocks with
   *  main lifts only. PlayerClient renders it via `readVbtPlayerCard`. */
  vbt?: VbtPlayerCard;
  /** "prep" = warm-up / mobility / corrective (2026-11-23): what a hand send keeps on a red check-in (handSentAdjust.ts). */
  kind?: "prep";
};

/**
 * Serialize a StrengthSession into the player Today card structure.
 * `lang` picks the EN/IS block + exercise names (the rest of the card copy is
 * localized at render time by PlayerClient).
 */
export function strengthSessionToTodayStructure(
  session: StrengthSession,
  lang: "EN" | "IS",
): TodayStructureBlock[] {
  const isIS = lang === "IS";
  // The coach's whole chosen pool (all slots) — used to restrict a player's safe
  // swaps to exercises the coach actually selected. Empty set = no restriction.
  const palettePool = new Set<string>(Object.values(session.teamPalette ?? {}).flat().filter((x): x is string => typeof x === "string"));
  // What today's safety rules rule out (soreness, decel streak, sprint drop …) — never offered as a swap.
  const blocked = new Set<string>(session.blockedExerciseIds ?? []);
  // The player's own picks, as swap options in the group of the exercise on the card (2026-12-03): a player who picked
  // 3 leg lifts can swap between them on Today. Only picks still on the coach's list and not ruled out today.
  const pickSwapsFor = (exerciseId: string): string[] => {
    const picks = session.playerPicks;
    if (!picks) return [];
    for (const [slot, ids] of Object.entries(picks) as [string, string[] | undefined][]) {
      const inSlot = pickPool(slot, session.teamPalette);
      const isHere = inSlot.includes(exerciseId) || (ids ?? []).includes(exerciseId);
      if (!isHere) continue;
      return (ids ?? []).filter((id) => id !== exerciseId && !blocked.has(id) && (!palettePool.size || palettePool.has(id)) && EXERCISES_BY_ID.has(id));
    }
    return [];
  };

  // Screen-driven correctives lead the session as one movement-prep / activation
  // block (name + dose + cue→method + source→note) — the same item shape, so the
  // whole session is ONE structure and PlayerClient renders it with no new code.
  const correctiveBlock: TodayStructureBlock[] = (session.correctives?.length)
    ? [{
        block: isIS ? "Corrective (hreyfiskimun)" : "Corrective (movement screen)",
        kind: "prep",
        items: session.correctives.map((c) => {
          const item: TodayStructureItem = { name: c.nameEN || c.nameIS }; // exercise names stay in English (2026-12-05)
          const dose = isIS ? c.doseIS : c.doseEN;
          const cue = isIS ? c.cueIS : c.cueEN;
          const note = isIS ? c.sourceNoteIS : c.sourceNoteEN;
          if (dose) item.reps = dose;
          if (cue) item.method = cue;
          if (note) item.note = note;
          return item;
        }),
      }]
    : [];

  const vbtCard = session.blockEmphasis?.vbt ? formatVbtForPlayer(session.blockEmphasis.vbt, lang) : null;
  const strengthBlocks: TodayStructureBlock[] = session.blocks
    .filter((b) => b.exercises.length > 0)
    .map((b) => ({
      block: (isIS ? b.titleIS : b.titleEN) || b.titleEN || b.titleIS || "Block",
      ...(b.structureId ? { structureId: b.structureId } : {}),
      ...(b.type === "PREP" || b.type === "MOBILITY" ? { kind: "prep" as const } : {}),
      // A block where the week rule set the bar-speed zone shows only that zone: the coach's block method is for the
      // heavy lifts, and two speeds on one lift would contradict each other.
      ...(vbtCard && blockTakesVbt(b) && !b.exercises.some((e) => e.dose.speedZone) ? { vbt: vbtCard } : {}),
      items: b.exercises.map((ex) => {
        // The dose "method" line surfaces intensity (RPE / %1RM / %MVC) and any
        // cluster/VBT cue; the modification reason (why this was swapped) rides
        // as the note so the player sees the "why" the manifesto requires.
        const methodBits = [ex.dose.intensity, ex.dose.cue].filter(Boolean).join(" · ");
        // A player's own pick (from the team list) reads "Your pick" on their card; an extra set for their own
        // goal reads "Your goal: +1 set".
        const tags = [
          ex.playerPick ? (isIS ? "Þitt val" : "Your pick") : null,
          ex.playerGoal ? (isIS ? "Þitt markmið: +1 sett" : "Your goal: +1 set") : null,
          ex.goalPlan ? (isIS ? `8 vikna markmiðið þitt: ${GOAL_PLAN_IS[ex.goalPlan.quality]}, vika ${ex.goalPlan.week}` : `Your 8-week goal: ${GOAL_PLAN_EN[ex.goalPlan.quality]}, week ${ex.goalPlan.week}`) : null,
        ].filter(Boolean);
        const note = tags.length > 0 ? tags.join(" · ") : ex.modificationReason?.trim() || undefined;
        const item: TodayStructureItem = {
          // Exercise names stay in English in both languages (the coach's call, 2026-12-05): the names the coach uses.
          name: ex.nameEN || ex.nameIS,
          sets: ex.dose.sets,
          reps: ex.dose.reps,
          rest: ex.dose.rest,
        };
        if (methodBits) item.method = methodBits;
        if (note) item.note = note;
        if (ex.dose.velocityLossCap) item.vlCap = ex.dose.velocityLossCap;
        if (ex.dose.speedZone) item.speedZone = { min: ex.dose.speedZone.min, max: ex.dose.speedZone.max };
        // The goal card reads this to know the plan session's gym part is inside today's session.
        // Not on a give-back day (week rule, 2026-11-19): those sets belong to another day's plan session, which is
        // ticked on its own day, so the card must not read today as that session.
        // Nor on MD-2 / MD-1 (2026-11-20): the goal's fast lift there is the week rule's light version, not a plan session.
        if (ex.goalPlan && !ex.goalPlan.giveBack && !ex.goalPlan.nearMatch) item.goalPlan = { quality: ex.goalPlan.quality, week: ex.goalPlan.week, slot: ex.goalPlan.slot ?? "B" };
        // Stamp the library id + curated safe alternatives so the player can swap
        // this exercise on the Today card (safe options only). Corrective items have
        // no library id, so they carry no swap.
        const lib = EXERCISES_BY_ID.get(ex.exerciseId);
        if (lib) {
          item.exerciseId = lib.id;
          // STRICT palette binding (safeAlternativesFor): when the coach has set a pool, only offer alternatives that
          // are IN it — never fall back to the full safe list, or the player would see exercises the coach didn't
          // approve. An empty intersection means "no swap offered" for this item. No pool at all (Lite/unconfigured
          // team) → the full curated safe list. The primer options are the coach's own for that slot.
          const chosen = safeAlternativesFor(session, ex);
          // The player's own picks in this group come first (his swaps), then the curated safe alternatives.
          const mine = pickSwapsFor(lib.id).map((id) => EXERCISES_BY_ID.get(id)!);
          const mineIds = new Set(mine.map((a) => a.id));
          const alts: TodayAlternative[] = [
            ...mine.map((a) => ({ id: a.id, name: a.nameEN || a.nameIS, mine: true as const })),
            ...chosen.filter((a) => !mineIds.has(a.id)),
          ];
          // On the main two-leg lift: one-leg lifts from the team's list (his own picks first), each with its own
          // dose for the day — on a goal-plan lift the goal's dose, with the speed its % of max stands for in that
          // lift — checked against the day rules (oneLegSwap.ts, the coach's calls 2026-12-08).
          for (const o of oneLegOptionsFor(session, ex)) {
            if (alts.some((a) => a.id === o.id)) continue;
            const method = [o.dose.intensity, o.dose.cue].filter(Boolean).join(" · ");
            alts.push({
              id: o.id, name: o.name, ...(o.mine ? { mine: true as const } : {}),
              dose: {
                sets: o.dose.sets, reps: o.dose.reps, ...(o.dose.rest ? { rest: o.dose.rest } : {}), ...(method ? { method } : {}),
                ...(o.dose.velocityLossCap ? { vlCap: o.dose.velocityLossCap } : {}),
                ...(o.dose.speedZone ? { speedZone: { min: o.dose.speedZone.min, max: o.dose.speedZone.max } } : {}),
              },
            });
          }
          if (alts.length > 0) item.alternatives = alts;
        }
        return item;
      }),
    }));

  // Surface the coach's authored block prescription (quality · %1RM · scheme) on the first main strength
  // block, so the player SEES the block rule the coach set. The day's METHOD is NOT shown here — it's
  // owned by the per-MD structures and already rendered on each block (structureId → method how-to).
  // Never on a warm-up / mobility block: the block rule is about the lifts, not the prep. Not at all on a day whose own
  // dose does not follow the block (2026-12-06): the line would tell the player the opposite of the session (blockFit.ts).
  const be = session.blockEmphasis;
  const mainIdx = strengthBlocks.findIndex((b) => b.kind !== "prep");
  if (be && mainIdx >= 0 && sessionFollowsBlock(session.blocks, be)) {
    const detail = [
      isIS ? be.pct1rm?.is : be.pct1rm?.en,
      isIS ? be.intent.is : be.intent.en,
    ].filter(Boolean).join(" · ");
    const label = isIS ? be.quality.is : be.quality.en;
    strengthBlocks[mainIdx] = { ...strengthBlocks[mainIdx], prescription: detail ? `${label} · ${detail}` : label };
  }

  return [...correctiveBlock, ...strengthBlocks];
}
