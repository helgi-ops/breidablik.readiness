import { describe, expect, it } from "vitest";
import { DECISION_LOAD_SELECT, toMechanicalLoadSourceRows, toMetabolicLoadSourceRows } from "@/lib/micropulse/playerDecision";
import { normalizeCatapultDailyLoadRow } from "@/lib/micropulse/externalLoad";

/**
 * DECISION_LOAD_SELECT replaced `select("*")` in the readiness decision (player and coach). A column one of the
 * readers below uses but the list leaves out would silently read as null, so every read key must be selected.
 */
const selected = new Set(DECISION_LOAD_SELECT.split(",").map((p) => (p.includes(":") ? p.split(":")[0] : p)));

function keysRead(read: (row: Record<string, unknown>) => unknown): string[] {
  const keys = new Set<string>();
  const row = new Proxy({} as Record<string, unknown>, {
    // null everywhere, so every `a ?? b` fallback is tried; ids and date must look real to get past the guards.
    get: (_t, k) => { const key = String(k); keys.add(key); return key === "player_id" || key === "date" ? "2026-12-12" : null; },
  });
  read(row);
  return [...keys];
}
/** camelCase keys are the already-normalised spelling; the whole blob is only read by callers selecting `*`. */
const isColumn = (k: string) => k === k.toLowerCase() && k !== "raw_payload_json";

describe("DECISION_LOAD_SELECT", () => {
  it("has every column the decision reads", () => {
    const read = [
      ...keysRead((r) => normalizeCatapultDailyLoadRow(r as never)),
      ...keysRead((r) => toMechanicalLoadSourceRows([r])),
      ...keysRead((r) => toMetabolicLoadSourceRows([r])),
    ].filter(isColumn);
    expect(read.length).toBeGreaterThan(25);
    expect(read.filter((k) => !selected.has(k))).toEqual([]);
  });

  it("never selects the raw payload whole", () => {
    expect(selected.has("*")).toBe(false);
    expect(selected.has("raw_payload_json")).toBe(false);
  });
});
