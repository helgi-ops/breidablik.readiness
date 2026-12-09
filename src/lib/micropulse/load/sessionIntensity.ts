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

import { imaCodTotal } from "@/lib/micropulse/catapultCapability";
import { EXPLOSIVE_DAY_COLS, explosiveFromRow } from "@/lib/micropulse/explosiveEfforts/acwr";

export type Bi = { en: string; is: string };

/** The columns `intensityOf` reads from player_external_load_daily. */
export const INTENSITY_COLS =
  "total_distance, total_player_load, player_load_per_minute, meterage_per_minute, session_duration_minutes, max_acceleration, max_deceleration";

export type IntensityKey = "plPerMin" | "mPerMin" | "maxAccel" | "maxDecel";
export type SessionIntensity = Record<IntensityKey, number | null>;
export const INTENSITY_KEYS: IntensityKey[] = ["plPerMin", "mPerMin", "maxAccel", "maxDecel"];
/** A session's intensity per player plus the squad median (post-training report + PDF). `pm` = the main
 *  variables per minute (2026-12-09), optional so older callers keep working. */
export type SessionIntensityBlock = {
  players: Array<{ playerId: string; name: string } & SessionIntensity & { pm?: PerMinute }>;
  median: SessionIntensity & { pm?: PerMinute };
};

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

// ── The main variables per minute (2026-12-09) ──────────────────────────────────────────────────────────────────
//
// The minutes come from what Catapult already sent, so every synced day works without a re-sync:
//   distance ÷ Catapult's metres per minute → else Player Load ÷ Catapult's load per minute → else the minutes on
//   the pitch (hand-entered / uploaded days). Outside 10–300 min = no reading (a broken row, not a session).
// Each variable is then its session total ÷ those minutes, except explosive efforts, where Catapult's own
// B2-B3 per minute is used when sent (it is the number on the OpenField chart).
// Shown, never judged.

export type PerMinKey = "minutes" | "hsr" | "sprint" | "accel" | "decel" | "cod" | "expl";
export type PerMinute = Record<PerMinKey, number | null>;
export const PER_MIN_KEYS: PerMinKey[] = ["minutes", "hsr", "sprint", "accel", "decel", "cod", "expl"];

/** The session's length in minutes, read from Catapult's own per-minute figures (see above). */
export function sessionMinutes(r: Record<string, unknown>): number | null {
  const dist = pos(r.total_distance), mpm = pos(r.meterage_per_minute);
  const pl = pos(r.total_player_load), plpm = pos(r.player_load_per_minute);
  const m = (dist != null && mpm != null ? dist / mpm : null) ?? (pl != null && plpm != null ? pl / plpm : null) ?? pos(r.session_duration_minutes);
  return m != null && m >= 10 && m <= 300 ? m : null;
}

/** Session totals the caller already reads (same definitions as the drill table: HSR = speed bands 5 + 6). */
export type PerMinTotals = { hsr?: number | null; sprint?: number | null; accel?: number | null; decel?: number | null; cod?: number | null; expl?: number | null; explPerMin?: number | null };

export function perMinuteOf(r: Record<string, unknown>, t: PerMinTotals): PerMinute {
  const mins = sessionMinutes(r);
  const per = (v: number | null | undefined, d: number) => (v == null || mins == null || v < 0 ? null : round(v / mins, d));
  const catExpl = t.explPerMin != null && t.explPerMin > 0 ? round(t.explPerMin, 2) : null;
  return {
    minutes: round(mins, 0),
    hsr: per(t.hsr, 1),
    sprint: per(t.sprint, 1),
    accel: per(t.accel, 2),
    decel: per(t.decel, 2),
    cod: per(t.cod, 2),
    expl: catExpl ?? per(t.expl, 2),
  };
}

export const PER_MIN_LABEL: Record<PerMinKey, Bi> = {
  minutes: { en: "Minutes", is: "Mínútur" },
  hsr: { en: "High-speed m / min", is: "Háhraði m / mín" },
  sprint: { en: "Sprint m / min", is: "Sprettir m / mín" },
  accel: { en: "Accels / min", is: "Hraðaaukn. / mín" },
  decel: { en: "Braking / min", is: "Hemlanir / mín" },
  cod: { en: "Turns / min", is: "Stefnubr. / mín" },
  expl: { en: "Explosive / min", is: "Sprengiátök / mín" },
};

export const PER_MIN_WHY: Record<PerMinKey, Bi> = {
  minutes: { en: "How long the session was for him (from Catapult's own per-minute figures).", is: "Hve löng æfingin var hjá honum (úr eigin á-mínútu-tölum Catapult)." },
  hsr: { en: "High-speed running (speed bands 5 + 6) per minute of the session.", is: "Háhraðahlaup (hraðabönd 5 + 6) á hverja mínútu æfingarinnar." },
  sprint: { en: "Sprint distance (speed band 6) per minute of the session.", is: "Sprettvegalengd (hraðaband 6) á hverja mínútu æfingarinnar." },
  accel: { en: "Hard accelerations (inertial count) per minute.", is: "Snarpar hraðaaukningar (hreyfiskynjari) á mínútu." },
  decel: { en: "Hard braking (inertial count) per minute.", is: "Snarpar hemlanir (hreyfiskynjari) á mínútu." },
  cod: { en: "Changes of direction, left + right (inertial count) per minute.", is: "Stefnubreytingar, vinstri + hægri (hreyfiskynjari) á mínútu." },
  expl: { en: "Explosive efforts B2-3 per minute — the number on OpenField's chart.", is: "Sprengiátök B2-3 á mínútu — talan á grafinu í OpenField." },
};

const PM_DIGITS: Record<PerMinKey, number> = { minutes: 0, hsr: 1, sprint: 1, accel: 2, decel: 2, cod: 2, expl: 2 };

export function fmtPerMin(k: PerMinKey, v: number | null | undefined, is = false): string {
  if (v == null) return "–";
  const s = v.toFixed(PM_DIGITS[k]);
  return is ? s.replace(".", ",") : s;
}

/** The columns `perMinuteFromRow` reads from player_external_load_daily (on top of INTENSITY_COLS). */
export const PER_MIN_COLS =
  "velocity_band5_total_distance, velocity_band6_total_distance, ima_accel, ima_decel, ima_cod_left_high, ima_cod_left_medium, ima_cod_left_low, ima_cod_right_high, ima_cod_right_medium, ima_cod_right_low, explosive_efforts_b2_b3_per_min, " + EXPLOSIVE_DAY_COLS;

const val = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

/** The main variables per minute straight from one day's row (needs INTENSITY_COLS + PER_MIN_COLS). The one reading
 *  the post-training report, the Today drawer and the Quadrant squad table share. HSR = speed bands 5 + 6, sprint =
 *  band 6, accels / braking / turns = inertial counts, explosive = B2-3 (Catapult's own rate when sent). */
export function perMinuteFromRow(r: Record<string, unknown>): PerMinute {
  const b5 = val(r.velocity_band5_total_distance), b6 = val(r.velocity_band6_total_distance);
  return perMinuteOf(r, {
    hsr: b5 == null && b6 == null ? null : (b5 ?? 0) + (b6 ?? 0),
    sprint: b6,
    accel: val(r.ima_accel),
    decel: val(r.ima_decel),
    cod: imaCodTotal(r),
    expl: explosiveFromRow(r)?.value ?? null,
    explPerMin: val(r.explosive_efforts_b2_b3_per_min),
  });
}

/** One session's intensity block (per player + squad median) from that day's rows — the post-training page, its
 *  PDF and the dashboard's post-training PDF all build it here. One row per player (the first with a reading),
 *  highest load per minute first. Rows need INTENSITY_COLS + PER_MIN_COLS. */
export function buildSessionIntensityBlock(rows: Array<Record<string, unknown>>, nameOf: (playerId: string) => string): SessionIntensityBlock | null {
  const seen = new Set<string>();
  const players: SessionIntensityBlock["players"] = [];
  for (const r of rows) {
    const id = String(r.player_id);
    if (seen.has(id)) continue;
    const si = intensityOf(r);
    if (!hasIntensity(si)) continue;
    seen.add(id);
    players.push({ playerId: id, name: nameOf(id), ...si, pm: perMinuteFromRow(r) });
  }
  if (!players.length) return null;
  players.sort((a, b) => (b.plPerMin ?? -1) - (a.plPerMin ?? -1) || a.name.localeCompare(b.name));
  return {
    players,
    median: {
      ...(Object.fromEntries(INTENSITY_KEYS.map((k) => [k, medianOf(players.map((p) => p[k]))])) as SessionIntensity),
      pm: Object.fromEntries(PER_MIN_KEYS.map((k) => [k, medianOf(players.map((p) => p.pm?.[k] ?? null))])) as PerMinute,
    },
  };
}

export type LatestVsUsual = {
  latest: { date: string } & SessionIntensity & { pm: PerMinute };
  usual: (SessionIntensity & { pm: PerMinute }) | null;
  usualSessions: number;
};

/** A player's latest session (rows newest first or any order) beside his usual = the median of his sessions in the
 *  `usualDays` before it. Previous-club rows are not his usual here. The Today drawer and the readiness PDF read it
 *  here. Rows need date + INTENSITY_COLS + PER_MIN_COLS (+ is_previous_club). Null without a reading. */
export function latestVsUsual(rows: Array<Record<string, unknown>>, usualDays = 28): LatestVsUsual | null {
  const days = rows
    .filter((r) => r.is_previous_club !== true)
    .map((r) => ({ date: String(r.date ?? "").slice(0, 10), si: intensityOf(r), pm: perMinuteFromRow(r) }))
    .filter((d) => d.date && hasIntensity(d.si))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!days.length) return null;
  const latest = days[0];
  const from = new Date(`${latest.date}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - usualDays);
  const fromIso = from.toISOString().slice(0, 10);
  const before = days.filter((d) => d.date < latest.date && d.date >= fromIso);
  const usual = before.length
    ? {
        ...(Object.fromEntries(INTENSITY_KEYS.map((k) => [k, medianOf(before.map((d) => d.si[k]))])) as SessionIntensity),
        pm: Object.fromEntries(PER_MIN_KEYS.map((k) => [k, medianOf(before.map((d) => d.pm[k]))])) as PerMinute,
      }
    : null;
  return { latest: { date: latest.date, ...latest.si, pm: latest.pm }, usual, usualSessions: before.length };
}
