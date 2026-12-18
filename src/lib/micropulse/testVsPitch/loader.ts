import "server-only";

/**
 * Test vs pitch, server read (roadmap 2027 item 7). Tests come from the test profile's one team read (the same CMJ
 * and IMTP scores as the goal page and My profile); the pitch from each player's GPS peaks over the last 180 days.
 * A player's own GPS counts for him, also from a previous club (previous-club rule: for the player, not the team).
 * Read only; the engine (index.ts) places and words it.
 */

import { fetchAllPages } from "@/lib/supabasePaginate";
import { loadTeamTestProfileCached } from "@/lib/micropulse/testProfile/loader";
import { positionGroup } from "@/lib/micropulse/periodization";
import { buildTestVsPitch, pitchPeak, PITCH_WINDOW_DAYS, type PitchKey, type TestKey, type TvpPlayerInput, type TvpTeamRead } from "./index";

type Sb = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Plausible GPS peaks; outside = a bad fix. Speed as the athlete profile (10–45 km/h); accel/decel as the Catapult sync. */
const RANGE: Record<PitchKey, [number, number]> = { top_speed: [10, 45], top_accel: [0.5, 15], top_decel: [0.5, 15] };
const COL: Record<PitchKey, string> = { top_speed: "max_velocity", top_accel: "max_acceleration", top_decel: "max_deceleration" };
const TEST_METRIC: Record<TestKey, "cmj_peak_power_rel" | "imtp_peak_force_rel"> = { jump_power: "cmj_peak_power_rel", pull_strength: "imtp_peak_force_rel" };

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

export async function loadTestVsPitch(sb: Sb, teamId: string, today: string): Promise<TvpTeamRead & { today: string }> {
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - PITCH_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const { data: roster, error } = await sb.from("players").select("id, full_name, position").eq("team_id", teamId).neq("is_active", false);
  if (error) throw new Error(error.message);
  // Goalkeepers are left out: braking and top speed are a different job for them (same rule as the week read).
  const people = ((roster ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>)
    .filter((p) => positionGroup(p.position).key !== 0);
  const ids = people.map((p) => p.id);
  if (!ids.length) return { ...buildTestVsPitch([], today), today };

  type G = { player_id: string; date: string; max_velocity: unknown; max_acceleration: unknown; max_deceleration: unknown };
  const [tp, gps] = await Promise.all([
    loadTeamTestProfileCached(sb, teamId, today),
    fetchAllPages<G>((f, t) =>
      sb.from("player_external_load_daily").select("player_id, date, source, max_velocity, max_acceleration, max_deceleration")
        .in("player_id", ids).gte("date", since).lte("date", today)
        .order("date", { ascending: true }).order("player_id", { ascending: true }).order("source", { ascending: true })
        .range(f, t) as unknown as Page<G>),
  ]);

  const byPlayer = new Map<string, Record<PitchKey, number[]>>();
  for (const r of gps) {
    const m = byPlayer.get(r.player_id) ?? byPlayer.set(r.player_id, { top_speed: [], top_accel: [], top_decel: [] }).get(r.player_id)!;
    for (const k of Object.keys(COL) as PitchKey[]) {
      const v = num((r as Record<string, unknown>)[COL[k]]);
      const a = v == null ? null : Math.abs(v);
      if (a != null && a >= RANGE[k][0] && a <= RANGE[k][1]) m[k].push(a);
    }
  }

  const input: TvpPlayerInput[] = people.map((p) => {
    const points = tp.players.get(p.id)?.points ?? [];
    const tests: TvpPlayerInput["tests"] = {};
    for (const k of Object.keys(TEST_METRIC) as TestKey[]) {
      const latest = points.filter((x) => x.metric === TEST_METRIC[k] && x.date <= today).sort((a, b) => a.date.localeCompare(b.date)).pop();
      if (latest) tests[k] = { value: latest.value, date: latest.date };
    }
    const pitch: TvpPlayerInput["pitch"] = {};
    const g = byPlayer.get(p.id);
    if (g) for (const k of Object.keys(COL) as PitchKey[]) { const pk = pitchPeak(g[k]); if (pk) pitch[k] = pk; }
    return { id: p.id, name: p.full_name ?? "—", tests, pitch };
  });
  return { ...buildTestVsPitch(input, today), today };
}
