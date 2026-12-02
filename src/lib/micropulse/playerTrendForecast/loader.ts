import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computePlayerTrend,
  type DailyZ,
  type TrendForecastPayload,
} from "./index";

/**
 * Pull the last 14 days of the readiness z (`athlete_decision_history.input_signals.readinessZ`)
 * for a player and compute the trend forecast.
 * Returns the payload regardless of confidence — the UI decides whether
 * to render it.
 */
export async function loadPlayerTrend(
  sb: SupabaseClient,
  args: { playerId: string; todayIso: string },
): Promise<TrendForecastPayload> {
  const startIso = (() => {
    const d = new Date(`${args.todayIso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 13);
    return d.toISOString().slice(0, 10);
  })();

  const { data, error } = await sb
    .from("athlete_decision_history")
    // There is no z_today column: the readiness z is stored in input_signals.readinessZ.
    .select("decision_date, z_today:input_signals->readinessZ")
    .eq("player_id", args.playerId)
    .gte("decision_date", startIso)
    .lte("decision_date", args.todayIso)
    .order("decision_date", { ascending: true });

  if (error) {
    return {
      daysObserved: 0,
      slopePerDay: null,
      r2: null,
      direction: "stable",
      confidence: "low",
      projectedZ3d: null,
      projectedSten3d: null,
      todayZ: null,
      todaySten: null,
    };
  }

  // A day without a z (no check-in) is skipped, never counted as 0.
  const rows: DailyZ[] = ((data ?? []) as Array<{ decision_date: string; z_today: unknown }>)
    .filter((r) => typeof r.z_today === "number" && Number.isFinite(r.z_today))
    .map((r) => ({ date: r.decision_date, z: r.z_today as number }));

  return computePlayerTrend(rows);
}
