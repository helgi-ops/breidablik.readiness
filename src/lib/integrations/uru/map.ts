/**
 * URU (coach.uru.zone) → MicroPulse, pure parts: which URU exercise is which of our lifts, how a URU session becomes
 * velocity rows, and how a URU client is matched to a player by name. No I/O here (tested in __tests__/map.test.ts).
 *
 * URU's coach API (read-only, https://coach.uru.zone/api): a session has exercises; each exercise has sets with
 * `weight` (kg — per implement for per-hand exercises, else the total; never multiplied) and `mean_concentric_speed`
 * (m/s, the set's stored mean concentric speed; null when unavailable). Other-hand rows (MirrorSet, other_hand: true)
 * carry weight and reps only, no speed, so they are not stored. No per-rep series and no peak velocity.
 */

export type UruSet = {
  weight?: number | null;
  rep_count?: number | null;
  other_hand?: boolean;
  mean_concentric_speed?: number | null;
  uru_score?: number | null;
  uru_power_score?: number | null;
  vq?: number | null;
  last_rep_vq?: number | null;
  tut?: number | null;
  tempo?: { concentric?: number | null; eccentric?: number | null } | null;
};
export type UruLoggedExercise = {
  exercise_id?: number | null;
  name?: string | null;
  order_id?: number | null;
  set_count?: number | null;
  sets?: unknown;
};
export type UruSession = {
  id: number;
  name?: string | null;
  created_at: string;
  duration?: number | null;
  finished?: boolean;
  exercises?: UruLoggedExercise[] | null;
};

/** The names GymAware wrote for the two lifts the suggested weight reads (VBT_LOAD_LIFTS.sourceNames), so a URU set
 *  lands where every reader already looks. Other exercises keep URU's own name. */
export const URU_CANONICAL = { trapBar: "Deadlift (Trap Bar)", bss: "Squat (Bulgarian Split)" } as const;

/** Lower-case, accents off, Icelandic letters spelled out (ð→d, þ→th, æ→ae), so "Lúðvíksson" = "Ludviksson". */
const norm = (s: string | null | undefined): string =>
  (s ?? "").toLowerCase().replace(/ð/g, "d").replace(/þ/g, "th").replace(/æ/g, "ae").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** URU exercise name → the stored exercise name (canonical for trap bar / Bulgarian split squat, else URU's own). */
export function uruExerciseName(name: string | null | undefined): string {
  const n = norm(name);
  if (!n) return "Unknown";
  if (/\b(trap|hex|hexagonal)\b/.test(n) && /\b(deadlift|dl|bar)\b/.test(n)) return URU_CANONICAL.trapBar;
  if (/\bbulgarian\b/.test(n) || /\brear foot elevated\b/.test(n) || /\brfess?\b/.test(n)) return URU_CANONICAL.bss;
  return String(name).trim();
}

/** Primary-hand sets in workout order. The docs type `sets` as "Set | MirrorSet[][]" (set groups) without an example,
 *  so any nesting is flattened and other-hand rows are dropped. */
export function primarySets(sets: unknown): UruSet[] {
  const out: UruSet[] = [];
  const walk = (x: unknown) => {
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x && typeof x === "object" && (x as UruSet).other_hand !== true && ("weight" in x || "rep_count" in x || "mean_concentric_speed" in x)) out.push(x as UruSet);
  };
  walk(sets);
  return out;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** A URU timestamp ("UTC is implied when the offset is omitted") as a date key in the given time zone. */
export function uruDateKey(createdAt: string, timeZone = "Atlantic/Reykjavik"): string {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(createdAt) ? createdAt : `${createdAt}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return createdAt.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export type UruVbtRow = {
  player_id: string;
  session_date: string;
  exercise_name: string;
  load_kg: number | null;
  reps: number | null;
  mean_velocity: number | null;
  gymaware_set_id: string;
  gymaware_athlete_id: string;
  source: "uru";
  raw_json: Record<string, unknown>;
};

/** One URU session → rows for the shared velocity table (one per primary set). The set id is stable across syncs:
 *  "uru:<session id>:<exercise position>:<set position>". */
export function sessionToRows(session: UruSession, playerId: string, linkId: string, timeZone?: string): UruVbtRow[] {
  const date = uruDateKey(session.created_at, timeZone);
  const rows: UruVbtRow[] = [];
  (session.exercises ?? []).forEach((ex, ei) => {
    const pos = ex.order_id ?? ei;
    primarySets(ex.sets).forEach((s, si) => {
      rows.push({
        player_id: playerId,
        session_date: date,
        exercise_name: uruExerciseName(ex.name),
        load_kg: num(s.weight),
        reps: num(s.rep_count),
        mean_velocity: num(s.mean_concentric_speed),
        gymaware_set_id: `uru:${session.id}:${pos}:${si}`,
        gymaware_athlete_id: linkId,
        source: "uru",
        raw_json: { uru_session_id: session.id, uru_session_name: session.name ?? null, uru_exercise_id: ex.exercise_id ?? null, uru_exercise_name: ex.name ?? null, created_at: session.created_at, set: s },
      });
    });
  });
  return rows;
}

/** Match a URU client to a player by name: exact full name, else first name + last-name initial when exactly one
 *  player fits (an ambiguous match is left for the coach). */
export function matchPlayerByName(uruName: string | null | undefined, players: { id: string; full_name: string | null }[]): { playerId: string; method: "name" | "name_initial"; confidence: number } | null {
  const n = norm(uruName);
  if (!n) return null;
  const exact = players.filter((p) => norm(p.full_name) === n);
  if (exact.length === 1) return { playerId: exact[0].id, method: "name", confidence: 0.9 };
  const parts = n.split(" ");
  if (parts.length < 2) return null;
  const [first, last] = [parts[0], parts[parts.length - 1]];
  const fits = players.filter((p) => {
    const q = norm(p.full_name).split(" ");
    return q.length >= 2 && q[0] === first && q[q.length - 1].startsWith(last.charAt(0));
  });
  return fits.length === 1 ? { playerId: fits[0].id, method: "name_initial", confidence: 0.7 } : null;
}
