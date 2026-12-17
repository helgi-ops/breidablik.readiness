/**
 * Raw force-plate rows of ONE player → dated tests (jump = mean of the valid jumps; pull = failed pulls out, then the
 * mean). Pure. Shared by My profile / Retests (loader.ts) and the coach's DSI read (loadDsiForTeam), so "better than the
 * last test" can never be worked out from different numbers on two pages.
 */
import { batteryMetricMean, BATTERY_CODES, imtpAcceptedTrialRows, isPlausibleNkg } from "@/lib/integrations/vald/battery";
import { imtpShortFromRows } from "@/lib/micropulse/strengthProgramming/imtpShortTime";
import { aggregateTrialsByTest, type TrialMetricRow } from "@/lib/micropulse/vald/trialAggregate";
import type { CmjTest, ImtpTest } from "./adapters";

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

export type ImtpRow = { raw_test_id: string; test_timestamp: string; trial_number: number | null; metric_code: string; limb: string; value: number | null };

export function cmjTestsFromRows(rows: ReadonlyArray<Record<string, unknown>>): CmjTest[] {
  const trials: TrialMetricRow[] = rows.filter((r) => r.is_valid !== false && (r.test_type == null || /cmj/i.test(String(r.test_type)))).map((r) => ({
    rawTestId: (r.raw_test_id as string) ?? null,
    testTimestamp: (r.test_timestamp as string) ?? "",
    metrics: { jumpHeightCm: num(r.jump_height_cm), rsiMod: num(r.rsi_mod), relPeakPowerWkg: num(r.relative_peak_power_w_kg), peakPowerW: num(r.peak_power_w) },
  }));
  return aggregateTrialsByTest(trials, ["jumpHeightCm", "rsiMod", "relPeakPowerWkg", "peakPowerW"])
    .filter((a) => a.testTimestamp)
    .map((a) => ({ date: a.testTimestamp.slice(0, 10), jumpHeightCm: a.metrics.jumpHeightCm, rsiMod: a.metrics.rsiMod, relPeakPowerWkg: a.metrics.relPeakPowerWkg, peakPowerW: a.metrics.peakPowerW }));
}

export function imtpTestsFromRows(rows: readonly ImtpRow[]): ImtpTest[] {
  const byTest = new Map<string, ImtpRow[]>();
  for (const r of rows) (byTest.get(r.raw_test_id) ?? byTest.set(r.raw_test_id, []).get(r.raw_test_id)!).push(r);
  return [...byTest.values()].map((rowsIn) => {
    const accepted = imtpAcceptedTrialRows(rowsIn);
    const rel = batteryMetricMean(accepted, BATTERY_CODES.imtpRelForcePeak, "Trial") ?? batteryMetricMean(accepted, BATTERY_CODES.imtpRelForcePeak, "Both");
    const peak = batteryMetricMean(accepted, BATTERY_CODES.imtpPeakForce, "Trial") ?? batteryMetricMean(accepted, BATTERY_CODES.imtpPeakForce, "Both");
    return { date: (rowsIn[0]?.test_timestamp ?? "").slice(0, 10), relPeakForceNkg: isPlausibleNkg(rel) ? Number(rel.toFixed(1)) : null, peakForceN: peak, short: imtpShortFromRows(accepted) };
  }).filter((x) => x.date);
}
