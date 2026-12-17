/**
 * Strength and power, in total and per kg, one row per player (2026-12-17, the coach's question: two players have nearly
 * the same jump power per kg although one pulls far more newtons — does that matter?). Pure.
 *
 * Pull = peak force of the latest mid-thigh pull (N, N/kg). Jump = peak power of the latest CMJ (W, W/kg) and its height.
 * Only tests ≤ 12 months old. Each per-kg value is read against the team's median: above / middle / below.
 *
 * SHOWN ONLY: no session, goal or DSI rule reads this file. The margins that make a difference clear are MicroPulse's
 * choice: no study gives limits.
 */

import type { DsiCoverageInput } from "./deriveDsi";
import type { PowerRetests } from "./powerRetest";
import { DSI_MAX_TEST_AGE_DAYS, DSI_MIN_SQUAD } from "./dsiRule";
import { REL_BORDERLINE_NKG } from "./goalSuggestion";

/** Breiðablik, Dec 2026 (169 jump tests in 12 months): one player's W/kg moves by about 2 (SD) from test to test. */
export const POWER_NEAR_WKG = 2;
export const POWER_NEAR_NKG = REL_BORDERLINE_NKG;
/** Two players within this many W/kg count as "about the same" in the example line. */
export const POWER_SAME_WKG = 1;

export const POWER_EVIDENCE =
  "Strength is the base of power, and training the least developed of the two gives the most (Cormie 2011). Stronger athletes do better in jumping, sprinting and changes of direction (Suchomel 2016). " +
  `The team's middle as the line, and ${POWER_NEAR_WKG} W/kg / ${POWER_NEAR_NKG} N/kg from it as a clear difference, are MicroPulse's choice.`;

export type PowerLevel = "above" | "middle" | "below";
export type PowerRow = {
  playerId: string;
  name: string;
  bodyKg: number | null;
  pullN: number | null;
  pullNkg: number | null;
  jumpW: number | null;
  jumpWkg: number | null;
  jumpCm: number | null;
  pullDate: string | null;
  jumpDate: string | null;
  /** Per-kg value against the team's middle; null without a value or a team read. */
  strength: PowerLevel | null;
  power: PowerLevel | null;
  /** Each value against the player's own last test (powerRetest); null when the reader did not ask for it. */
  retest: PowerRetests | null;
};
export type PowerValueKey = "pullN" | "pullNkg" | "jumpW" | "jumpWkg" | "jumpCm" | "bodyKg";
/** The team's middle of each value; n = players with both a pull and a jump test. */
export type PowerTeam = { n: number } & Record<PowerValueKey, number | null>;
export type PowerTable = { team: PowerTeam | null; rows: PowerRow[]; untested: number; evidence: string };

const ageDays = (d: string, today: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;
const r1 = (x: number) => Math.round(x * 10) / 10;
const num = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const level = (v: number | null, mid: number | null, near: number): PowerLevel | null =>
  v == null || mid == null ? null : v >= r1(mid + near) ? "above" : v <= r1(mid - near) ? "below" : "middle";

export function buildPowerTable(
  team: Map<string, DsiCoverageInput>,
  roster: Array<{ id: string; full_name: string | null }>,
  todayIso: string,
): PowerTable {
  const fresh = (d: string | null | undefined): d is string => !!d && ageDays(d, todayIso) <= DSI_MAX_TEST_AGE_DAYS;
  const all = roster.map((p): PowerRow => {
    const v = team.get(p.id);
    const pull = v && fresh(v.imtpTestDate) ? v : null;
    const jump = v && fresh(v.cmjTestDate) ? v : null;
    const jumpW = num(jump?.cmjPeakPowerW) ? Math.round(jump.cmjPeakPowerW) : null;
    const jumpWkg = num(jump?.cmjRelPowerWkg) ? jump.cmjRelPowerWkg : null;
    const pullN = num(pull?.imtpPeakForceN) ? Math.round(pull.imtpPeakForceN) : null;
    const pullNkg = num(pull?.imtpRelNkg) ? pull.imtpRelNkg : null;
    return {
      playerId: p.id, name: (p.full_name ?? "").trim() || "—",
      // The weight VALD itself divided by: the newest of the two tests.
      bodyKg: (() => {
        const j = jumpW && jumpWkg ? { kg: jumpW / jumpWkg, d: v!.cmjTestDate! } : null;
        const i = pullN && pullNkg ? { kg: pullN / pullNkg, d: v!.imtpTestDate! } : null;
        const x = j && i ? (i.d > j.d ? i : j) : j ?? i;
        return x ? Math.round(x.kg) : null;
      })(),
      pullN, pullNkg, jumpW, jumpWkg,
      jumpCm: num(jump?.cmjJumpHeightCm) ? jump.cmjJumpHeightCm : null,
      pullDate: pullN ? v!.imtpTestDate! : null,
      jumpDate: jumpW ? v!.cmjTestDate! : null,
      strength: null, power: null, retest: v?.retests ?? null,
    };
  });
  const rows = all.filter((r) => r.pullN != null || r.jumpW != null);
  const both = rows.filter((r) => r.pullNkg != null && r.jumpWkg != null);
  const mid = (k: PowerValueKey) => median(rows.map((r) => r[k]).filter((x): x is number => x != null));
  const round = (x: number | null, f: (x: number) => number) => (x == null ? null : f(x));
  const t: PowerTeam | null = both.length < DSI_MIN_SQUAD ? null : {
    n: both.length,
    pullN: round(mid("pullN"), Math.round), pullNkg: round(mid("pullNkg"), r1),
    jumpW: round(mid("jumpW"), Math.round), jumpWkg: round(mid("jumpWkg"), r1),
    jumpCm: round(mid("jumpCm"), r1), bodyKg: round(mid("bodyKg"), Math.round),
  };
  for (const r of rows) {
    r.strength = level(r.pullNkg, t?.pullNkg ?? null, POWER_NEAR_NKG);
    r.power = level(r.jumpWkg, t?.jumpWkg ?? null, POWER_NEAR_WKG);
  }
  return { team: t, rows: sortPower(rows, "jumpWkg"), untested: all.length - rows.length, evidence: POWER_EVIDENCE };
}

/** Highest first; players without the value last, by name. */
export function sortPower(rows: readonly PowerRow[], key: PowerValueKey): PowerRow[] {
  return [...rows].sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1) || a.name.localeCompare(b.name, "is"));
}

/** Two players with about the same jump power per kg and the widest gap in pull newtons (the stronger first), or null.
 *  With `playerId`, one of the two is that player. */
export function powerPair(rows: readonly PowerRow[], playerId?: string): [PowerRow, PowerRow] | null {
  const ok = rows.filter((r) => r.jumpWkg != null && r.pullN != null && r.pullNkg != null && r.bodyKg != null);
  let best: [PowerRow, PowerRow] | null = null;
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const a = ok[i], b = ok[j];
    if (playerId && a.playerId !== playerId && b.playerId !== playerId) continue;
    if (r1(Math.abs(a.jumpWkg! - b.jumpWkg!)) > POWER_SAME_WKG || a.pullN === b.pullN) continue;
    const pair: [PowerRow, PowerRow] = a.pullN! > b.pullN! ? [a, b] : [b, a];
    if (!best || pair[0].pullN! - pair[1].pullN! > best[0].pullN! - best[1].pullN!) best = pair;
  }
  return best;
}
