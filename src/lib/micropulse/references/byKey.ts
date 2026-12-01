/**
 * Look a reference up by its registry key ("riboli2020"), for data that stores keys (drill_library.evidence_keys).
 * Same registries as ALL_REFS in ruleRefs.ts; drillCatalogue.test.ts checks every key is found.
 */
import { SPEED_REFS } from "@/lib/micropulse/speedMethods";
import { ACCEL_REFS } from "@/lib/micropulse/goalPlan/acceleration";
import { BRAKING_REFS } from "@/lib/micropulse/goalPlan/braking";
import { GYM_REFS } from "@/lib/micropulse/goalPlan/gymGoals";
import { JUMP_REFS } from "@/lib/micropulse/goalPlan/jump";
import { RX_REFS } from "@/lib/micropulse/goalPlan/liftRx";
import type { GoalRef } from "@/lib/micropulse/goalPlan/types";
import { APP_REFS } from "./appRefs";
import { RULE_REFS } from "./ruleRefs";

export const REGISTRIES: Array<Record<string, GoalRef>> = [RULE_REFS, APP_REFS, SPEED_REFS, ACCEL_REFS, BRAKING_REFS, JUMP_REFS, GYM_REFS, RX_REFS];

const BY_KEY: Map<string, GoalRef> = (() => {
  const m = new Map<string, GoalRef>();
  for (const reg of REGISTRIES) for (const r of Object.values(reg)) if (!m.has(r.key)) m.set(r.key, r);
  return m;
})();

export function findRefByKey(key: string): GoalRef | null {
  return BY_KEY.get(key) ?? null;
}

/** The references for a list of keys, in order; unknown keys are dropped. */
export function refsForKeys(keys: readonly string[] | null | undefined): GoalRef[] {
  const out: GoalRef[] = [];
  for (const k of keys ?? []) {
    const r = BY_KEY.get(k);
    if (r) out.push(r);
  }
  return out;
}
