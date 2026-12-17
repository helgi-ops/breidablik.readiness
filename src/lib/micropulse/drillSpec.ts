/**
 * A drill from its definition (2026-12-17, the coach: "can the system make the drill and use codes like S11, M12 if it does
 * not exist; what the coach has to do is define it: SSG 6v6 or possession + the pitch size + how many sets").
 *
 * Kind + format + pitch is enough to define a game, so the rest is worked out: the players, the m² per player, the code
 * letter (Herzig 2026: S under 100, M 100–200, L over 200 m² per player; P possession, T transition) and the next free
 * number. Two ways in: the quick form (QuickDrillForm) and the Catapult period name ("SSG 6v6 40x30 L1").
 *
 * A period name makes a drill only when it says ALL of it and nothing else. "SSG 6v6 3" has no pitch and "Build up 8v8
 * 60x40" is something more than a game, so both wait for the coach in Unmatched periods. Pure: no database here.
 */
import { parseDrillFormat } from "@/lib/micropulse/pitchSession/ssgPitch";
import { APP_RULE, DEFAULT_EVIDENCE, DRILL_CODE_RE, nextFreeCode, parseNamedSet, parsePeriodCode, sizeClass, type CategoryCode } from "./drillCatalogue";

export const DRILL_KINDS = ["ssg", "possession", "transition"] as const;
export type DrillKind = (typeof DRILL_KINDS)[number];
export const isDrillKind = (v: unknown): v is DrillKind => (DRILL_KINDS as readonly unknown[]).includes(v);

export const KIND_LABEL: Record<DrillKind, { en: string; is: string }> = {
  ssg: { en: "Game on goals (SSG)", is: "Leikur á mörk (SSG)" },
  possession: { en: "Possession", is: "Boltahald (possession)" },
  transition: { en: "Transition", is: "Skiptingar (transition)" },
};
/** As written in OpenField and in the drill's name: English, like the coach's own period names. */
const KIND_WORD: Record<DrillKind, string> = { ssg: "SSG", possession: "Possession", transition: "Transition" };

/** "Full Pitch" = 105 × 68 m (confirmed by the coach, 2026-12-17; the same size ssgPitch draws). */
export const FULL_PITCH = { lengthM: 105, widthM: 68 } as const;

export type DrillSpec = { kind: DrillKind; format: string; lengthM: number; widthM: number; fullPitch?: boolean };
export type DrillPlayers = { teams: number[]; outfield: number; floaters: number; goalkeepers: number };

/** Outside these the size or the format is a typing mistake, and no drill is made from it. MicroPulse's choice. */
export const SPEC_LIMITS = { teamMax: 11, floatersMax: 6, sideMin: 5, lengthMax: 120, areaMin: 10, areaMax: 600, setsMax: 20 } as const;

const FORMAT_RE = /\d{1,2}\s*v\s*\d{1,2}(?:\s*v\s*\d{1,2})?(?:\s*\+\s*(?:\d{1,2}(?![\dx×v])|GK|GR)(?![A-Za-z]))*/i;
const PITCH_RE = /(?<![\d.])(\d{1,3})\s*[x×]\s*(\d{1,3})(?:\s*m)?(?![\d.])/i;
const FULL_RE = /\bfull[\s-]?pitch\b/i;
const KIND_RE: Array<[DrillKind, RegExp]> = [["ssg", /\bSSG\b/i], ["possession", /\bpossession\b/i], ["transition", /\btransition\b/i]];

/** "5V5 + GK" → "5v5+GK". */
export function cleanFormat(format: string | null | undefined): string {
  return String(format ?? "").replace(/\s+/g, "").replace(/v/gi, "v").replace(/gr|gk/gi, "GK");
}

/**
 * Who is on the pitch. Keepers are never counted in the area. In a game, 11 a side is a whole team, so one of the eleven is
 * the keeper: "SSG 11v11" = 10v10+GK (how the coach's M24 and L14 were made). Null when it is not a format.
 */
export function drillPlayers(kind: DrillKind, format: string): DrillPlayers | null {
  const p = parseDrillFormat(cleanFormat(format));
  if (!p) return null;
  const whole = kind !== "possession" && p.teams.length === 2 && p.teams.every((n) => n === 11) && !p.gk;
  const teams = whole ? p.teams.map((n) => n - 1) : p.teams;
  return { teams, outfield: teams.reduce((a, n) => a + n, 0), floaters: p.floaters, goalkeepers: p.gk || whole ? 2 : 0 };
}

export function specArea(s: DrillSpec): number | null {
  const p = drillPlayers(s.kind, s.format);
  return p ? (s.lengthM * s.widthM) / (p.outfield + p.floaters) : null;
}

/** What is wrong with a definition, in words; null when it can be a drill. */
export function specProblem(s: DrillSpec): { en: string; is: string } | null {
  const p = drillPlayers(s.kind, s.format);
  const L = SPEC_LIMITS;
  if (!p || !/^\d{1,2}v\d{1,2}(v\d{1,2})?(\+(\d{1,2}|GK))*$/.test(cleanFormat(s.format))) return { en: "Write the players like 6v6, 10v7+1 or 5v5+GK.", is: "Skrifaðu leikmennina svona: 6v6, 10v7+1 eða 5v5+GK." };
  if (p.teams.some((n) => n < 1 || n > L.teamMax) || p.floaters > L.floatersMax || p.outfield + p.floaters > 30) return { en: `At most ${L.teamMax} a side and ${L.floatersMax} floaters.`, is: `Mest ${L.teamMax} í liði og ${L.floatersMax} fljótandi.` };
  const [w, l] = [s.lengthM, s.widthM].sort((a, b) => a - b);
  if (!(w >= L.sideMin) || !(l <= L.lengthMax)) return { en: `The pitch sides must be ${L.sideMin}–${L.lengthMax} m.`, is: `Hliðar vallarins eiga að vera ${L.sideMin}–${L.lengthMax} m.` };
  const a = specArea(s)!;
  if (a < L.areaMin || a > L.areaMax) return { en: `${Math.round(a)} m² per player cannot be right. Check the pitch and the players.`, is: `${Math.round(a)} m² á leikmann getur ekki staðist. Athugaðu völlinn og leikmennina.` };
  return null;
}

/** The code letter: games by m² per player, the others by what they are. */
export function specLetter(s: DrillSpec): CategoryCode | null {
  return s.kind === "possession" ? "P" : s.kind === "transition" ? "T" : sizeClass(specArea(s));
}

/** The same drill = the same kind, players, keepers and pitch (either way round). */
export function specKey(s: DrillSpec): string | null {
  const p = drillPlayers(s.kind, s.format);
  if (!p) return null;
  const [w, l] = [s.lengthM, s.widthM].map(Math.round).sort((a, b) => a - b);
  return `${s.kind}|${[...p.teams].sort((a, b) => b - a).join("v")}+${p.floaters}|${p.goalkeepers ? "gk" : "-"}|${l}x${w}`;
}

export type LibraryCard = {
  id: string; drill_code: string | null; drill_name: string | null; category: string | null; drill_format: string | null;
  field_length_m: number | string | null; field_width_m: number | string | null; transfer_areas?: number | null;
};

export function cardSpec(c: LibraryCard): DrillSpec | null {
  const lengthM = Number(c.field_length_m), widthM = Number(c.field_width_m);
  if (!isDrillKind(c.category) || !c.drill_format || !(lengthM > 0) || !(widthM > 0)) return null;
  return { kind: c.category, format: c.drill_format, lengthM, widthM };
}

const byCode = (a: LibraryCard, b: LibraryCard) => (a.drill_code ? 0 : 1) - (b.drill_code ? 0 : 1) || String(a.drill_code).localeCompare(String(b.drill_code));

/** The library drill that already is this one, coded ones first. */
export function findSameDrill<T extends LibraryCard>(s: DrillSpec, cards: T[]): T | null {
  const key = specKey(s);
  return cards.filter((c) => { const x = cardSpec(c); return !!x && specKey(x) === key; }).sort(byCode)[0] ?? null;
}

/** The same game and pitch, but with keepers where this has none, or the other way round. Said in the form, never tied. */
export function findKeeperTwin<T extends LibraryCard>(s: DrillSpec, cards: T[]): T | null {
  const bare = (x: DrillSpec) => specKey(x)?.replace(/\|(gk|-)\|/, "|") ?? null;
  return cards.filter((c) => { const x = cardSpec(c); return !!x && specKey(x) !== specKey(s) && bare(x) === bare(s); }).sort(byCode)[0] ?? null;
}

const pitchWord = (s: DrillSpec) => (s.fullPitch ? "Full Pitch" : `${Math.round(s.lengthM)}x${Math.round(s.widthM)}`);
export const specName = (s: DrillSpec): string => `${KIND_WORD[s.kind]} ${cleanFormat(s.format)} ${pitchWord(s)}`;

/** The names to give the sets in OpenField: "S15 SSG 6v6 40x25 L1" … */
export function setNames(code: string | null, name: string, sets: number): string[] {
  const n = Math.max(1, Math.min(SPEC_LIMITS.setsMax, Math.round(sets) || 1));
  return Array.from({ length: n }, (_, i) => `${code ? `${code} ` : ""}${name} L${i + 1}`);
}

/** Period name without its code and set number, and the code. */
function stripName(name: string): { code: string | null; rest: string } {
  const s = name.trim();
  const code = parsePeriodCode(s)?.code ?? null;
  const rest = (code ? s.replace(/^[A-Za-z]\d{2,3}/, "") : s).trim();
  return { code, rest: parseNamedSet(rest)?.base ?? rest };
}

/** The same for every set of one drill: "SSG 6v6 3" and "S14 SSG 6v6 L1" → "ssg 6v6". */
export const periodBase = (name: string): string => stripName(name).rest.toLowerCase().replace(/\s+/g, " ");

/** What a period name says about the drill, also when something is missing: it fills in the form for the coach. */
export function readPeriodName(name: string | null | undefined): { kind: DrillKind | null; format: string | null; lengthM: number | null; widthM: number | null; fullPitch: boolean; code: string | null; extra: string } {
  const { code, rest } = stripName(String(name ?? ""));
  const f = rest.match(FORMAT_RE)?.[0] ?? null;
  let left = f ? rest.replace(f, " ") : rest;
  const p = left.match(PITCH_RE);
  if (p) left = left.replace(p[0], " ");
  const fullPitch = !p && FULL_RE.test(left);
  if (fullPitch) left = left.replace(FULL_RE, " ");
  const word = KIND_RE.find(([, re]) => re.test(left));
  if (word) left = left.replace(word[1], " ");
  const format = f ? cleanFormat(f) : null;
  // Without the word: the code's letter, else 11v11 is a game ("11v11 60x66"). "6v6 40x30" alone can be either: the coach says.
  const letter = code?.[0];
  const kind = word?.[0]
    ?? (letter === "P" ? "possession" : letter === "T" ? "transition" : letter === "S" || letter === "M" || letter === "L" ? "ssg" : null)
    ?? (format === "11v11" ? "ssg" : null);
  return {
    kind, format, code, fullPitch,
    lengthM: p ? Number(p[1]) : fullPitch ? FULL_PITCH.lengthM : null,
    widthM: p ? Number(p[2]) : fullPitch ? FULL_PITCH.widthM : null,
    extra: left.replace(/[\s\-–—_.,:()]+/g, " ").trim(),
  };
}

/** The whole definition in a period name, or null when a part is missing, unclear or more is written than a game. */
export function specFromPeriodName(name: string | null | undefined): { spec: DrillSpec; code: string | null } | null {
  const r = readPeriodName(name);
  if (!r.kind || !r.format || r.lengthM == null || r.widthM == null || r.extra) return null;
  const spec: DrillSpec = { kind: r.kind, format: r.format, lengthM: r.lengthM, widthM: r.widthM, ...(r.fullPitch ? { fullPitch: true } : {}) };
  return specProblem(spec) ? null : { spec, code: r.code };
}

/**
 * Set numbers for one drill's periods of a day: "… L2", "S04 … L2" or "… 2". When one period has no number and the others
 * start at 1 ("11v11 60x66", "11v11 60x66 1" … "4": a period duplicated in OpenField), the one without is set 1 and the rest
 * move up one (confirmed by the coach, 2026-12-17). Null = no number.
 */
export function setNumbers(names: string[]): Array<number | null> {
  const read = names.map((n) => {
    const l = n.trim().match(/\sL(\d{1,2})$/i);
    return l ? { n: Number(l[1]), copy: false } : { n: parseNamedSet(n)?.set ?? null, copy: true };
  });
  const nums = read.filter((x) => x.n != null);
  const shift = read.filter((x) => x.n == null).length === 1 && nums.length > 0 && nums.every((x) => x.copy) && Math.min(...nums.map((x) => x.n!)) === 1;
  return read.map((x) => (shift ? (x.n ?? 0) + 1 : x.n));
}

/** The code to give: the one the coach wrote when it fits and is free, else the next free number. */
export function codeFor(s: DrillSpec, usedCodes: Array<string | null | undefined>, wanted?: string | null): string | null {
  const letter = specLetter(s);
  if (!letter) return null;
  if (wanted && DRILL_CODE_RE.test(wanted) && wanted[0] === letter && !usedCodes.includes(wanted)) return wanted;
  return nextFreeCode(usedCodes, letter);
}

/** The drill_library columns of a new drill. Evidence = the category's suggested studies, as in the drill editor. */
export function drillRow(s: DrillSpec, code: string, sets: number | null): Record<string, unknown> {
  const p = drillPlayers(s.kind, s.format)!;
  const letter = code[0] as CategoryCode;
  return {
    sport: "football", category: s.kind, category_code: letter, drill_code: code, drill_name: specName(s), drill_format: cleanFormat(s.format),
    field_length_m: s.lengthM, field_width_m: s.widthM,
    outfield_players: p.outfield, neutrals: p.floaters, total_players: p.outfield + p.floaters, goalkeepers: p.goalkeepers,
    goal_type: s.kind === "possession" ? "none" : null,
    reps: sets ? `${sets} ${sets === 1 ? "set" : "sets"}` : null,
    app_rule: APP_RULE, evidence_keys: DEFAULT_EVIDENCE[letter] ?? [],
  };
}
