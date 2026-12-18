import "server-only";

/**
 * The shared drill library (roadmap 2027 item 10), server read. The one place that reads drills across clubs: only
 * clubs whose `drill_share_consent.sharing` is true, through the same drill read each club sees itself
 * (loadDrillIntensity), and only the anonymous form + dose leaves this file (buildDrillPool → poolEntry). Team ids are
 * used to load and to mark "yours", never returned.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDrillIntensity } from "@/lib/micropulse/drillIntensity/loader";
import { buildDrillPool, type PoolRead, type PoolSource } from "./index";

const TTL_MS = 30 * 60 * 1000;
const memo = new Map<string, { at: number; p: Promise<PoolSource> }>();

/** One sharing club's drills, kept 30 minutes (the pool changes only when a club runs drills). */
function sourceOf(sb: SupabaseClient, teamId: string): Promise<PoolSource> {
  const hit = memo.get(teamId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.p;
  const p = loadDrillIntensity(sb, teamId).then((d) => ({ teamId, drills: d.drills }));
  p.catch(() => memo.delete(teamId));
  memo.set(teamId, { at: Date.now(), p });
  return p;
}

export async function sharingTeamIds(sb: SupabaseClient): Promise<string[]> {
  const { data, error } = await sb.from("drill_share_consent").select("team_id").eq("sharing", true).order("team_id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{ team_id: string }>).map((r) => r.team_id);
}

export async function loadDrillPool(sb: SupabaseClient, viewerTeamId: string): Promise<PoolRead> {
  const ids = await sharingTeamIds(sb);
  const viewerShares = ids.includes(viewerTeamId);
  // A club that does not share never triggers a read of the others' drills.
  // One club's failed read leaves that club out (never closes the pool for the rest, never reaches the reader).
  const sources = viewerShares
    ? (await Promise.allSettled(ids.map((id) => sourceOf(sb, id)))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
    : [];
  return buildDrillPool({ viewerTeamId, viewerShares, sources });
}
