/**
 * Small-sided games: pitch size per player (ApP) → the stimulus a game gives, and the pitch to mark out.
 * Pure. One place for the numbers the day ideas, the drill library and Build Session read.
 *
 * ApP = length × width ÷ outfield players (floaters counted, keepers not), as Riboli 2020 counts it.
 * Space for match-level running per minute (Riboli 2020, elite players): with keepers ~190 m² for total
 * distance, ~260 m² for high-speed running, ~315 m² for sprints; possession without keepers needs less
 * (~115 / ~165 / ~295 m²). Under 100 m² a game gives the most accelerations and stops and almost no
 * high-speed running (de Dios-Álvarez 2024). Length matters more than width (Casamichana 2018).
 * The cut-offs below are MicroPulse's reading of those papers: a suggestion the coach confirms, never a verdict.
 */
import type { Bi } from "@/lib/micropulse/load/peakPeriod";

export type SsgStimulus = "mechanical" | "mixed" | "locomotive";

/** ApP (m²) a game needs to reach the match's running per minute (Riboli 2020). */
export const MATCH_AREA = {
  goals: { distance: 190, highSpeed: 260, sprint: 316 },
  possession: { distance: 115, highSpeed: 165, sprint: 295 },
} as const;
/** Under this ApP a game is mechanical: many accelerations and stops, little high-speed running (de Dios-Álvarez 2024). */
export const TIGHT_AREA = 100;
/** A high-speed day wants at least this ApP with keepers (MicroPulse rounds Riboli's 262 m² down). */
export const HIGH_SPEED_AREA_GOALS = 250;
/** Sprints need near-match space (Riboli 2020: ~295–316 m²). */
export const SPRINT_AREA = 300;
/** A full pitch: 105 × 68 m. Nothing bigger is offered. */
const FULL = { length: 105, width: 68 };
/** Length : width of a suggested pitch (the SSG guide's ~1.4 : 1). */
const SHAPE = 1.4;

export const SSG_CITE = "Riboli 2020";

/** Length × width (m) for `outfield` players at `areaPerPlayer` m², ~1.4 : 1. Null when it would not fit on a full pitch. */
export function pitchDims(outfield: number, areaPerPlayer: number): { length: number; width: number } | null {
  if (!(outfield > 0) || !(areaPerPlayer > 0)) return null;
  const w = Math.sqrt((outfield * areaPerPlayer) / SHAPE);
  const l = w * SHAPE;
  if (l > FULL.length + 0.5 || w > FULL.width + 0.5) return null;
  return { length: Math.round(l), width: Math.round(w) };
}

/** "10v10+GK on 85 × 61 m" for `perTeam` a side (+ floaters) at `areaPerPlayer`. */
export function pitchLabel(perTeam: number, areaPerPlayer: number, opts?: { gk?: boolean; floaters?: number; lang?: "en" | "is" }): string {
  const floaters = opts?.floaters ?? 0;
  const d = pitchDims(perTeam * 2 + floaters, areaPerPlayer);
  const fmt = `${perTeam}v${perTeam}${floaters ? `+${floaters}` : ""}${opts?.gk ? "+GK" : ""}`;
  if (!d) return fmt;
  return `${fmt} ${opts?.lang === "is" ? "á" : "on"} ${d.length} × ${d.width} m`;
}

export type ParsedFormat = { perTeam: number; outfield: number; floaters: number; gk: boolean };

/**
 * Reads a drill format ("5v5+GK", "8v8+2", "10v10+3", "6v3", " 2v2 + 2", "3v3v3+1", "11 v 11"). `outfield` is
 * every outfield player (both or all teams + floaters); keepers ("GK", "GR") are flagged, not counted.
 */
export function parseDrillFormat(format: string | null | undefined): ParsedFormat | null {
  const s = String(format ?? "").trim();
  const m = s.match(/^(\d{1,2})\s*v\s*(\d{1,2})(?:\s*v\s*(\d{1,2}))?((?:\s*\+\s*(?:\d{1,2}|GK|GR))*)/i);
  if (!m) return null;
  const teams = [m[1], m[2], m[3]].filter(Boolean).map(Number);
  const extras = (m[4] ?? "").split("+").map((x) => x.trim()).filter(Boolean);
  const floaters = extras.filter((x) => /^\d+$/.test(x)).reduce((a, x) => a + Number(x), 0);
  const gk = extras.some((x) => /^(GK|GR)$/i.test(x)) || /\b(GK|GR)\b/i.test(s.slice(m[0].length));
  const outfield = teams.reduce((a, n) => a + n, 0) + floaters;
  if (outfield < 2) return null;
  return { perTeam: Math.max(...teams), outfield, floaters, gk };
}

/** Games where pitch size per player is what sets the load. */
export function isSpaceGame(category: string | null | undefined): boolean {
  const c = String(category ?? "").toLowerCase();
  return c === "ssg" || c === "possession";
}

/** A possession game (no goals) needs ~40% less space for the same running (Riboli 2020). */
export function isPossession(category: string | null | undefined, format?: string | null): boolean {
  const c = String(category ?? "").toLowerCase();
  if (c === "possession") return !parseDrillFormat(format)?.gk;
  return false;
}

/**
 * Suggested stimulus from pitch size, for a drill with no GPS reading yet (the SSG guide's table):
 * under 100 m² → mechanical; possession from 165 m², a game on goals from 200 m² → locomotive; else mixed.
 * Null for other drill types or without a pitch size. Once the drill has GPS data, its measured reading wins.
 */
export function suggestStimulusFromArea(input: { category: string | null | undefined; areaPerPlayer: number | null | undefined; format?: string | null }): { type: SsgStimulus; why: Bi } | null {
  if (!isSpaceGame(input.category)) return null;
  const a = input.areaPerPlayer;
  if (a == null || !Number.isFinite(a) || a <= 0) return null;
  const m2 = Math.round(a);
  const poss = isPossession(input.category, input.format);
  if (a < TIGHT_AREA) {
    return { type: "mechanical", why: { en: `${m2} m²/player: under ${TIGHT_AREA} m² gives the most accelerations and stops, little high-speed running.`, is: `${m2} m²/leikm.: undir ${TIGHT_AREA} m² gefur flestar hraðanir og stopp, lítið af hraðahlaupum.` } };
  }
  const runFrom = poss ? MATCH_AREA.possession.highSpeed : 200;
  if (a >= runFrom) {
    return { type: "locomotive", why: poss
      ? { en: `${m2} m²/player: possession from ${runFrom} m² reaches match high-speed running.`, is: `${m2} m²/leikm.: boltahald frá ${runFrom} m² nær hraðahlaupum leiks.` }
      : { en: `${m2} m²/player: a game on goals from 200 m² gives running and high-speed running (match level ~${MATCH_AREA.goals.highSpeed} m²).`, is: `${m2} m²/leikm.: leikur á mörk frá 200 m² gefur hlaup og hraðahlaup (á við leik ~${MATCH_AREA.goals.highSpeed} m²).` } };
  }
  return { type: "mixed", why: { en: `${m2} m²/player: between tight and open, running and accelerations both.`, is: `${m2} m²/leikm.: milli þröngs og opins, bæði hlaup og hraðanir.` } };
}

/** The space a drill needs for match high-speed running: possession ~165 m², a game on goals ~250 m². */
export function reachesHighSpeed(d: { category: string | null | undefined; areaPerPlayer: number | null | undefined; format?: string | null }): boolean {
  if (d.areaPerPlayer == null || !Number.isFinite(d.areaPerPlayer)) return false;
  return d.areaPerPlayer >= (isPossession(d.category, d.format) ? MATCH_AREA.possession.highSpeed : HIGH_SPEED_AREA_GOALS);
}

export type PitchCheckDrill = { name: string; category: string | null; areaPerPlayer: number | null; format?: string | null; isRunning?: boolean };
export type PitchCheck = { tone: "ok" | "warn" | "info"; headline: Bi; facts: Bi[]; cite: string };

/**
 * Does the planned session have the space the day asks for? Only a high-speed day (locomotive / MD-3) is
 * checked: it needs a game on ≥250 m²/player with keepers (≥165 m² possession), or running; and sprints need
 * ~300 m² (Riboli 2020). Small games never give the hardest stops (Manzi 2026). Null for other days or no drills.
 */
export function pitchCheckForDay(input: { sessionType: string | null; mdDay: string | null; drills: PitchCheckDrill[] }): PitchCheck | null {
  const highSpeedDay = input.sessionType === "locomotive" || (!input.sessionType && input.mdDay === "MD-3");
  if (!highSpeedDay || input.drills.length === 0) return null;
  const games = input.drills.filter((d) => isSpaceGame(d.category));
  const sized = games.filter((d) => d.areaPerPlayer != null && Number.isFinite(d.areaPerPlayer));
  const unsized = games.length - sized.length;
  const big = sized.filter((d) => reachesHighSpeed(d));
  const maxArea = sized.reduce((a, d) => Math.max(a, d.areaPerPlayer ?? 0), 0);
  const hasRunning = input.drills.some((d) => d.isRunning);
  const facts: Bi[] = [];
  if (unsized > 0) facts.push({ en: `${unsized} ${unsized === 1 ? "game has" : "games have"} no pitch size, so ${unsized === 1 ? "it" : "they"} can't be read. Add length, width and players in the drill library.`, is: `${unsized} ${unsized === 1 ? "leikur er" : "leikir eru"} án vallarstærðar og ekki hægt að lesa ${unsized === 1 ? "hann" : "þá"}. Skráðu lengd, breidd og leikmenn í æfingasafninu.` });
  if (big.length > 0) {
    const top = big.reduce((a, d) => ((d.areaPerPlayer ?? 0) > (a.areaPerPlayer ?? 0) ? d : a));
    const lines: Bi[] = [{ en: `${top.name}: ${Math.round(top.areaPerPlayer ?? 0)} m²/player.`, is: `${top.name}: ${Math.round(top.areaPerPlayer ?? 0)} m²/leikm.` }];
    if (maxArea < SPRINT_AREA && !hasRunning) lines.push({ en: `Under ~${SPRINT_AREA} m²/player sprints fall short: add 4–6 × 30–40 m sprints.`, is: `Undir ~${SPRINT_AREA} m²/leikm. vantar spretti: bættu við 4–6 × 30–40 m sprettum.` });
    lines.push({ en: "Small games never give the hardest stops from high speed: they come from running drills or the match (Manzi 2026).", is: "Litlir leikir gefa aldrei hörðustu stoppin af miklum hraða: þau koma úr hlaupaæfingum eða leiknum (Manzi 2026)." });
    return { tone: "ok", headline: { en: "The session has a game big enough for high-speed running.", is: "Æfingin er með leik sem er nógu stór fyrir hraðahlaup." }, facts: [...lines, ...facts], cite: "Riboli 2020; Manzi 2026" };
  }
  if (hasRunning) {
    return { tone: "info", headline: { en: "High-speed running comes from the running drill today: no game is big enough for it.", is: "Hraðahlaupin koma úr hlaupaæfingunni í dag: enginn leikur er nógu stór fyrir þau." }, facts: [{ en: `A game reaches match high-speed running from ~${HIGH_SPEED_AREA_GOALS} m²/player with keepers (~${MATCH_AREA.possession.highSpeed} m² possession).`, is: `Leikur nær hraðahlaupum leiks frá ~${HIGH_SPEED_AREA_GOALS} m²/leikm. með markvörðum (~${MATCH_AREA.possession.highSpeed} m² í boltahaldi).` }, ...facts], cite: SSG_CITE };
  }
  return {
    tone: "warn",
    headline: { en: "This is a high-speed day, but no game is big enough for high-speed running.", is: "Þetta er hraðahlaupadagur en enginn leikur er nógu stór fyrir hraðahlaup." },
    facts: [
      sized.length > 0
        ? { en: `Biggest game: ${Math.round(maxArea)} m²/player. Match level needs ~${HIGH_SPEED_AREA_GOALS} m² with keepers, e.g. ${pitchLabel(10, 260, { gk: true })}.`, is: `Stærsti leikurinn: ${Math.round(maxArea)} m²/leikm. Leikálag þarf ~${HIGH_SPEED_AREA_GOALS} m² með markvörðum, t.d. ${pitchLabel(10, 260, { gk: true, lang: "is" })}.` }
        : { en: `Match level needs ~${HIGH_SPEED_AREA_GOALS} m²/player with keepers, e.g. ${pitchLabel(10, 260, { gk: true })}.`, is: `Leikálag þarf ~${HIGH_SPEED_AREA_GOALS} m²/leikm. með markvörðum, t.d. ${pitchLabel(10, 260, { gk: true, lang: "is" })}.` },
      { en: "Add a bigger game, or running (sprints 4–6 × 30–40 m).", is: "Bættu við stærri leik eða hlaupum (sprettir 4–6 × 30–40 m)." },
      ...facts,
    ],
    cite: SSG_CITE,
  };
}
