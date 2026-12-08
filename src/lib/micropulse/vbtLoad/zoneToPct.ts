/**
 * The speed zone decides the load (2026-12-06, the coach's call: "the speed zone always decides"). When a lift carries
 * both a % of max and a bar-speed zone that do not agree, the % is replaced by the % the zone stands for in that lift,
 * read off a published load–velocity equation for the same lift. The zone stays the target; the % is only the
 * starting weight for a player without a device.
 *
 * Why the speed wins: a % of an old max may no longer be the % intended, and speed follows the day's readiness;
 * the same % gives different speeds in different lifts, so the % must come from the lift's own equation, and a
 * player's own load–speed line is better still (Weakley 2021). The suggested weight from bar speed
 * (loadFromSpeed.ts) uses the player's own line; this file only fixes the written %.
 *
 * Equations (velocity in m/s, load in % of 1RM), each used only inside the loads its study measured:
 *  - Trap-bar (hexagonal bar) deadlift: %1RM = −68.648 × MPV + 118.79 (R² 0.967; 25 resistance-trained men, free
 *    weight, mean propulsive velocity; 30–100% of max) — Gantois 2023. At heavy loads mean and mean propulsive
 *    velocity are close.
 *  - Back squat: %1RM = −12.87 × MV² − 46.31 × MV + 116.3 (R² 0.948; 80 national-level athletes, full squat on a
 *    Smith machine, mean velocity; 40–100% of max) — Sánchez-Medina 2017.
 *  - Front squat: the back-squat line above. No study has published a front-squat equation; in 11 trained men the front
 *    and back squat lost speed with load in the same way (no lift × load interaction, no slope difference; 30–90% of
 *    each lift's own max), and the authors conclude the same approach can be used for both — Spitz 2019 (abstract).
 *  - Bulgarian split squat: %1RM = −115.1 × MV + 127.6 (GymAware, free-weight barbell, fastest rep per load) — Liao 2023.
 * Safety-bar squat: deliberately none. No equation is published, and the back-squat line does not carry over: at the
 * same % of its own max the safety bar moved faster than a straight bar (mean propulsive velocity at 65% and 85%; 19
 * university athletes, Sports 2026;14(4):146), so the back-squat line would read it too light. Belt squat, goblet squat
 * and jumps have none either: the % is left as written and the zone still decides on the day.
 */
import type { SpeedZone } from "./loadFromSpeed";

type Equation = { pct: (v: number) => number; vMin: number; vMax: number; ref: string; lift: string };

const backSquatPct = (v: number) => -12.87 * v * v - 46.31 * v + 116.3;

export const ZONE_PCT_EQUATIONS: Record<string, Equation> = {
  ex_trap_bar_dl: { pct: (v) => -68.648 * v + 118.79, vMin: 0.29, vMax: 1.29, ref: "Gantois 2023", lift: "trap-bar deadlift" },
  ex_back_squat: { pct: backSquatPct, vMin: 0.32, vMax: 1.19, ref: "Sánchez-Medina 2017", lift: "back squat" },
  ex_front_squat: { pct: backSquatPct, vMin: 0.32, vMax: 1.19, ref: "Sánchez-Medina 2017's back-squat line (Spitz 2019: the front squat's is the same)", lift: "front squat" },
  ex_bulgarian_ss: { pct: (v) => -115.1 * v + 127.6, vMin: 0.2, vMax: 0.85, ref: "Liao 2023", lift: "Bulgarian split squat" },
};

export const ZONE_PCT_EVIDENCE =
  "The speed zone decides the load (the coach's rule, 2026-12-06). A % of an old max may no longer be the % meant, speed follows the day, and the same % moves at different speeds in different lifts, so the % comes from the lift's own load–velocity equation and the player's own line is better still (Weakley 2021). Trap-bar deadlift: %1RM = −68.648 × mean propulsive velocity + 118.79 (Gantois 2023, 25 trained men). Back squat: %1RM = −12.87 × MV² − 46.31 × MV + 116.3 (Sánchez-Medina 2017, 80 athletes, Smith machine). Front squat: the back-squat line, since front and back squat lose speed with load the same way (Spitz 2019). Bulgarian split squat: %1RM = −115.1 × MV + 127.6 (Liao 2023). Rounded to 5%. The safety-bar squat has no line (it moves faster than a straight bar at the same % of max), so it keeps its %.";

const round5 = (x: number) => Math.round(x / 5) * 5;

/** The % of max a zone stands for in this lift (rounded to 5%), or null (no equation, or the zone is outside the
 *  loads the study measured). An open zone ("0.80 m/s or faster") gives only an upper end. */
export function pctForZone(exerciseId: string, zone: SpeedZone): { lo: number | null; hi: number; ref: string } | null {
  const eq = ZONE_PCT_EQUATIONS[exerciseId];
  if (!eq) return null;
  const inRange = (v: number) => v >= eq.vMin && v <= eq.vMax;
  if (!inRange(zone.min) || (zone.max != null && !inRange(zone.max))) return null;
  const hi = round5(eq.pct(zone.min));
  const lo = zone.max != null ? round5(eq.pct(zone.max)) : null;
  return { lo, hi: Math.min(100, hi), ref: eq.ref };
}

const PCT_RE = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*%(?:\s*(?:1RM|of max))?/;
const num = (s: string) => Number(s.replace(",", "."));
const zoneText = (z: SpeedZone) => {
  const f = (n: number) => (Math.round(n * 100) % 10 === 0 ? n.toFixed(1) : n.toFixed(2));
  return z.max == null ? `≥ ${f(z.min)} m/s` : `${f(z.min)}–${f(z.max)} m/s`;
};

export type ZoneLoadChange = { intensity: string; from: string; to: string; ref: string };

/**
 * When the written % does not fit the zone in this lift: the intensity with the % replaced by the zone's % (and the
 * zone written in when the line does not say it yet). null when there is no %, no equation, or they already agree.
 */
export function zoneDecidesIntensity(exerciseId: string, intensity: string | null | undefined, zone: SpeedZone | null | undefined): ZoneLoadChange | null {
  if (!zone || !intensity) return null;
  const m = intensity.match(PCT_RE);
  if (!m) return null;
  const z = pctForZone(exerciseId, zone);
  if (!z) return null;
  const a = num(m[1]);
  const b = m[2] != null ? num(m[2]) : a;
  const fits = b <= z.hi && (z.lo == null || a >= z.lo);
  if (fits) return null;
  const to = z.lo == null ? `≤ ${z.hi}% 1RM` : z.lo === z.hi ? `≈ ${z.hi}% 1RM` : `≈ ${z.lo}–${z.hi}% 1RM`;
  const says = /m\/s/.test(intensity);
  const replacement = says ? to : `${zoneText(zone)} (${to})`;
  return { intensity: intensity.replace(PCT_RE, replacement), from: m[0].trim(), to, ref: z.ref };
}

// ─── The written % → a speed zone (2026-12-08, the coach's call) ─────────────────────────────────────────────────

/** A written "% 1RM" / "% of max" (never a "% velocity loss" or "% MVC"). */
const WRITTEN_PCT_RE = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*%\s*(?:1\s*RM|of max)/i;
/** A single written % is read as that % ± this much (the equations are rounded to 5% everywhere else). */
export const PCT_HALF_BAND = 2.5;

/** The bar speed a % of max stands for in this lift: the lift's own equation read backwards, only inside the loads
 *  its study measured. null when there is no equation or the % is outside them. */
export function speedForPct(exerciseId: string, pct: number): number | null {
  const eq = ZONE_PCT_EQUATIONS[exerciseId];
  if (!eq || !Number.isFinite(pct)) return null;
  // The % falls as the speed rises, so it is highest at vMin and lowest at vMax.
  if (pct > eq.pct(eq.vMin) || pct < eq.pct(eq.vMax)) return null;
  let lo = eq.vMin, hi = eq.vMax;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (eq.pct(mid) > pct) lo = mid; else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 1000) / 1000;
}

export type PctZone = { zone: SpeedZone; pctText: string; ref: string };

/**
 * The speed zone a written % of max stands for on a day with no bar-speed zone of its own ("80% 1RM" → the speed 80%
 * moves at in this lift). A range is read as written; a single % as that % ± 2.5. Ends outside the loads the study
 * measured are held at its last measured load; a % wholly outside gives null (no number rather than a guess).
 */
export function zoneForWrittenPct(exerciseId: string, intensity: string | null | undefined): PctZone | null {
  const eq = ZONE_PCT_EQUATIONS[exerciseId];
  if (!eq || !intensity) return null;
  const m = intensity.match(WRITTEN_PCT_RE);
  if (!m) return null;
  const a = num(m[1]);
  const b = m[2] != null ? num(m[2]) : a;
  if (!(a > 0) || !(b >= a) || b > 100) return null;
  const top = eq.pct(eq.vMin), bottom = eq.pct(eq.vMax);
  if (a > top || b < bottom) return null;
  const single = m[2] == null;
  const lowPct = Math.max(bottom, single ? a - PCT_HALF_BAND : a);
  const highPct = Math.min(top, single ? a + PCT_HALF_BAND : b);
  const min = speedForPct(exerciseId, highPct);
  const max = speedForPct(exerciseId, lowPct);
  if (min == null || max == null || !(max > min)) return null;
  const r = (v: number) => Math.round(v * 100) / 100;
  if (!(r(max) > r(min))) return null;
  return { zone: { min: r(min), max: r(max) }, pctText: single ? `${m[1]}%` : `${m[1]}–${m[2]}%`, ref: eq.ref };
}
