/**
 * strengthProgramming/programmeSwap — player swaps on the team's Custom Programme (Standard mode, 2026-12-06).
 *
 * A coach-sent session carries `exerciseId` + `alternatives` on each item (toTodayStructure), so the swap reads them
 * straight off the item. The team programme (layer 3, `v_player_today_microdose_final` → the team's template table)
 * is free text the coach typed: `{ block, items: string[] }`, with lines such as
 * "1) Jump Shrugs — CLUSTER: 2 reps × 3 sett" next to notes such as "Total time: ~12–16 mín". This module:
 *
 *   1. finds the library exercise a programme line names (`matchProgrammeLine`) — conservative: the line must start
 *      with the exercise's name (after any "1)", "A1.", "•" label) and the name must be a library name or one of the
 *      few common short names below. A line that offers a choice ("Trap-bar DL eða RFESS", "Box Jump / Broad Jump")
 *      is the coach's own choice already and gets no swap. Notes, rest lines and unknown exercises get none;
 *   2. gives the safe options (`programmeSwapOptions`) — the SAME rule as a coach-sent item: the exercise's curated
 *      `alternatives`, strictly inside the team's strength palette when the coach set one (full curated list when not);
 *   3. shows the swap at read time (`overlayProgrammeSwaps`) — the programme row and the coach-sent override table are
 *      never written. The swap lives only in `player_exercise_swaps` (block + position + from + to); the line's dose
 *      text is kept and only the exercise name changes. A swap whose line no longer names `from` (the coach edited
 *      the programme) is ignored.
 *
 * Pure and client-safe: the player card and the swap route use the same functions, so what the card offers is what
 * the route accepts.
 */
import { EXERCISE_LIBRARY, EXERCISES_BY_ID } from "./exerciseLibrary";

/** A programme line that names one library exercise: where the name sits in the line, so the dose text is kept. */
export type ProgrammeLineMatch = { exerciseId: string; start: number; end: number };

/** One stored swap (a `player_exercise_swaps` row). */
export type ProgrammeSwapRow = { block: string; position: number; from: string; to: string };

/** A programme line the player may swap (what the card lists). */
export type ProgrammeSwappable = {
  block: string;
  position: number;
  /** The exercise on the card now (the swap target when swapped). */
  exerciseId: string;
  name: string;
  /** The exercise the coach's programme names (the swap-back target). */
  originId: string;
  originName: string;
  /** Options to switch to (the original first when swapped). */
  alternatives: { id: string; name: string }[];
  swapped: boolean;
};

function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Common short names in coaches' programmes → library id. Only names that mean one library exercise. */
const SHORT_NAMES: Record<string, string> = {
  "iso hamstring": "ex_hamstring_iso",
  "hamstring isometric": "ex_hamstring_iso",
  "copenhagen hold": "ex_copenhagen_iso",
  "adductor squeeze": "ex_adductor_squeeze",
  "plate squeeze": "ex_adductor_squeeze",
  "adductor ball squeeze": "ex_adductor_squeeze",
  "ball squeeze": "ex_adductor_squeeze",
  // The coach's "Adductor ISO" is the squeeze (confirmed 2026-12-06), also when written per leg.
  "adductor iso": "ex_adductor_squeeze",
  "iso adductor": "ex_adductor_squeeze",
  "adductor isometric": "ex_adductor_squeeze",
  "trap bar dl": "ex_trap_bar_dl",
  "trapbar deadlift": "ex_trap_bar_dl",
  "trapbar dl": "ex_trap_bar_dl",
  "rfess": "ex_bulgarian_ss",
  "rear foot elevated split squat": "ex_bulgarian_ss",
  "iso mid thigh pull": "ex_imtp_iso",
  "isometric mid thigh pull": "ex_imtp_iso",
  "trap bar jump": "ex_trap_bar_jump_squat",
  "drop jump": "ex_depth_jump",
  "pogo jump": "ex_pogo_hops",
  "pogo hop": "ex_pogo_hops",
  "hurdle hop": "ex_hurdle_hops",
  "band assisted jump": "ex_band_assisted_jump",
  "assisted jump": "ex_band_assisted_jump",
  "bench press": "ex_bb_bench_press",
  "overhead press": "ex_bb_overhead_press",
  "push press": "ex_bb_push_press",
};

const BY_NAME: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const e of EXERCISE_LIBRARY) {
    for (const n of [e.nameEN, e.nameIS]) {
      if (!n) continue;
      if (!m.has(norm(n))) m.set(norm(n), e.id);
      const bare = n.replace(/\s*\([^)]*\)\s*/g, " ").trim();
      if (bare && !m.has(norm(bare))) m.set(norm(bare), e.id);
    }
  }
  for (const [k, id] of Object.entries(SHORT_NAMES)) if (EXERCISES_BY_ID.has(id) && !m.has(k)) m.set(k, id);
  return m;
})();

/** The library id for an exercise name (exact, then the singular: "Jump Shrugs" → Jump shrug). */
function idForName(name: string): string | null {
  const n = norm(name);
  if (!n) return null;
  return BY_NAME.get(n) ?? BY_NAME.get(n.replace(/(\w{2,})s$/u, "$1")) ?? null;
}

/** A leading label: "•", "-", "1)", "1", "1a", "A", "A1.", "B2." (followed by a space). */
const LABEL = /^\s*(?:[•\-–]|\d{1,2}[a-d]?[.)]?|[A-Da-d]\d?[.)]?)\s+/u;
/** Where the exercise name ends: a dash/colon/dot separator, an "@", a bracket, or the first number. */
const NAME_END = /\s+[—–-]\s|\s*[:·@(]|\s+\d|\s*×/u;
/** A bracket right after the name that names another exercise: "Adductor ISO (Copenhagen)" is the Copenhagen hold,
 *  not the squeeze. The bracket is then part of the name (a swap replaces both). */
const BRACKET_REFINE: Record<string, Record<string, string>> = {
  ex_adductor_squeeze: { copenhagen: "ex_copenhagen_iso" },
};

/** A line that offers a choice ("X / Y", "X eða Y", "X or Y") — the coach's own choice, no swap. */
const CHOICE = /\s\/\s|\/|\s(?:eða|or|OR)\s/u;

/** The library exercise a programme line names, or null (a note, a rest line, a choice line, an unknown exercise). */
export function matchProgrammeLine(line: unknown): ProgrammeLineMatch | null {
  if (typeof line !== "string") return null;
  const label = line.match(LABEL);
  const start = label ? label[0].length : line.length - line.trimStart().length;
  const rest = line.slice(start);
  const endRel = rest.search(NAME_END);
  const nameRaw = (endRel >= 0 ? rest.slice(0, endRel) : rest).trimEnd();
  if (!nameRaw || nameRaw.length > 48 || CHOICE.test(nameRaw)) return null;
  const id = idForName(nameRaw);
  if (!id) return null;
  const bracket = rest.slice(nameRaw.length).match(/^\s*\(([^)]*)\)/u);
  const refined = bracket ? BRACKET_REFINE[id]?.[norm(bracket[1])] : undefined;
  if (refined && bracket) return { exerciseId: refined, start, end: start + nameRaw.length + bracket[0].length };
  return { exerciseId: id, start, end: start + nameRaw.length };
}

/** The exercise's name as the card shows it (English in both languages, the coach's call 2026-12-05). */
export function exerciseName(id: string): string {
  const ex = EXERCISES_BY_ID.get(id);
  return ex ? ex.nameEN || ex.nameIS : id;
}

/** The team palette as one pool of ids (any slot). */
export function palettePoolOf(slots: unknown): Set<string> {
  const out = new Set<string>();
  if (!slots || typeof slots !== "object") return out;
  for (const v of Object.values(slots as Record<string, unknown>)) {
    if (Array.isArray(v)) for (const id of v) if (typeof id === "string") out.add(id);
  }
  return out;
}

/** Safe options for a programme exercise: its curated alternatives, inside the palette when the coach set one. */
export function programmeSwapOptions(exerciseId: string, palette: Set<string>): { id: string; name: string }[] {
  const lib = EXERCISES_BY_ID.get(exerciseId);
  if (!lib) return [];
  return (lib.alternatives ?? [])
    .filter((id) => id !== lib.id && EXERCISES_BY_ID.has(id) && (!palette.size || palette.has(id)))
    .map((id) => ({ id, name: exerciseName(id) }));
}

function blocksOf(structure: unknown): { block: string; items: unknown[] }[] {
  if (!Array.isArray(structure)) return [];
  return structure.map((b) => {
    const r = (b ?? {}) as Record<string, unknown>;
    return { block: String(r.block ?? ""), items: Array.isArray(r.items) ? r.items : [] };
  });
}

/** The stored swap for a line, when the line still names its `from` exercise. */
function swapFor(swaps: ProgrammeSwapRow[], block: string, position: number, m: ProgrammeLineMatch | null): ProgrammeSwapRow | null {
  if (!m) return null;
  return swaps.find((s) => s.block === block && s.position === position && s.from === m.exerciseId && EXERCISES_BY_ID.has(s.to)) ?? null;
}

/** The programme with the player's swaps shown: the swapped line names the new exercise, the dose text is kept. */
export function overlayProgrammeSwaps(structure: unknown, swaps: ProgrammeSwapRow[]): unknown {
  if (!Array.isArray(structure) || swaps.length === 0) return structure;
  return structure.map((b) => {
    const r = (b ?? {}) as Record<string, unknown>;
    if (!Array.isArray(r.items)) return b;
    const block = String(r.block ?? "");
    let changed = false;
    const items = r.items.map((it, position) => {
      const m = matchProgrammeLine(it);
      const s = swapFor(swaps, block, position, m);
      if (!s || !m || typeof it !== "string") return it;
      changed = true;
      return `${it.slice(0, m.start)}${exerciseName(s.to)}${it.slice(m.end)}`;
    });
    return changed ? { ...r, items } : b;
  });
}

/** The programme lines the player may swap, with their options (none when an exercise has no safe option). */
export function collectProgrammeSwappable(structure: unknown, swaps: ProgrammeSwapRow[], palette: Set<string>): ProgrammeSwappable[] {
  const out: ProgrammeSwappable[] = [];
  for (const { block, items } of blocksOf(structure)) {
    items.forEach((it, position) => {
      const m = matchProgrammeLine(it);
      if (!m) return;
      const options = programmeSwapOptions(m.exerciseId, palette);
      if (!options.length) return;
      const s = swapFor(swaps, block, position, m);
      const current = s ? s.to : m.exerciseId;
      const alternatives = s
        ? [{ id: m.exerciseId, name: exerciseName(m.exerciseId) }, ...options.filter((o) => o.id !== current)]
        : options;
      out.push({
        block,
        position,
        exerciseId: current,
        name: exerciseName(current),
        originId: m.exerciseId,
        originName: exerciseName(m.exerciseId),
        alternatives,
        swapped: !!s,
      });
    });
  }
  return out;
}
