/**
 * Drill catalogue 2027: every drill is defined before it is run (format, pitch, rules) and carries a code
 * ("S04") that ties a Catapult period ("S04 4v4+2 30x25 L2") to it, plus the research it is based on.
 *
 * Area per player counts outfield players and neutrals, never keepers (Riboli 2020; de Dios-Álvarez 2024).
 * The size class follows Herzig 2026: small-sided under 100 m² per player, medium-sided 100–200 m²,
 * large-sided over 200 m². The database trigger in 20261201100000_drill_catalogue.sql uses the same numbers.
 */
import { parseDrillFormat } from "@/lib/micropulse/pitchSession/ssgPitch";

type Bi = { en: string; is: string };

export const CATEGORY_CODES = ["W", "R", "P", "S", "M", "L", "T", "D", "F", "H", "V", "G"] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const CATEGORY_LABEL: Record<CategoryCode, Bi> = {
  W: { en: "Warm-up", is: "Upphitun" },
  R: { en: "Rondo", is: "Reitur" },
  P: { en: "Possession / positional game", is: "Boltahald / stöðuleikur" },
  S: { en: "Small-sided game (under 100 m²)", is: "Lítill leikur (undir 100 m²)" },
  M: { en: "Medium-sided game (100–200 m²)", is: "Meðalstór leikur (100–200 m²)" },
  L: { en: "Large-sided game (over 200 m²)", is: "Stór leikur (yfir 200 m²)" },
  T: { en: "Transition", is: "Skiptingar (transition)" },
  D: { en: "Passing drill", is: "Sendingaæfing" },
  F: { en: "Finishing", is: "Afgreiðsla" },
  H: { en: "Running / conditioning", is: "Hlaup / þol" },
  V: { en: "Speed / agility", is: "Hraði / snerpa" },
  G: { en: "Game / tactics", is: "Leikur / taktík" },
};

/** Codes whose letter is set by area per player, not chosen. */
export const SIZE_CLASS_CODES = ["S", "M", "L"] as const;
export type SizeClass = (typeof SIZE_CLASS_CODES)[number];

export const SIZE_CLASS_SMALL_BELOW = 100;
export const SIZE_CLASS_LARGE_ABOVE = 200;

export function isSizeClassCode(c: string | null | undefined): c is SizeClass {
  return c === "S" || c === "M" || c === "L";
}

/** Herzig 2026: under 100 m² per player is small-sided, 100–200 medium-sided, over 200 large-sided. */
export function sizeClass(areaPerPlayer: number | null | undefined): SizeClass | null {
  if (areaPerPlayer == null || !Number.isFinite(areaPerPlayer) || areaPerPlayer <= 0) return null;
  if (areaPerPlayer < SIZE_CLASS_SMALL_BELOW) return "S";
  if (areaPerPlayer <= SIZE_CLASS_LARGE_ABOVE) return "M";
  return "L";
}

/** Area per player: pitch ÷ (outfield players + neutrals). Keepers are never counted. */
export function areaPerPlayer(
  lengthM: number | null | undefined,
  widthM: number | null | undefined,
  outfield: number | null | undefined,
  neutrals: number | null | undefined,
): number | null {
  const n = (outfield ?? 0) + (neutrals ?? 0);
  if (!lengthM || !widthM || !outfield || n <= 0) return null;
  return (lengthM * widthM) / n;
}

/** The catalogue code for a library category; game categories take their size class from the pitch. */
export function deriveCategoryCode(category: string | null | undefined, areaPerPlayerM2: number | null | undefined): CategoryCode | null {
  switch (String(category ?? "").toLowerCase()) {
    case "ssg": return sizeClass(areaPerPlayerM2);
    case "possession": return "P";
    case "transition": return "T";
    case "finishing": return "F";
    case "running": return "H";
    case "warmup": return "W";
    default: return null;
  }
}

export const DRILL_CODE_RE = /^[A-Z][0-9]{2,3}$/;

export function isCategoryCode(c: string | null | undefined): c is CategoryCode {
  return !!c && (CATEGORY_CODES as readonly string[]).includes(c);
}

/** A drill code is valid when it has the form "S04" and its letter is the drill's category code. */
export function codeFitsCategory(code: string | null | undefined, categoryCode: string | null | undefined): boolean {
  if (!code) return true;
  return DRILL_CODE_RE.test(code) && code[0] === categoryCode;
}

/**
 * The drill code and bout from a Catapult period name: "S04 4v4+2 30x25 L2" → { code: "S04", bout: 2 }.
 * Only a leading code whose letter is a catalogue category counts, so "U19 game" is not a code.
 */
export function parsePeriodCode(name: string | null | undefined): { code: string; bout: number | null } | null {
  const s = String(name ?? "").trim();
  const m = s.match(/^([A-Za-z])(\d{2,3})(?![\dA-Za-z])/);
  if (!m) return null;
  const letter = m[1].toUpperCase();
  if (!isCategoryCode(letter)) return null;
  const b = s.slice(m[0].length).match(/\bL(\d{1,2})\s*$/i);
  return { code: `${letter}${m[2]}`, bout: b ? Number(b[1]) : null };
}

/** The pitch and format a drill card holds, to check a period name against. */
export type CardShape = { drill_format?: string | null; field_length_m?: number | string | null; field_width_m?: number | string | null };

const pitchOf = (s: string): [number, number] | null => {
  const m = s.match(/(?<![\d.])(\d{2,3})\s*[x×]\s*(\d{2,3})(?![\d.])/i);
  return m ? [Number(m[1]), Number(m[2])].sort((a, b) => a - b) as [number, number] : null;
};
const sideOf = (s: string): number | null => {
  const m = s.match(/(?<!\d)(\d{1,2})\s*v\s*(\d{1,2})(?!\d)/i);
  return m ? Math.max(Number(m[1]), Number(m[2])) : null;
};

/**
 * True when a period name carries its own pitch ("… 60x38 …") or format ("11v11") that the library card with the
 * same code does not have — the coach reused a code that is already another drill (2026-12-14: "L08 SSG 11v11
 * 60x38" against the library's L08, 10v10+GK on 90 × 45 m). A pitch differs by more than 3 m (or 10%) on a side;
 * a format by a player or more a side, counting a keeper either way ("11v11" = "10v10+GK"). A name without a
 * pitch or format never clashes.
 */
export function nameClashesWithCard(periodName: string | null | undefined, card: CardShape): boolean {
  const name = String(periodName ?? "").replace(/^[A-Za-z]\d{2,3}(?![\dA-Za-z])/, "");
  const np = pitchOf(name);
  const cl = Number(card.field_length_m), cw = Number(card.field_width_m);
  if (np && cl > 0 && cw > 0) {
    const cp = [cl, cw].sort((a, b) => a - b);
    if (np.some((v, i) => Math.abs(v - cp[i]) > Math.max(3, cp[i] * 0.1))) return true;
  }
  const ns = sideOf(name);
  const cs = sideOf(String(card.drill_format ?? ""));
  if (ns != null && cs != null) {
    const gk = /\+\s*GK/i.test(String(card.drill_format ?? "")) ? 1 : 0;
    if (Math.min(Math.abs(ns - cs), Math.abs(ns - (cs + gk))) >= 1) return true;
  }
  return false;
}

/**
 * A set written as the drill's name plus a number, with or without the L ("SSG 11v11 3", "SSG 11v11 L3" →
 * { base: "SSG 11v11", set: 3 }). Only a whole
 * number 1–99 after a space at the very end counts, and the base must hold a letter, so "11v11" or "4v4" alone is
 * not a set. The base still has to equal the drill's name exactly (normalised) for the period to tie to it.
 */
export function parseNamedSet(name: string | null | undefined): { base: string; set: number } | null {
  const m = String(name ?? "").trim().match(/^(.*\S)\s+L?(\d{1,2})$/i);
  if (!m || !/[A-Za-zÀ-ÿ]/.test(m[1])) return null;
  const set = Number(m[2]);
  return set >= 1 ? { base: m[1], set } : null;
}

/** The set number in a period name: a code bout ("S04 … L2") or a named set ("SSG 11v11 3"). */
export function periodBoutNo(name: string | null | undefined): number | null {
  return parsePeriodCode(name)?.bout ?? parseNamedSet(name)?.set ?? null;
}

/** The next free number for a letter: S01, S02 … (two digits, three once 99 is used). */
export function nextFreeCode(existing: Array<string | null | undefined>, letter: CategoryCode): string {
  let max = 0;
  for (const c of existing) {
    if (!c || c[0] !== letter || !DRILL_CODE_RE.test(c)) continue;
    max = Math.max(max, Number(c.slice(1)));
  }
  const n = max + 1;
  return `${letter}${String(n).padStart(n > 99 ? 3 : 2, "0")}`;
}

/** Players from the drill format: "4v4+2" → 8 outfield, 2 neutrals; "+GK" means a keeper in each goal. */
export function playersFromFormat(format: string | null | undefined, category?: string | null): { outfield: number; neutrals: number; goalkeepers: number | null } | null {
  const p = parseDrillFormat(format);
  if (!p) return null;
  const goalkeepers = p.gk ? 2 : String(category ?? "").toLowerCase() === "possession" ? 0 : null;
  return { outfield: p.outfield - p.floaters, neutrals: p.floaters, goalkeepers };
}

export const GOAL_TYPES = ["none", "small_goals", "full_goals", "end_zone", "gates"] as const;
export type GoalType = (typeof GOAL_TYPES)[number];
export const GOAL_TYPE_LABEL: Record<GoalType, Bi> = {
  none: { en: "Possession (no goals)", is: "Boltahald (engin mörk)" },
  small_goals: { en: "Small goals", is: "Lítil mörk" },
  full_goals: { en: "Full goals", is: "Stór mörk" },
  end_zone: { en: "End zone", is: "Endasvæði" },
  gates: { en: "Gates", is: "Hlið" },
};

export const MARKINGS = ["zonal", "man"] as const;
export type Marking = (typeof MARKINGS)[number];
export const MARKING_LABEL: Record<Marking, Bi> = {
  zonal: { en: "Zonal", is: "Svæðisvörn" },
  man: { en: "Man-to-man", is: "Maður á mann" },
};

export const SURFACES = ["grass", "artificial", "indoor"] as const;
export type Surface = (typeof SURFACES)[number];
export const SURFACE_LABEL: Record<Surface, Bi> = {
  grass: { en: "Grass", is: "Gras" },
  artificial: { en: "Artificial turf", is: "Gervigras" },
  indoor: { en: "Indoor", is: "Inni" },
};

/** How area per player is counted; stored with every drill so each value carries its definition. */
export const APP_RULE = "outfield+neutrals_excl_gk";

/**
 * Research a drill can cite. Keys into the reference registry (appRefs.ts / ruleRefs.ts); every key here
 * must resolve and appear in docs/heimildir-aefingakerfis.md (drillCatalogue.test.ts).
 */
export const CATALOGUE_EVIDENCE_KEYS = [
  "riboli2020", "riboli2023", "dediosalvarez2024", "dediosalvarez2025", "martingarcia2019",
  "beato2023a", "beato2023b", "delloiacono2023", "clemente2022", "clementepraca2019",
  "casamichana2014", "casamichana2015", "casamichana2018", "hulka2016", "praca2022", "zanetti2022",
  "rumpf2025", "rumpf2026", "herzig2026", "asianclemente2024", "chootsungnoen2026", "nunes2020",
  "rabanomunoz2019", "garciacalvo2021", "koklu2016", "qiao2025", "manzi2026", "vanrenterghem2017",
  "rampinini2007", "casamichanacastellano2010", "lacome2018",
] as const;

/**
 * Suggested evidence per category (the coach can edit). Rondos, passing drills and finishing have no adult
 * load study yet, so they get none — never an invented one.
 */
export const DEFAULT_EVIDENCE: Partial<Record<CategoryCode, string[]>> = {
  S: ["riboli2020", "herzig2026", "delloiacono2023"],
  M: ["riboli2020", "herzig2026", "delloiacono2023"],
  L: ["riboli2020", "herzig2026", "delloiacono2023"],
  P: ["rumpf2026", "asianclemente2024"],
  T: ["chootsungnoen2026"],
  H: ["herzig2026"],
};

/** Drill catalogue columns the drill API accepts (create and edit). */
export const CATALOGUE_FIELDS = [
  "drill_code", "category_code", "outfield_players", "neutrals", "goalkeepers", "goal_type", "touch_limit",
  "marking", "offside", "rest_between_reps_s", "coach_encouragement", "surface", "evidence_keys", "transfer_areas",
] as const;

/** Fields whose change re-defines the drill: with load history, the change must be a new variant. */
export const DEFINING_FIELDS = ["field_length_m", "field_width_m", "total_players", "outfield_players", "neutrals", "goalkeepers"] as const;

const intOrNull = (v: unknown, lo: number, hi: number): number | null | undefined => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) return undefined;
  return n;
};
const boolOrNull = (v: unknown): boolean | null => (v === true || v === "true" ? true : v === false || v === "false" ? false : null);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null => ((list as readonly unknown[]).includes(v) ? (v as T) : null);

/**
 * Validated catalogue fields from a request body; only keys present in the body are returned.
 * Returns an error (EN / IS) for a malformed code or an out-of-range number.
 */
export function catalogueFieldsFrom(body: Record<string, unknown>): { ok: true; fields: Record<string, unknown> } | { ok: false; error: Bi } {
  const f: Record<string, unknown> = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
  if (has("drill_code")) {
    const c = String(body.drill_code ?? "").trim().toUpperCase();
    if (c && !DRILL_CODE_RE.test(c)) return { ok: false, error: { en: `Drill code "${c}" must be a letter and 2–3 digits, e.g. S04.`, is: `Kóðinn „${c}“ á að vera bókstafur og 2–3 tölustafir, t.d. S04.` } };
    f.drill_code = c || null;
  }
  if (has("category_code")) f.category_code = isCategoryCode(body.category_code as string) ? body.category_code : null;
  const ints: Array<[string, number, number]> = [["outfield_players", 1, 30], ["neutrals", 0, 10], ["goalkeepers", 0, 2], ["touch_limit", 1, 5], ["rest_between_reps_s", 0, 1800], ["transfer_areas", 2, 4]];
  for (const [k, lo, hi] of ints) {
    if (!has(k)) continue;
    const n = intOrNull(body[k], lo, hi);
    if (n === undefined) return { ok: false, error: { en: `${k} must be a whole number from ${lo} to ${hi}.`, is: `${k} á að vera heiltala frá ${lo} til ${hi}.` } };
    f[k] = n;
  }
  if (has("goal_type")) f.goal_type = oneOf(GOAL_TYPES, body.goal_type);
  if (has("marking")) f.marking = oneOf(MARKINGS, body.marking);
  if (has("surface")) f.surface = oneOf(SURFACES, body.surface);
  if (has("offside")) f.offside = boolOrNull(body.offside);
  if (has("coach_encouragement")) f.coach_encouragement = boolOrNull(body.coach_encouragement);
  if (has("evidence_keys")) {
    const allowed = new Set<string>(CATALOGUE_EVIDENCE_KEYS);
    const keys = Array.isArray(body.evidence_keys) ? body.evidence_keys.map(String).filter((k) => allowed.has(k)) : [];
    f.evidence_keys = [...new Set(keys)];
  }
  return { ok: true, fields: f };
}

/** A database error from the catalogue trigger or the code index, as a coach-readable message. */
export function catalogueDbError(err: { code?: string; message?: string; hint?: string } | null | undefined): { code: string; error: Bi } | null {
  if (!err) return null;
  if (err.hint === "drill_code_category_mismatch" || /does not match category/.test(err.message ?? "")) {
    const m = (err.message ?? "").match(/Drill code (\S+) does not match category (\S+)/);
    const [code, cat] = m ? [m[1], m[2]] : ["", ""];
    return { code: "drill_code_category_mismatch", error: {
      en: `The pitch now makes this a ${cat} drill, so the code ${code} no longer fits. Pick a ${cat} code.`,
      is: `Völlurinn gerir þetta nú að ${cat}-æfingu, svo kóðinn ${code} passar ekki lengur. Veldu ${cat}-kóða.`,
    } };
  }
  if (err.code === "23505" && /code_uniq/.test(err.message ?? "")) {
    return { code: "drill_code_taken", error: { en: "That code is already used by another drill in this library.", is: "Önnur æfing í safninu er þegar með þennan kóða." } };
  }
  return null;
}

/**
 * How a drill was actually run when it differed from its definition (saved_sessions.items[].actual_spec):
 * the pitch, the players, the surface, and a note. Only the fields that differed are set.
 */
export type ActualSpec = {
  field_length_m?: number;
  field_width_m?: number;
  outfield_players?: number;
  neutrals?: number;
  goalkeepers?: number;
  surface?: Surface;
  note?: string;
  /** Sets as run, when the coach corrects what was read from the Catapult periods. */
  sets?: number;
  /** Length of one set in minutes, when the coach corrects it. */
  set_minutes?: number;
  /** Rest between sets in seconds (the upload carries no period clock times, so it is entered by hand). */
  rest_between_sets_s?: number;
};

/** A clean actual_spec from a request body, or null when nothing in it is set. */
export function sanitizeActualSpec(v: unknown): ActualSpec | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const out: ActualSpec = {};
  const num = (k: keyof ActualSpec, lo: number, hi: number, int: boolean) => {
    const raw = o[k];
    if (raw === "" || raw == null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < lo || n > hi || (int && !Number.isInteger(n))) return;
    (out as Record<string, unknown>)[k] = n;
  };
  num("field_length_m", 1, 150, false);
  num("field_width_m", 1, 100, false);
  num("outfield_players", 1, 30, true);
  num("neutrals", 0, 10, true);
  num("goalkeepers", 0, 2, true);
  num("sets", 1, 20, true);
  num("set_minutes", 0.5, 60, false);
  num("rest_between_sets_s", 0, 900, true);
  const surface = oneOf(SURFACES, o.surface);
  if (surface) out.surface = surface;
  const note = typeof o.note === "string" ? o.note.trim().slice(0, 200) : "";
  if (note) out.note = note;
  return Object.keys(out).length ? out : null;
}

/**
 * "Ran differently" in words: the pitch, players, keepers, surface, area per player against the plan, and the note.
 * Sets, set length and rest are left out — they have their own line. Empty when only those were entered.
 */
export function ranDifferentlyText(
  spec: ActualSpec,
  drill: { field_length_m?: number | null; field_width_m?: number | null; outfield_players?: number | null; neutrals?: number | null; total_players?: number | null; area_per_player_m2?: number | null },
  lang: "IS" | "EN" | "is" | "en",
): string {
  const is = lang === "IS" || lang === "is";
  const parts: string[] = [];
  if (spec.field_length_m != null || spec.field_width_m != null) {
    parts.push(`${spec.field_length_m ?? drill.field_length_m ?? "?"}×${spec.field_width_m ?? drill.field_width_m ?? "?"} m`);
  }
  if (spec.outfield_players != null || spec.neutrals != null) {
    parts.push(`${spec.outfield_players ?? drill.outfield_players ?? "?"}+${spec.neutrals ?? 0}`);
  }
  if (spec.goalkeepers != null) parts.push(`${is ? "Markm." : "GK"} ${spec.goalkeepers}`);
  if (spec.surface) parts.push(is ? SURFACE_LABEL[spec.surface].is : SURFACE_LABEL[spec.surface].en);
  const app = actualAreaPerPlayer(spec, drill);
  if (app != null) {
    const planned = drill.area_per_player_m2;
    parts.push(`${Math.round(app * 10) / 10} ${is ? "m²/leikm" : "m²/player"}${planned != null ? ` (${is ? "planað" : "planned"} ${Math.round(planned * 10) / 10})` : ""}`);
  }
  if (spec.note) parts.push(`„${spec.note}“`);
  return parts.join(" · ");
}

/** Sets as run, for one drill in a saved session. */
export type SetsSummary = {
  /** Sets run (the coach's correction, else the Catapult periods counted). */
  sets: number;
  /** Each set's length in minutes as read from the periods (empty when corrected or not measured per set). */
  perSet: number[];
  /** Mean set length in minutes (the coach's correction, else read). null = no time measured. */
  setMinutes: number | null;
  /** Rest between sets in seconds: the coach's entry, else the drill's definition. */
  restS: number | null;
  restFrom: "coach" | "definition" | null;
  plannedSets: number;
  /** Planned length of one set: the drill's own duration. */
  plannedSetMinutes: number | null;
  /** Where sets / length came from. */
  source: "periods" | "coach";
  /** Sets run ≠ sets planned. */
  setsDiffer: boolean;
};

/**
 * Sets and set length for one drill as run: read from the Catapult periods (one period per set, "… L1 … L4"),
 * overridden by the coach's correction (actual_spec). Null when there is nothing measured or entered — a drill
 * matched to one unsplit period stays silent unless the coach enters sets. Pure.
 */
export function setsSummary(
  actual: { bouts?: number; bout_minutes?: Array<number | null>; duration_min?: number | null; matched_by?: string } | null | undefined,
  spec: ActualSpec | null | undefined,
  drill: { duration_min?: number | null; rest_between_reps_s?: number | null } | null | undefined,
  plannedSets: number,
): SetsSummary | null {
  const coachSets = spec?.sets != null || spec?.set_minutes != null;
  const split = (actual?.matched_by === "code" || actual?.matched_by === "name") && (actual?.bouts ?? 0) >= 1;
  if (!coachSets && !split && spec?.rest_between_sets_s == null) return null;
  const readSets = split ? (actual!.bouts as number) : null;
  const perSet = split && !coachSets ? (actual!.bout_minutes ?? []).filter((m): m is number => m != null) : [];
  const sets = spec?.sets ?? readSets ?? plannedSets;
  let setMinutes: number | null = spec?.set_minutes ?? null;
  if (setMinutes == null && split) {
    if (perSet.length) setMinutes = perSet.reduce((a, b) => a + b, 0) / perSet.length;
    else if (actual!.duration_min != null && readSets) setMinutes = actual!.duration_min / readSets;
  }
  if (setMinutes != null) setMinutes = Math.round(setMinutes * 10) / 10;
  const restS = spec?.rest_between_sets_s ?? drill?.rest_between_reps_s ?? null;
  const restFrom = spec?.rest_between_sets_s != null ? "coach" : drill?.rest_between_reps_s != null ? "definition" : null;
  return {
    sets,
    perSet: perSet.map((m) => Math.round(m * 10) / 10),
    setMinutes,
    restS,
    restFrom,
    plannedSets,
    plannedSetMinutes: drill?.duration_min ?? null,
    source: coachSets || !split ? "coach" : "periods",
    setsDiffer: sets !== plannedSets,
  };
}

/** Area per player as run: the spec's values, the drill's own where the spec left them out. */
export function actualAreaPerPlayer(
  spec: ActualSpec | null | undefined,
  drill: { field_length_m?: number | null; field_width_m?: number | null; outfield_players?: number | null; neutrals?: number | null; total_players?: number | null },
): number | null {
  if (!spec) return null;
  const L = spec.field_length_m ?? drill.field_length_m ?? null;
  const W = spec.field_width_m ?? drill.field_width_m ?? null;
  const outfield = spec.outfield_players ?? drill.outfield_players ?? null;
  const neutrals = spec.neutrals ?? (spec.outfield_players != null ? 0 : drill.neutrals ?? null);
  if (outfield != null) return areaPerPlayer(L, W, outfield, neutrals);
  const total = drill.total_players ?? null;
  return L && W && total ? (L * W) / total : null;
}
