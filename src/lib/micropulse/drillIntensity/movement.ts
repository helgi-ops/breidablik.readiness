/**
 * Which movement count a team's drill and week reads use (roadmap 2027, item 4: the drill read for Lite teams).
 *
 *   - "ima": Catapult's inertial hard movements (IMA medium + high: accelerations, braking, changes of direction) —
 *     Vector Pro units. hardIma.ts.
 *   - "efforts": Catapult's acceleration + deceleration efforts from GPS (`accel_decel_efforts` on the day,
 *     `accel_total + decel_total` on a period — the same count, checked on Keflavík 2026: a day's periods sum to the
 *     day) — Vector Core / Lite units, which send no IMA.
 *
 * One team, one count: a player's training is always read against his match in the SAME count, so the two never mix.
 * Picked by the data, not the plan name: a count is live when it is there on at least half of the team's player-days
 * with load (a stray Pro unit on a Lite team must not switch it). IMA wins when both are live.
 *
 * The efforts count is shown beside the running, never used for the drill type: the type's 150% line was set on hard
 * IMA (stimulus.ts), so a Lite drill is typed by its running alone until the line is checked on Lite data. Pure.
 */

export type Bi = { en: string; is: string };
export type MovementKind = "ima" | "efforts";

/** Share of player-days a count must be on to be the team's count. */
export const MOVEMENT_LIVE_SHARE = 0.5;

const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** The day's acceleration + deceleration efforts (Core / Lite); null when the unit did not send them. */
export function dayEfforts(r: Record<string, unknown>): number | null {
  const v = num(r.accel_decel_efforts);
  return v != null && v > 0 ? v : null;
}

/** A period's acceleration + deceleration efforts (player_drill_load); null without either. */
export function periodEfforts(r: { accel_total?: unknown; decel_total?: unknown }): number | null {
  const a = num(r.accel_total), d = num(r.decel_total);
  if (a == null && d == null) return null;
  const s = (a ?? 0) + (d ?? 0);
  return s > 0 ? s : null;
}

/** The team's movement count from its player-days ({ ima, efforts } of each); null when neither is live. */
export function teamMovementKind(days: ReadonlyArray<{ ima: number | null; efforts: number | null }>): MovementKind | null {
  if (!days.length) return null;
  const share = (k: "ima" | "efforts") => days.filter((d) => (d[k] ?? 0) > 0).length / days.length;
  if (share("ima") >= MOVEMENT_LIVE_SHARE) return "ima";
  if (share("efforts") >= MOVEMENT_LIVE_SHARE) return "efforts";
  return null;
}

/**
 * A period's minutes: Catapult's duration, else Player Load ÷ Player Load per minute (Core / Lite periods come without
 * a duration; on Keflavík 2026 the two agree to the minute wherever both exist). Null when neither gives one.
 */
export function periodMinutes(r: { duration_min?: unknown; player_load?: unknown; player_load_per_min?: unknown }): number | null {
  const d = num(r.duration_min);
  if (d != null && d > 0) return d;
  const pl = num(r.player_load), plm = num(r.player_load_per_min);
  return pl != null && plm != null && pl > 0 && plm > 0 ? Math.round((pl / plm) * 10) / 10 : null;
}

/** Rows with their minutes filled the same way (periodMinutes), for every drill reader (no stored value changes). */
export function withPeriodMinutes<T extends { duration_min?: unknown; player_load?: unknown; player_load_per_min?: unknown }>(rows: T[]): T[] {
  return rows.map((r) => {
    const d = num(r.duration_min);
    if (d != null && d > 0) return r;
    const m = periodMinutes(r);
    return m == null ? r : { ...r, duration_min: m };
  });
}

/** How a team's GPS sessions are cut: days with periods and the median periods a day (1–2 = the whole session, or
 *  match halves — no drill has its own period yet). */
export type PeriodShape = { days: number; perDay: number | null };
/** Median periods per day at or under this = sessions come whole (Lite teams 2026: "Auto Created Period", halves). */
export const WHOLE_SESSION_PERIODS = 2;

export function periodShape(rows: ReadonlyArray<{ session_date: string; period_norm: string }>): PeriodShape {
  const byDay = new Map<string, Set<string>>();
  for (const r of rows) byDay.set(r.session_date, (byDay.get(r.session_date) ?? new Set()).add(r.period_norm));
  const n = [...byDay.values()].map((s) => s.size).sort((a, b) => a - b);
  if (!n.length) return { days: 0, perDay: null };
  const m = Math.floor(n.length / 2);
  return { days: n.length, perDay: n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2 };
}

/** True when the team has GPS periods but each session comes whole (so no drill can be read yet). */
export const sessionsComeWhole = (s: PeriodShape | null | undefined): boolean => !!s && s.days > 0 && s.perDay != null && s.perDay <= WHOLE_SESSION_PERIODS;

/** What to do about it, for the drill pages (shown only when sessionsComeWhole). */
export const CUT_PERIODS_HELP: Bi = {
  en: "Your GPS sessions arrive as one period each, so no drill has its own numbers yet. To read each drill, cut it into its own period in OpenField and name the period with the drill's code — for example S12 L1 and S12 L2 for two sets. MicroPulse then ties each period to the drill and reads it per minute against the players' own match. The training week against the match (the tab “The week”) works already, from the whole sessions.",
  is: "GPS-æfingarnar ykkar koma sem einn kafli hver, svo ekkert drill hefur eigin tölur enn. Til að lesa hvert drill: skerðu það í eigin kafla í OpenField og nefndu kaflann með kóða drillsins — til dæmis S12 L1 og S12 L2 fyrir tvö sett. MicroPulse tengir þá hvern kafla við drillið og les það á mínútu á móti leik leikmannanna sjálfra. Æfingavikan á móti leiknum (flipinn „Vikan“) virkar nú þegar, úr heilu æfingunum.",
};

/** The movement count in words, for labels. */
export const MOVEMENT_LABEL: Record<MovementKind, Bi> = {
  ima: { en: "hard movements (IMA)", is: "kröftugar hreyfingar (IMA)" },
  efforts: { en: "accelerations + braking (GPS efforts)", is: "hraðaaukningar + hemlanir (GPS-átök)" },
};

/** How the efforts count is read (screen + PDF), shown only when the team uses it. */
export const EFFORTS_METHOD: Bi = {
  en: "This team's units send no IMA (Catapult Vector Core), so movement = acceleration + deceleration efforts from GPS, read the same way against the player's own match. It is a different count from IMA: compare it within the team, not with a Pro team's numbers. Drill types use the running alone until the movement line is checked on this count.",
  is: "Tæki liðsins senda ekki IMA (Catapult Vector Core), svo hreyfingar = hraðaaukningar og hemlanir (átök) úr GPS, lesnar á sama hátt á móti leik leikmannsins sjálfs. Þetta er önnur talning en IMA: berðu hana saman innan liðsins, ekki við tölur Pro-liðs. Gerð drillu er lesin úr hlaupunum einum þar til hreyfilínan hefur verið prófuð á þessari talningu.",
};

/** The week read's words say "hard movements"; with the efforts count they say what was counted. */
export function relabelMovement(b: Bi, kind: MovementKind | null): Bi {
  if (kind !== "efforts") return b;
  return {
    en: b.en.replace(/hard movements/g, "accelerations + braking"),
    is: b.is.replace(/hörðum hreyfingum/g, "hraðaaukningum og hemlunum").replace(/hörðu hreyfingarnar/g, "hraðaaukningarnar og hemlanirnar"),
  };
}
