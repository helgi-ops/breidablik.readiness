/**
 * Load-monitor prehab flags — a RISK FLAG, not a quality deficit. The load monitor
 * flags a prehab PRIORITY (keep robustness / prehab up), it does not add a specific
 * corrective. Two signals: a prior-injury flag (the strongest modifiable re-injury
 * risk factor) and a load-spike flag (the one load-spike engine, lib/micropulse/spike). Descriptive / advisory — never the
 * readiness colour; used for load-management, not injury prediction. Server-only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadTeamSpikes } from "@/lib/micropulse/spike/loader";
import type { PrehabFlag } from "./reconcile";

export async function loadPrehabFlags(sb: SupabaseClient, playerId: string): Promise<PrehabFlag[]> {
  const flags: PrehabFlag[] = [];
  const today = new Date().toISOString().slice(0, 10);

  // Prior injury — the strongest modifiable re-injury risk factor.
  try {
    const { data } = await sb
      .from("player_injuries")
      .select("injury_type, body_part, injury_date, status")
      .eq("player_id", playerId)
      .neq("status", "cleared")
      .order("injury_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    const r = data as { injury_type?: string | null; body_part?: string | null; injury_date?: string | null } | null;
    if (r) {
      const what = r.injury_type || r.body_part || "injury";
      flags.push({
        key: "prior_injury",
        label: { en: "Prior injury — keep prehab up", is: "Fyrri meiðsli — haltu prehab uppi" },
        detail: { en: `${what}${r.injury_date ? ` · since ${r.injury_date}` : ""}`, is: `${what}${r.injury_date ? ` · síðan ${r.injury_date}` : ""}` },
        severity: "priority",
        source: "load",
        evidence: "A previous strain is among the strongest risk factors for another one (Green & Pizzari 2017; hamstring / calf reviews).",
      });
    }
  } catch { /* no injuries table row — skip */ }

  // Load spike — the one engine: this week ≥ 1.5× his usual AND beyond his own week-to-week swing. Reads all
  // sources deduped per date (a manual correction wins — the old read summed nothing but kept whichever row came).
  try {
    const { data: pl } = await sb.from("players").select("team_id").eq("id", playerId).maybeSingle();
    const teamId = (pl as { team_id?: string | null } | null)?.team_id ?? null;
    if (teamId) {
      const r = await loadTeamSpikes(sb, teamId, today, { playerIds: [playerId] });
      const sp = r.players[0]?.spike;
      if (sp && sp.band === "spike") {
        flags.push({
          key: "load_spike",
          label: { en: "Load spike — prehab priority", is: "Álagstoppur — prehab forgangur" },
          detail: { en: sp.headline.en, is: sp.headline.is },
          severity: sp.confidence === "low" || sp.returnFromBreak ? "watch" : "priority",
          source: "load",
          evidence: "A load spike = a bigger jump than his recent weeks built up to AND beyond his own usual swing (Gabbett 2016; Williams 2017; Impellizzeri 2020) — a robustness/prehab priority, never an injury prediction.",
        });
      }
    }
  } catch { /* no load rows — skip */ }

  return flags;
}
