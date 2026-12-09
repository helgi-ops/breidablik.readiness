import "server-only";

/**
 * Team read of the load-spike engine for the Today coach-signal chip. Hands over only "spike" / "rising" players,
 * and — when the squad is back after a break — only those beyond the squad line (the line itself rides along).
 * READ-ONLY / ADVISORY — never the readiness colour. Service-role read (tokenless → cron-safe).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LoadSpikeTeamRead } from "@/lib/micropulse/coachSignals";
import { loadTeamSpikes } from "./loader";

export async function loadTeamLoadSpikeSignal(sb: SupabaseClient, teamId: string, todayIso: string): Promise<LoadSpikeTeamRead> {
  const r = await loadTeamSpikes(sb, teamId, todayIso);
  const listed = new Set(r.summary.listed);
  return {
    squadReturn: r.summary.squadReturn,
    headline: r.summary.headline,
    players: r.players
      .filter((p) => listed.has(p.playerId) && (p.spike.band === "spike" || p.spike.band === "rising"))
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        band: p.spike.band as "spike" | "rising",
        headline: p.spike.headline,
        counterfactual: p.spike.counterfactual,
        confidence: p.spike.confidence,
        estimatedShare: p.spike.estimatedShare,
      })),
  };
}
