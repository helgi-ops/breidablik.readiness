/**
 * Quadrant zones — the median split behind the Quadrant page, its verdict banner and its PDF (one reading).
 * X = external load (avg distance / day), Y = internal cost (avg sRPE / day); the lines sit at the squad's median on
 * each axis (robust for small squads). On or above a median counts as "high". Vanrenterghem 2017; the quadrant
 * monitoring idea is Buchheit 2025. Pure; client- and server-safe.
 */
export type QuadrantZone = "risk" | "decoupled" | "peak" | "low";
export type ZonePoint = { playerId: string; externalLoad: number; internalCost: number };

export const ZONE_ORDER: QuadrantZone[] = ["risk", "decoupled", "peak", "low"];

export function medianOf(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

export function quadrantZones(points: ZonePoint[]): {
  xMed: number; yMed: number; zoneOf: Map<string, QuadrantZone>; counts: Record<QuadrantZone, number>;
} {
  const xMed = medianOf(points.map((p) => p.externalLoad));
  const yMed = medianOf(points.map((p) => p.internalCost));
  const zoneOf = new Map<string, QuadrantZone>();
  const counts: Record<QuadrantZone, number> = { risk: 0, decoupled: 0, peak: 0, low: 0 };
  for (const p of points) {
    const hiX = p.externalLoad >= xMed, hiY = p.internalCost >= yMed;
    const z: QuadrantZone = hiX && hiY ? "risk" : !hiX && hiY ? "decoupled" : hiX ? "peak" : "low";
    zoneOf.set(p.playerId, z);
    counts[z]++;
  }
  return { xMed, yMed, zoneOf, counts };
}
