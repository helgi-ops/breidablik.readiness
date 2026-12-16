/**
 * Hard movements (IMA): accelerations + braking + changes of direction of medium and high intensity, from Catapult's
 * inertial sensor (2026-12-16, the coach: "hækka vægi IMA"). The low band is left out: it is most of the count and
 * lifted every drill, warm-ups too, towards a match. Each movement counts one.
 *
 * Catapult's zeros are stored as null, so a band without a value is 0 when the total says so. A total without any of
 * its bands means the split was not sent: then there is no reading, never 0. Pure.
 */
export type HardIma = { accel: number; decel: number; cod: number };

export type ImaBands = {
  ima_accel?: number | string | null; ima_decel?: number | string | null; ima_cod_total?: number | string | null;
  ima_accel_low?: number | string | null; ima_accel_med?: number | string | null; ima_accel_high?: number | string | null;
  ima_decel_low?: number | string | null; ima_decel_med?: number | string | null; ima_decel_high?: number | string | null;
  ima_cod_low?: number | string | null; ima_cod_med?: number | string | null;
  /** Changes of direction, high band (left + right). */
  high_ima?: number | string | null;
};

/** The columns of player_external_load_daily a whole day is read from. */
export const DAY_IMA_COLS = "ima_band1_accel_count, ima_band2_accel_count, ima_band3_accel_count, ima_band1_decel_count, ima_band2_decel_count, ima_band3_decel_count, ima_cod_left_low, ima_cod_left_medium, ima_cod_left_high, ima_cod_right_low, ima_cod_right_medium, ima_cod_right_high";

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

export function hardIma(r: ImaBands): HardIma | null {
  const totals = [num(r.ima_accel), num(r.ima_decel), num(r.ima_cod_total)];
  if (totals.every((t) => t == null)) return null;
  const bands = [
    [num(r.ima_accel_low), num(r.ima_accel_med), num(r.ima_accel_high)],
    [num(r.ima_decel_low), num(r.ima_decel_med), num(r.ima_decel_high)],
    [num(r.ima_cod_low), num(r.ima_cod_med), num(r.high_ima)],
  ];
  if (bands.some((b, i) => (totals[i] ?? 0) > 0 && b.every((x) => !x))) return null;
  const [accel, decel, cod] = bands.map((b) => (b[1] ?? 0) + (b[2] ?? 0));
  return { accel, decel, cod };
}

/** The day's hard movements (a match) from its whole-day row; null when the split was not sent. */
export function dayHardIma(r: Record<string, unknown>): number | null {
  const b = (k: string) => num(r[k]);
  const sides = (k: string) => { const l = b(`ima_cod_left_${k}`), x = b(`ima_cod_right_${k}`); return l == null && x == null ? null : (l ?? 0) + (x ?? 0); };
  const a = [1, 2, 3].map((n) => b(`ima_band${n}_accel_count`)), d = [1, 2, 3].map((n) => b(`ima_band${n}_decel_count`));
  const c = [sides("low"), sides("medium"), sides("high")];
  if ([a, d, c].some((x) => x.every((v) => v == null))) return null;
  const sum = [a, d, c].reduce((s, x) => s + (x[1] ?? 0) + (x[2] ?? 0), 0);
  // A match with no hard movement at all is a missing split, not a match standing still.
  return sum > 0 ? sum : null;
}
