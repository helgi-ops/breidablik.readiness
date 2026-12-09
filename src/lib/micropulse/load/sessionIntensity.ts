/**
 * Session intensity — how hard the session was per minute, and its sharpest acceleration and deceleration
 * (2026-12-09). One reading for every surface (post-training report, the player drawer on Today, the squad load
 * table, the GPS upload preview), so the same day shows the same numbers everywhere.
 *
 *   - Load per minute: Catapult player_load_per_minute.
 *   - Metres per minute: Catapult meterage_per_minute; else distance / minutes on the pitch (hand-entered or uploaded
 *     days); else distance / the minutes Catapult's own load-per-minute implies (days synced before the column existed).
 *   - Top acceleration / deceleration: the session's peak, m/s² (deceleration as a positive size). Catapult
 *     max_effort_acceleration / max_effort_deceleration, or the CSV "Max Acceleration" / "Max Deceleration".
 *
 * Shown, never judged: these feed no verdict and no rule.
 */

export type Bi = { en: string; is: string };

/** The columns `intensityOf` reads from player_external_load_daily. */
export const INTENSITY_COLS =
  "total_distance, total_player_load, player_load_per_minute, meterage_per_minute, session_duration_minutes, max_acceleration, max_deceleration";

export type IntensityKey = "plPerMin" | "mPerMin" | "maxAccel" | "maxDecel";
export type SessionIntensity = Record<IntensityKey, number | null>;
export const INTENSITY_KEYS: IntensityKey[] = ["plPerMin", "mPerMin", "maxAccel", "maxDecel"];
/** A session's intensity per player plus the squad median (post-training report + PDF). */
export type SessionIntensityBlock = { players: Array<{ playerId: string; name: string } & SessionIntensity>; median: SessionIntensity };

const pos = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};
const round = (n: number | null, d: number) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

export function intensityOf(r: Record<string, unknown>): SessionIntensity {
  const dist = pos(r.total_distance);
  const pl = pos(r.total_player_load);
  const mins = pos(r.session_duration_minutes);
  const plPerMin = pos(r.player_load_per_minute) ?? (pl != null && mins != null ? pl / mins : null);
  const mPerMin =
    pos(r.meterage_per_minute) ??
    (dist != null && mins != null ? dist / mins : null) ??
    (dist != null && pl != null && plPerMin != null ? (dist * plPerMin) / pl : null);
  const accel = pos(r.max_acceleration);
  const decel = pos(r.max_deceleration);
  return {
    plPerMin: round(plPerMin, 1),
    // A per-minute figure above 250 m/min is a broken row (a sprint test, a bad duration), not a session.
    mPerMin: mPerMin != null && mPerMin <= 250 ? round(mPerMin, 0) : null,
    maxAccel: accel != null && accel <= 15 ? round(accel, 2) : null,
    maxDecel: decel != null && decel <= 15 ? round(decel, 2) : null,
  };
}

export const hasIntensity = (s: SessionIntensity) => INTENSITY_KEYS.some((k) => s[k] != null);

export const INTENSITY_LABEL: Record<IntensityKey, Bi> = {
  plPerMin: { en: "Load / min", is: "Álag / mín" },
  mPerMin: { en: "Metres / min", is: "Metrar / mín" },
  maxAccel: { en: "Top accel", is: "Mesta hröðun" },
  maxDecel: { en: "Top decel", is: "Mesta hemlun" },
};

export const INTENSITY_UNIT: Record<IntensityKey, string> = { plPerMin: "", mPerMin: "m", maxAccel: "m/s²", maxDecel: "m/s²" };

/** The plain "what is this" line for a tooltip. */
export const INTENSITY_WHY: Record<IntensityKey, Bi> = {
  plPerMin: {
    en: "Catapult Player Load per minute: how hard the session was, minute for minute, whatever its length.",
    is: "Player Load á mínútu frá Catapult: hve krefjandi æfingin var, mínútu fyrir mínútu, óháð lengd.",
  },
  mPerMin: {
    en: "Distance per minute: how much he ran for each minute of the session.",
    is: "Vegalengd á mínútu: hve mikið hann hljóp á hverri mínútu æfingarinnar.",
  },
  maxAccel: {
    en: "The sharpest speed-up of the session, in metres per second per second.",
    is: "Snarpasta hraðaaukning æfingarinnar, í metrum á sekúndu á sekúndu.",
  },
  maxDecel: {
    en: "The sharpest braking of the session, in metres per second per second.",
    is: "Snarpasta hemlun æfingarinnar, í metrum á sekúndu á sekúndu.",
  },
};

const DIGITS: Record<IntensityKey, number> = { plPerMin: 1, mPerMin: 0, maxAccel: 2, maxDecel: 2 };

/** "10.4", "116", "4.56" — Icelandic with a decimal comma. No unit. */
export function fmtIntensity(k: IntensityKey, v: number | null | undefined, is = false): string {
  if (v == null) return "–";
  const s = v.toFixed(DIGITS[k]);
  return is ? s.replace(".", ",") : s;
}

/** Median of the non-null values, for "his usual" / "squad median". */
export function medianOf(xs: Array<number | null | undefined>): number | null {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
